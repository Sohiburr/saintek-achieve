import { NextResponse, type NextRequest } from "next/server";
import { AchievementStatus, Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError, parsePagination } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    const sp = request.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp, 12);

    const q = sp.get("q")?.trim() || "";
    const studyProgramId = sp.get("studyProgramId")?.trim() || "";

    const andConditions: Prisma.StudentProfileWhereInput[] = [];

    if (studyProgramId) {
      andConditions.push({ studyProgramId });
    }

    // MySQL case-insensitive search (do NOT use mode: "insensitive")
    if (q) {
      andConditions.push({
        OR: [
          { nim: { contains: q } },
          { bio: { contains: q } },
          { portfolioSlug: { contains: q } },
          { user: { name: { contains: q } } },
          { studyProgram: { nameId: { contains: q } } },
          { studyProgram: { nameEn: { contains: q } } },
          { studyProgram: { code: { contains: q } } },
        ],
      });
    }

    const where: Prisma.StudentProfileWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    const [total, profiles, userBookmarks] = await Promise.all([
      prisma.studentProfile.count({ where }),
      prisma.studentProfile.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true } },
          studyProgram: true,
          achievements: {
            where: { status: AchievementStatus.VERIFIED },
            select: { id: true, category: true, level: true, year: true },
          },
          _count: {
            select: {
              organizations: true,
              trainings: true,
            },
          },
        },
        orderBy: [{ createdAt: "desc" }],
        skip,
        take: limit,
      }),
      user
        ? prisma.bookmark.findMany({
            where: { userId: user.id },
            select: { studentProfileId: true },
          })
        : Promise.resolve([]),
    ]);

    const bookmarkedSet = new Set(userBookmarks.map((b) => b.studentProfileId));

    const data = profiles.map((p) => ({
      id: p.id,
      userId: p.userId,
      nim: p.nim,
      faculty: p.faculty,
      bio: p.bio,
      avatarPath: p.avatarPath,
      portfolioSlug: p.portfolioSlug,
      applauseCount: p.applauseCount,
      user: p.user,
      studyProgram: p.studyProgram,
      verifiedAchievementCount: p.achievements.length,
      organizationCount: p._count.organizations,
      trainingCount: p._count.trainings,
      isBookmarked: bookmarkedSet.has(p.id),
    }));

    return NextResponse.json(
      {
        data,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal mengambil direktori portofolio mahasiswa");
  }
}
