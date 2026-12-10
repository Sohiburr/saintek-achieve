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
  isFutureDateInput,
  logActivity,
} from "@/lib/api-utils";

export const runtime = "nodejs";

const updateTrainingSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  organizer: z.string().trim().min(2).max(150).optional(),
  eventDate: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: "Tanggal pelatihan tidak valid",
    })
    .refine((val) => !isFutureDateInput(val), {
      message: "Tanggal pelatihan tidak boleh melebihi hari ini",
    })
    .optional(),
  removeCertificate: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const newlyUploaded: string[] = [];

  try {
    const user = await requireAuth();
    const { id } = await context.params;

    const existing = await prisma.training.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Data pelatihan tidak ditemukan" },
        { status: 404 }
      );
    }

    const isOwner = user.studentProfile?.id === existing.studentId;
    if (!isOwner && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin untuk mengubah data ini" },
        { status: 403 }
      );
    }

    const contentType = request.headers.get("content-type") || "";
    let rawData: Record<string, unknown> = {};
    let certificateFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const title = getFormString(formData, "title");
      const organizer = getFormString(formData, "organizer");
      const eventDate = getFormString(formData, "eventDate");
      const removeCertificate = getFormString(formData, "removeCertificate");

      if (title) rawData.title = title;
      if (organizer) rawData.organizer = organizer;
      if (eventDate) rawData.eventDate = eventDate;
      if (removeCertificate === "true") rawData.removeCertificate = true;

      certificateFile = getFormFile(formData, "certificate");
    } else {
      rawData = await request.json();
    }

    const parsed = updateTrainingSchema.safeParse(rawData);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message;
      return NextResponse.json(
        {
          error: firstIssue || "Data pembaruan pelatihan tidak valid",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    let newCertPath: string | null | undefined = undefined;
    let newCertName: string | null | undefined = undefined;
    if (certificateFile) {
      const saved = await saveUploadedFile(certificateFile, "certificates");
      newCertPath = saved.relativePath;
      newCertName = saved.originalName;
      newlyUploaded.push(saved.relativePath);
    } else if (parsed.data.removeCertificate) {
      newCertPath = null;
      newCertName = null;
    }

    const oldCertToDelete =
      newCertPath !== undefined && existing.certificatePath
        ? existing.certificatePath
        : null;

    const updated = await prisma.$transaction(async (tx) => {
      const record = await tx.training.update({
        where: { id },
        data: {
          ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
          ...(parsed.data.organizer !== undefined
            ? { organizer: parsed.data.organizer }
            : {}),
          ...(parsed.data.eventDate !== undefined
            ? { eventDate: new Date(parsed.data.eventDate) }
            : {}),
          ...(newCertPath !== undefined ? { certificatePath: newCertPath } : {}),
          ...(newCertName !== undefined ? { certificateName: newCertName } : {}),
        },
      });

      await logActivity({
        userId: user.id,
        action: ActivityAction.UPDATE,
        entityType: "Training",
        entityId: record.id,
        description: `Memperbarui data pelatihan "${record.title}".`,
        tx,
      });

      return record;
    });

    if (oldCertToDelete) {
      await deleteStoredFile(oldCertToDelete);
    }

    return NextResponse.json(
      { message: "Data pelatihan berhasil diperbarui", data: updated },
      { status: 200 }
    );
  } catch (error) {
    await cleanupUploadedFiles(newlyUploaded);
    return handleApiError(error, "Gagal memperbarui data pelatihan");
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;

    const existing = await prisma.training.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Data pelatihan tidak ditemukan" },
        { status: 404 }
      );
    }

    const isOwner = user.studentProfile?.id === existing.studentId;
    if (!isOwner && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin untuk menghapus data ini" },
        { status: 403 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.training.delete({ where: { id } });
      await logActivity({
        userId: user.id,
        action: ActivityAction.DELETE,
        entityType: "Training",
        entityId: existing.id,
        description: `Menghapus data pelatihan "${existing.title}".`,
        tx,
      });
    });

    if (existing.certificatePath) {
      await deleteStoredFile(existing.certificatePath);
    }

    return NextResponse.json(
      { message: "Data pelatihan berhasil dihapus" },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal menghapus data pelatihan");
  }
}
