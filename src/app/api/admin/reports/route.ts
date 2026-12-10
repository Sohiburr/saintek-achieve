import { NextResponse, type NextRequest } from "next/server";
import {
  AchievementCategory,
  AchievementStatus,
  Prisma,
} from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();

    const sp = request.nextUrl.searchParams;
    const studyProgramId = sp.get("studyProgramId")?.trim() || "";
    const category = sp.get("category")?.trim() || "";
    const statusParam = sp.get("status")?.trim() || "";
    const yearParam = sp.get("year")?.trim() || "";
    const startYearParam = sp.get("startYear")?.trim() || "";
    const endYearParam = sp.get("endYear")?.trim() || "";

    const where: Prisma.AchievementWhereInput = {};

    if (studyProgramId) {
      where.student = { studyProgramId };
    }
    if (
      category &&
      Object.values(AchievementCategory).includes(category as AchievementCategory)
    ) {
      where.category = category as AchievementCategory;
    }
    if (
      statusParam &&
      Object.values(AchievementStatus).includes(statusParam as AchievementStatus)
    ) {
      where.status = statusParam as AchievementStatus;
    }

    if (yearParam) {
      const parsedYear = Number.parseInt(yearParam, 10);
      if (Number.isFinite(parsedYear)) {
        where.year = parsedYear;
      }
    } else if (startYearParam || endYearParam) {
      const sy = startYearParam ? Number.parseInt(startYearParam, 10) : NaN;
      const ey = endYearParam ? Number.parseInt(endYearParam, 10) : NaN;

      if (Number.isFinite(sy) && Number.isFinite(ey) && ey < sy) {
        return NextResponse.json(
          {
            error:
              "Rentang tahun tidak valid: Tahun akhir tidak boleh lebih kecil dari tahun awal",
          },
          { status: 400 }
        );
      }

      const yearFilter: Prisma.IntFilter = {};
      if (Number.isFinite(sy)) yearFilter.gte = sy;
      if (Number.isFinite(ey)) yearFilter.lte = ey;
      if (Object.keys(yearFilter).length > 0) {
        where.year = yearFilter;
      }
    }

    const [achievements, studyPrograms] = await Promise.all([
      prisma.achievement.findMany({
        where,
        include: {
          student: {
            include: {
              user: { select: { id: true, name: true, email: true } },
              studyProgram: true,
            },
          },
          verifiedBy: { select: { id: true, name: true } },
        },
        orderBy: [{ year: "desc" }, { eventDate: "desc" }],
      }),
      prisma.studyProgram.findMany({
        where: studyProgramId ? { id: studyProgramId } : undefined,
        orderBy: { code: "asc" },
      }),
    ]);

    const summary = {
      total: achievements.length,
      verified: achievements.filter(
        (a) => a.status === AchievementStatus.VERIFIED
      ).length,
      pending: achievements.filter(
        (a) => a.status === AchievementStatus.PENDING
      ).length,
      rejected: achievements.filter(
        (a) => a.status === AchievementStatus.REJECTED
      ).length,
    };

    const byCategoryMap = new Map<string, number>();
    const byLevelMap = new Map<string, number>();
    const byYearMap = new Map<number, number>();

    for (const ach of achievements) {
      byCategoryMap.set(ach.category, (byCategoryMap.get(ach.category) ?? 0) + 1);
      byLevelMap.set(ach.level, (byLevelMap.get(ach.level) ?? 0) + 1);
      byYearMap.set(ach.year, (byYearMap.get(ach.year) ?? 0) + 1);
    }

    const byStudyProgram = studyPrograms.map((program) => {
      const items = achievements.filter(
        (a) => a.student.studyProgramId === program.id
      );
      return {
        studyProgram: program,
        total: items.length,
        verified: items.filter((a) => a.status === AchievementStatus.VERIFIED)
          .length,
        pending: items.filter((a) => a.status === AchievementStatus.PENDING)
          .length,
        rejected: items.filter((a) => a.status === AchievementStatus.REJECTED)
          .length,
        achievements: items,
      };
    });

    return NextResponse.json(
      {
        meta: {
          generatedAt: new Date().toISOString(),
          faculty: "Fakultas Sains dan Teknologi",
          filters: {
            studyProgramId: studyProgramId || null,
            category: category || null,
            status: statusParam || null,
            year: yearParam || null,
            startYear: startYearParam || null,
            endYear: endYearParam || null,
          },
        },
        summary,
        byCategory: Array.from(byCategoryMap.entries()).map(([key, count]) => ({
          category: key,
          count,
        })),
        byLevel: Array.from(byLevelMap.entries()).map(([key, count]) => ({
          level: key,
          count,
        })),
        byYear: Array.from(byYearMap.entries())
          .sort((a, b) => a[0] - b[0])
          .map(([year, count]) => ({ year, count })),
        byStudyProgram,
        achievements,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal menyusun laporan prestasi");
  }
}
