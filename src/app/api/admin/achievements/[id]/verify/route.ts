import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AchievementStatus,
  ActivityAction,
  NotificationType,
} from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError, logActivity } from "@/lib/api-utils";

const verifySchema = z.object({
  status: z.enum([AchievementStatus.VERIFIED, AchievementStatus.REJECTED]),
  adminNote: z.string().trim().max(2000).optional().nullable(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;

    const body = await request.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data verifikasi tidak valid",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { status, adminNote } = parsed.data;

    const existing = await prisma.achievement.findUnique({
      where: { id },
      include: {
        student: {
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Prestasi tidak ditemukan" },
        { status: 404 }
      );
    }

    const isVerified = status === AchievementStatus.VERIFIED;

    const updatedAchievement = await prisma.$transaction(async (tx) => {
      // (a) Update achievement status
      const updated = await tx.achievement.update({
        where: { id },
        data: {
          status,
          adminNote: adminNote ?? null,
          verifiedById: admin.id,
          verifiedAt: new Date(),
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

      // (b) Automatically create Notification for the student owner
      const notifTitle = isVerified
        ? "Prestasi Terverifikasi"
        : "Prestasi Ditolak / Perlu Revisi";
      const noteSuffix = adminNote ? ` Catatan admin: ${adminNote}` : "";
      const notifMessage = isVerified
        ? `Prestasi "${existing.title}" telah diverifikasi oleh Admin FST.${noteSuffix}`
        : `Pengajuan prestasi "${existing.title}" ditolak oleh Admin FST.${noteSuffix}`;

      await tx.notification.create({
        data: {
          userId: existing.student.userId,
          title: notifTitle,
          message: notifMessage,
          type: isVerified
            ? NotificationType.VERIFIED
            : NotificationType.REJECTED,
          relatedAchievementId: existing.id,
        },
      });

      // (c) Automatically record ActivityLog
      await logActivity({
        userId: admin.id,
        action: isVerified ? ActivityAction.VERIFY : ActivityAction.REJECT,
        entityType: "Achievement",
        entityId: existing.id,
        description: isVerified
          ? `Memverifikasi prestasi "${existing.title}" milik ${existing.student.user.name}.`
          : `Menolak prestasi "${existing.title}" milik ${existing.student.user.name}.${noteSuffix}`,
        tx,
      });

      return updated;
    });

    return NextResponse.json(
      {
        message: isVerified
          ? "Prestasi berhasil diverifikasi"
          : "Prestasi berhasil ditolak",
        data: updatedAchievement,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal memproses verifikasi prestasi");
  }
}
