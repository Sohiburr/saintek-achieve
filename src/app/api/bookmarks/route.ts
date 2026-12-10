import { NextResponse } from "next/server";
import { z } from "zod";
import { AchievementStatus } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";

const toggleBookmarkSchema = z.object({
  studentProfileId: z.string().trim().min(1, "studentProfileId wajib diisi"),
});

export async function GET() {
  try {
    const user = await requireAuth();

    const bookmarks = await prisma.bookmark.findMany({
      where: { userId: user.id },
      include: {
        studentProfile: {
          include: {
            user: { select: { id: true, name: true, email: true } },
            studyProgram: true,
            achievements: {
              where: { status: AchievementStatus.VERIFIED },
              select: { id: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const data = bookmarks.map((b) => ({
      id: b.id,
      createdAt: b.createdAt,
      studentProfileId: b.studentProfileId,
      studentProfile: {
        id: b.studentProfile.id,
        nim: b.studentProfile.nim,
        portfolioSlug: b.studentProfile.portfolioSlug,
        avatarPath: b.studentProfile.avatarPath,
        bio: b.studentProfile.bio,
        user: b.studentProfile.user,
        studyProgram: b.studentProfile.studyProgram,
        verifiedAchievementCount: b.studentProfile.achievements.length,
      },
    }));

    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Gagal mengambil daftar bookmark");
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAuth();
    const body = await request.json();
    const parsed = toggleBookmarkSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data bookmark tidak valid",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { studentProfileId } = parsed.data;

    const targetProfile = await prisma.studentProfile.findUnique({
      where: { id: studentProfileId },
      select: { id: true },
    });

    if (!targetProfile) {
      return NextResponse.json(
        { error: "Profil mahasiswa tidak ditemukan" },
        { status: 404 }
      );
    }

    const existing = await prisma.bookmark.findUnique({
      where: {
        userId_studentProfileId: {
          userId: user.id,
          studentProfileId,
        },
      },
    });

    if (existing) {
      await prisma.bookmark.delete({ where: { id: existing.id } });
      return NextResponse.json(
        {
          message: "Bookmark dihapus",
          bookmarked: false,
          studentProfileId,
        },
        { status: 200 }
      );
    }

    const created = await prisma.bookmark.create({
      data: {
        userId: user.id,
        studentProfileId,
      },
    });

    return NextResponse.json(
      {
        message: "Portofolio berhasil di-bookmark",
        bookmarked: true,
        studentProfileId,
        bookmarkId: created.id,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal memproses bookmark");
  }
}
