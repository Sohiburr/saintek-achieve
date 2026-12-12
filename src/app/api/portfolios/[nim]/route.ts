import { NextResponse } from "next/server";
import { AchievementStatus } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ nim: string }> }
) {
  try {
    const { nim } = await context.params;
    const identifier = decodeURIComponent(nim || "").trim();

    if (!identifier) {
      return NextResponse.json(
        { error: "Parameter NIM atau slug portofolio tidak valid" },
        { status: 400 }
      );
    }

    // Public endpoint: gracefully ignore invalid/expired session cookies
    let user: Awaited<ReturnType<typeof getCurrentUser>> = null;
    try {
      user = await getCurrentUser();
    } catch {
      user = null;
    }

    const profile = await prisma.studentProfile.findFirst({
      where: {
        OR: [{ nim: identifier }, { portfolioSlug: identifier }],
      },
      select: {
        id: true,
        userId: true,
        nim: true,
        studyProgramId: true,
        faculty: true,
        bio: true,
        // Intentionally omit `phone` for public portfolio privacy
        avatarPath: true,
        portfolioSlug: true,
        applauseCount: true,
        createdAt: true,
        updatedAt: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            createdAt: true,
          },
        },
        studyProgram: {
          select: {
            id: true,
            code: true,
            nameId: true,
            nameEn: true,
          },
        },
        achievements: {
          where: { status: AchievementStatus.VERIFIED },
          orderBy: [{ year: "desc" }, { eventDate: "desc" }],
          include: {
            verifiedBy: { select: { id: true, name: true } },
          },
        },
        organizations: {
          orderBy: { createdAt: "desc" },
        },
        trainings: {
          orderBy: { eventDate: "desc" },
        },
        otherActivities: {
          orderBy: { eventDate: "desc" },
        },
      },
    });

    if (!profile) {
      return NextResponse.json(
        { error: "Portofolio mahasiswa tidak ditemukan" },
        { status: 404 }
      );
    }

    let isBookmarked = false;
    if (user) {
      const bookmark = await prisma.bookmark.findUnique({
        where: {
          userId_studentProfileId: {
            userId: user.id,
            studentProfileId: profile.id,
          },
        },
        select: { id: true },
      });
      isBookmarked = Boolean(bookmark);
    }

    return NextResponse.json(
      {
        data: {
          ...profile,
          verifiedAchievementCount: profile.achievements.length,
          isBookmarked,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[GET /api/portfolios/[nim]] Server error:", error);
    return handleApiError(error, "Gagal mengambil detail portofolio mahasiswa");
  }
}
