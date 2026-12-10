import { NextResponse } from "next/server";
import { AchievementStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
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
        byStudyProgram,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal mengambil statistik prestasi");
  }
}
