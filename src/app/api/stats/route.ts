import { NextResponse, type NextRequest } from "next/server";
import { AchievementStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const yearParam = request.nextUrl.searchParams.get("year")?.trim() || "";

    const [
      totalStudents,
      totalAchievements,
      verifiedAchievements,
      pendingAchievements,
      rejectedAchievements,
      byCategoryRaw,
      byYearAllRaw,
      byYearVerifiedRaw,
      studyPrograms,
    ] = await Promise.all([
      prisma.studentProfile.count(),
      prisma.achievement.count(),
      prisma.achievement.count({
        where: { status: AchievementStatus.VERIFIED },
      }),
      prisma.achievement.count({
        where: { status: AchievementStatus.PENDING },
      }),
      prisma.achievement.count({
        where: { status: AchievementStatus.REJECTED },
      }),
      prisma.achievement.groupBy({
        by: ["category"],
        where: { status: AchievementStatus.VERIFIED },
        _count: { id: true },
        orderBy: { _count: { id: "desc" } },
      }),
      prisma.achievement.groupBy({
        by: ["year"],
        _count: { id: true },
        orderBy: { year: "asc" },
      }),
      prisma.achievement.groupBy({
        by: ["year"],
        where: { status: AchievementStatus.VERIFIED },
        _count: { id: true },
        orderBy: { year: "asc" },
      }),
      prisma.studyProgram.findMany({
        include: {
          students: {
            select: {
              id: true,
              achievements: {
                where: { status: AchievementStatus.VERIFIED },
                select: { id: true },
              },
            },
          },
        },
        orderBy: { code: "asc" },
      }),
    ]);

    const currentYear = new Date().getFullYear();
    const availableYears =
      byYearAllRaw.length > 0
        ? [...byYearAllRaw].map((item) => item.year).sort((a, b) => b - a)
        : [currentYear];

    const parsedYear = Number.parseInt(yearParam, 10);
    const selectedYear =
      Number.isFinite(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100
        ? parsedYear
        : availableYears[0];

    const yearStart = new Date(Date.UTC(selectedYear, 0, 1, 0, 0, 0, 0));
    const yearEnd = new Date(Date.UTC(selectedYear + 1, 0, 1, 0, 0, 0, 0));

    const achievementsInYear = await prisma.achievement.findMany({
      where: {
        eventDate: {
          gte: yearStart,
          lt: yearEnd,
        },
      },
      select: {
        eventDate: true,
        status: true,
      },
    });

    const monthlyTotals = Array.from({ length: 12 }, (_, idx) => ({
      month: idx + 1,
      total: 0,
      verified: 0,
    }));

    for (const ach of achievementsInYear) {
      const mIndex = ach.eventDate.getUTCMonth();
      if (mIndex >= 0 && mIndex < 12) {
        monthlyTotals[mIndex].total += 1;
        if (ach.status === AchievementStatus.VERIFIED) {
          monthlyTotals[mIndex].verified += 1;
        }
      }
    }

    const byCategory = byCategoryRaw.map((item) => ({
      category: item.category,
      count: item._count.id,
    }));

    const verifiedYearMap = new Map<number, number>(
      byYearVerifiedRaw.map((item) => [item.year, item._count.id])
    );

    const byYear = byYearAllRaw.map((item) => ({
      year: String(item.year),
      total: item._count.id,
      verified: verifiedYearMap.get(item.year) ?? 0,
    }));

    const byStudyProgram = studyPrograms.map((sp) => ({
      id: sp.id,
      code: sp.code,
      nameId: sp.nameId,
      nameEn: sp.nameEn,
      studentCount: sp.students.length,
      verifiedAchievementCount: sp.students.reduce(
        (sum, s) => sum + s.achievements.length,
        0
      ),
    }));

    return NextResponse.json(
      {
        summary: {
          totalStudents,
          totalAchievements,
          verifiedAchievements,
          pendingAchievements,
          rejectedAchievements,
        },
        byCategory,
        byYear,
        byMonth: monthlyTotals,
        selectedYear,
        availableYears,
        byStudyProgram,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal mengambil statistik prestasi");
  }
}
