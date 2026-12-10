import { NextResponse } from "next/server";
import { z } from "zod";
import { ActivityAction } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  cleanupUploadedFiles,
  deleteStoredFile,
  saveUploadedFile,
} from "@/lib/file-storage";
import {
  getFormFile,
  getFormString,
  handleApiError,
  logActivity,
} from "@/lib/api-utils";

export const runtime = "nodejs";

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100).optional(),
  nim: z
    .string()
    .trim()
    .min(5, "NIM minimal 5 karakter")
    .max(30)
    .regex(/^[a-zA-Z0-9-]+$/, "Format NIM tidak valid")
    .optional(),
  studyProgramId: z.string().trim().min(1).optional(),
  bio: z.string().trim().max(2000).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  portfolioSlug: z
    .string()
    .trim()
    .min(3)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug hanya boleh huruf kecil, angka, dan tanda hubung")
    .optional(),
  removeAvatar: z.boolean().optional(),
});

export async function GET() {
  try {
    const user = await requireAuth();

    const profile = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        updatedAt: true,
        studentProfile: {
          include: {
            studyProgram: true,
            _count: {
              select: {
                achievements: true,
                organizations: true,
                trainings: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json({ user: profile }, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Gagal mengambil data profil");
  }
}

export async function PATCH(request: Request) {
  const newlyUploaded: string[] = [];

  try {
    const user = await requireAuth();
    const contentType = request.headers.get("content-type") || "";

    let rawData: Record<string, unknown> = {};
    let avatarFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const name = getFormString(formData, "name");
      const nim = getFormString(formData, "nim");
      const studyProgramId = getFormString(formData, "studyProgramId");
      const bio = getFormString(formData, "bio");
      const phone = getFormString(formData, "phone");
      const portfolioSlug = getFormString(formData, "portfolioSlug");
      const removeAvatar = getFormString(formData, "removeAvatar");

      if (name !== undefined && name !== "") rawData.name = name;
      if (nim !== undefined && nim !== "") rawData.nim = nim;
      if (studyProgramId !== undefined && studyProgramId !== "")
        rawData.studyProgramId = studyProgramId;
      if (bio !== undefined) rawData.bio = bio || null;
      if (phone !== undefined) rawData.phone = phone || null;
      if (portfolioSlug !== undefined && portfolioSlug !== "")
        rawData.portfolioSlug = portfolioSlug.toLowerCase();
      if (removeAvatar === "true") rawData.removeAvatar = true;

      avatarFile = getFormFile(formData, "avatar");
    } else {
      rawData = await request.json();
    }

    const parsed = updateProfileSchema.safeParse(rawData);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data profil tidak valid",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const currentProfile = user.studentProfile;

    let newAvatarPath: string | null | undefined = undefined;
    if (avatarFile) {
      const saved = await saveUploadedFile(avatarFile, "profiles");
      newAvatarPath = saved.relativePath;
      newlyUploaded.push(saved.relativePath);
    } else if (data.removeAvatar) {
      newAvatarPath = null;
    }

    if (data.studyProgramId) {
      const sp = await prisma.studyProgram.findUnique({
        where: { id: data.studyProgramId },
        select: { id: true },
      });
      if (!sp) {
        await cleanupUploadedFiles(newlyUploaded);
        return NextResponse.json(
          { error: "Program studi tidak ditemukan" },
          { status: 400 }
        );
      }
    }

    const oldAvatarToDelete =
      newAvatarPath !== undefined && currentProfile?.avatarPath
        ? currentProfile.avatarPath
        : null;

    const updatedUser = await prisma.$transaction(async (tx) => {
      if (data.name) {
        await tx.user.update({
          where: { id: user.id },
          data: { name: data.name },
        });
      }

      if (currentProfile) {
        await tx.studentProfile.update({
          where: { id: currentProfile.id },
          data: {
            ...(data.nim !== undefined ? { nim: data.nim } : {}),
            ...(data.studyProgramId !== undefined
              ? { studyProgramId: data.studyProgramId }
              : {}),
            ...(data.bio !== undefined ? { bio: data.bio } : {}),
            ...(data.phone !== undefined ? { phone: data.phone } : {}),
            ...(data.portfolioSlug !== undefined
              ? { portfolioSlug: data.portfolioSlug }
              : {}),
            ...(newAvatarPath !== undefined ? { avatarPath: newAvatarPath } : {}),
          },
        });
      }

      await logActivity({
        userId: user.id,
        action: ActivityAction.UPDATE,
        entityType: "StudentProfile",
        entityId: currentProfile?.id ?? user.id,
        description: `Memperbarui profil akun ${data.name ?? user.name}.`,
        tx,
      });

      return tx.user.findUnique({
        where: { id: user.id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
          updatedAt: true,
          studentProfile: {
            include: {
              studyProgram: true,
            },
          },
        },
      });
    });

    if (oldAvatarToDelete) {
      await deleteStoredFile(oldAvatarToDelete);
    }

    return NextResponse.json(
      { message: "Profil berhasil diperbarui", user: updatedUser },
      { status: 200 }
    );
  } catch (error) {
    await cleanupUploadedFiles(newlyUploaded);
    return handleApiError(error, "Gagal memperbarui profil");
  }
}
