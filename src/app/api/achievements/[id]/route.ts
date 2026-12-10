import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AchievementCategory,
  AchievementLevel,
  AchievementStatus,
  ActivityAction,
} from "@prisma/client";
import { getCurrentUser, requireAuth } from "@/lib/auth";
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

const updateAchievementSchema = z.object({
  title: z.string().trim().min(3).max(250).optional(),
  category: z.nativeEnum(AchievementCategory).optional(),
  level: z.nativeEnum(AchievementLevel).optional(),
  organizer: z.string().trim().min(2).max(200).optional(),
  eventDate: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: "Tanggal kegiatan tidak valid",
    })
    .optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  rank: z.string().trim().max(120).optional().nullable(),
  description: z.string().trim().max(4000).optional().nullable(),
  removeCertificate: z.boolean().optional(),
  removePhoto: z.boolean().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getCurrentUser();

    const achievement = await prisma.achievement.findUnique({
      where: { id },
      include: {
        student: {
          include: {
            user: { select: { id: true, name: true, email: true } },
            studyProgram: true,
          },
        },
        verifiedBy: { select: { id: true, name: true, email: true } },
      },
    });

    if (!achievement) {
      return NextResponse.json(
        { error: "Prestasi tidak ditemukan" },
        { status: 404 }
      );
    }

    const isOwner = user?.studentProfile?.id === achievement.studentId;
    const isAdmin = user?.role === "ADMIN";

    if (achievement.status !== AchievementStatus.VERIFIED && !isOwner && !isAdmin) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin untuk mengakses prestasi ini" },
        { status: 403 }
      );
    }

    return NextResponse.json({ data: achievement }, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Gagal mengambil detail prestasi");
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const newlyUploaded: string[] = [];

  try {
    const user = await requireAuth();
    const { id } = await context.params;

    const existing = await prisma.achievement.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Prestasi tidak ditemukan" },
        { status: 404 }
      );
    }

    const isOwner = user.studentProfile?.id === existing.studentId;
    const isAdmin = user.role === "ADMIN";
    if (!isOwner && !isAdmin) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin untuk mengubah prestasi ini" },
        { status: 403 }
      );
    }

    const contentType = request.headers.get("content-type") || "";
    let rawData: Record<string, unknown> = {};
    let certificateFile: File | null = null;
    let photoFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const title = getFormString(formData, "title");
      const category = getFormString(formData, "category");
      const level = getFormString(formData, "level");
      const organizer = getFormString(formData, "organizer");
      const eventDate = getFormString(formData, "eventDate");
      const year = getFormString(formData, "year");
      const rank = getFormString(formData, "rank");
      const description = getFormString(formData, "description");
      const removeCertificate = getFormString(formData, "removeCertificate");
      const removePhoto = getFormString(formData, "removePhoto");

      if (title) rawData.title = title;
      if (category) rawData.category = category;
      if (level) rawData.level = level;
      if (organizer) rawData.organizer = organizer;
      if (eventDate) rawData.eventDate = eventDate;
      if (year) rawData.year = year;
      if (rank !== undefined) rawData.rank = rank || null;
      if (description !== undefined) rawData.description = description || null;
      if (removeCertificate === "true") rawData.removeCertificate = true;
      if (removePhoto === "true") rawData.removePhoto = true;

      certificateFile = getFormFile(formData, "certificate");
      photoFile = getFormFile(formData, "photo");
    } else {
      rawData = await request.json();
    }

    const parsed = updateAchievementSchema.safeParse(rawData);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data pembaruan prestasi tidak valid",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;

    let newCertPath: string | null | undefined = undefined;
    let newCertName: string | null | undefined = undefined;
    let newPhotoPath: string | null | undefined = undefined;

    if (certificateFile) {
      const savedCert = await saveUploadedFile(certificateFile, "certificates");
      newCertPath = savedCert.relativePath;
      newCertName = savedCert.originalName;
      newlyUploaded.push(savedCert.relativePath);
    } else if (data.removeCertificate) {
      newCertPath = null;
      newCertName = null;
    }

    if (photoFile) {
      const savedPhoto = await saveUploadedFile(photoFile, "docs");
      newPhotoPath = savedPhoto.relativePath;
      newlyUploaded.push(savedPhoto.relativePath);
    } else if (data.removePhoto) {
      newPhotoPath = null;
    }

    const oldFilesToDelete: string[] = [];
    if (newCertPath !== undefined && existing.certificatePath) {
      oldFilesToDelete.push(existing.certificatePath);
    }
    if (newPhotoPath !== undefined && existing.photoPath) {
      oldFilesToDelete.push(existing.photoPath);
    }

    const parsedEventDate = data.eventDate ? new Date(data.eventDate) : undefined;
    const derivedYear =
      data.year !== undefined
        ? data.year
        : parsedEventDate
          ? parsedEventDate.getUTCFullYear()
          : undefined;

    // If a student edits their achievement, reset status to PENDING for re-verification
    const resetVerification = !isAdmin
      ? {
          status: AchievementStatus.PENDING,
          adminNote: null,
          verifiedById: null,
          verifiedAt: null,
        }
      : {};

    const updated = await prisma.$transaction(async (tx) => {
      const record = await tx.achievement.update({
        where: { id },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.category !== undefined ? { category: data.category } : {}),
          ...(data.level !== undefined ? { level: data.level } : {}),
          ...(data.organizer !== undefined ? { organizer: data.organizer } : {}),
          ...(parsedEventDate !== undefined ? { eventDate: parsedEventDate } : {}),
          ...(derivedYear !== undefined ? { year: derivedYear } : {}),
          ...(data.rank !== undefined ? { rank: data.rank } : {}),
          ...(data.description !== undefined
            ? { description: data.description }
            : {}),
          ...(newCertPath !== undefined ? { certificatePath: newCertPath } : {}),
          ...(newCertName !== undefined ? { certificateName: newCertName } : {}),
          ...(newPhotoPath !== undefined ? { photoPath: newPhotoPath } : {}),
          ...resetVerification,
        },
        include: {
          student: {
            include: {
              user: { select: { id: true, name: true, email: true } },
              studyProgram: true,
            },
          },
          verifiedBy: { select: { id: true, name: true, email: true } },
        },
      });

      await logActivity({
        userId: user.id,
        action: ActivityAction.UPDATE,
        entityType: "Achievement",
        entityId: record.id,
        description: `Memperbarui prestasi "${record.title}".`,
        tx,
      });

      return record;
    });

    await Promise.all(oldFilesToDelete.map((p) => deleteStoredFile(p)));

    return NextResponse.json(
      { message: "Prestasi berhasil diperbarui", data: updated },
      { status: 200 }
    );
  } catch (error) {
    await cleanupUploadedFiles(newlyUploaded);
    return handleApiError(error, "Gagal memperbarui prestasi");
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;

    const existing = await prisma.achievement.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Prestasi tidak ditemukan" },
        { status: 404 }
      );
    }

    const isOwner = user.studentProfile?.id === existing.studentId;
    if (!isOwner && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin untuk menghapus prestasi ini" },
        { status: 403 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.achievement.delete({ where: { id } });
      await logActivity({
        userId: user.id,
        action: ActivityAction.DELETE,
        entityType: "Achievement",
        entityId: existing.id,
        description: `Menghapus prestasi "${existing.title}".`,
        tx,
      });
    });

    await Promise.all([
      deleteStoredFile(existing.certificatePath),
      deleteStoredFile(existing.photoPath),
    ]);

    return NextResponse.json(
      { message: "Prestasi berhasil dihapus" },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal menghapus prestasi");
  }
}
