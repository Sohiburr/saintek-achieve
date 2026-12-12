import { NextResponse, type NextRequest } from "next/server";
import { AchievementStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const studyProgramId = sp.get("studyProgramId")?.trim() || "";
    const yearParam = sp.get("year")?.trim() || "";
    const rawLimit = Number.parseInt(sp.get("limit") || "20", 10);
    const limit =
      Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 20;

    const achievementWhere: Prisma.AchievementWhereInput = {
      status: AchievementStatus.VERIFIED,
    };

    if (yearParam) {
      const parsedYear = Number.parseInt(yearParam, 10);
      if (Number.isFinite(parsedYear)) {
        achievementWhere.year = parsedYear;
      }
    }

    const students = await prisma.studentProfile.findMany({
      where: studyProgramId ? { studyProgramId } : undefined,
      include: {
        user: { select: { id: true, name: true, email: true } },
        studyProgram: true,
        achievements: {
          where: achievementWhere,
          select: {
            id: true,
            level: true,
            category: true,
            year: true,
          },
        },
      },
    });

    const ranked = students
      .map((s) => {
        const verifiedCount = s.achievements.length;
        const internationalCount = s.achievements.filter(
          (a) => a.level === "INTERNASIONAL"
        ).length;
        const nationalCount = s.achievements.filter(
          (a) => a.level === "NASIONAL"
        ).length;

        return {
          studentProfileId: s.id,
          nim: s.nim,
          portfolioSlug: s.portfolioSlug,
          avatarPath: s.avatarPath,
          name: s.user.name,
          studyProgram: s.studyProgram,
          verifiedCount,
          internationalCount,
          nationalCount,
        };
      })
      .filter((item) => item.verifiedCount > 0)
      .sort((a, b) => {
        if (b.verifiedCount !== a.verifiedCount) {
          return b.verifiedCount - a.verifiedCount;
        }
        if (b.internationalCount !== a.internationalCount) {
          return b.internationalCount - a.internationalCount;
        }
        if (b.nationalCount !== a.nationalCount) {
          return b.nationalCount - a.nationalCount;
        }
        return a.name.localeCompare(b.name);
      })
      .slice(0, limit)
      .map((item, idx) => ({
        rank: idx + 1,
        ...item,
      }));

    return NextResponse.json({ data: ranked }, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Gagal mengambil ranking mahasiswa");
  }
}
