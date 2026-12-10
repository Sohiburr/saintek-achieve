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

const updateOtherActivitySchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  role: z.string().trim().min(2).max(120).optional(),
  organizer: z.string().trim().min(2).max(150).optional(),
  eventDate: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: "Tanggal kegiatan tidak valid",
    })
    .refine((val) => !isFutureDateInput(val), {
      message: "Tanggal kegiatan tidak boleh melebihi hari ini",
    })
    .optional(),
  description: z.string().trim().max(2000).optional().nullable(),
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

    const existing = await prisma.otherActivity.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Data kegiatan tidak ditemukan" },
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
      const role = getFormString(formData, "role");
      const organizer = getFormString(formData, "organizer");
      const eventDate = getFormString(formData, "eventDate");
      const description = getFormString(formData, "description");
      const removeCertificate = getFormString(formData, "removeCertificate");

      if (title) rawData.title = title;
      if (role) rawData.role = role;
      if (organizer) rawData.organizer = organizer;
      if (eventDate) rawData.eventDate = eventDate;
      if (description !== undefined) rawData.description = description || null;
      if (removeCertificate === "true") rawData.removeCertificate = true;

      certificateFile = getFormFile(formData, "certificate");
    } else {
      rawData = await request.json();
    }

    const parsed = updateOtherActivitySchema.safeParse(rawData);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message;
      return NextResponse.json(
        {
          error: firstIssue || "Data pembaruan kegiatan tidak valid",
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
      const record = await tx.otherActivity.update({
        where: { id },
        data: {
          ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
          ...(parsed.data.role !== undefined ? { role: parsed.data.role } : {}),
          ...(parsed.data.organizer !== undefined
            ? { organizer: parsed.data.organizer }
            : {}),
          ...(parsed.data.eventDate !== undefined
            ? { eventDate: new Date(parsed.data.eventDate) }
            : {}),
          ...(parsed.data.description !== undefined
            ? { description: parsed.data.description }
            : {}),
          ...(newCertPath !== undefined ? { certificatePath: newCertPath } : {}),
          ...(newCertName !== undefined ? { certificateName: newCertName } : {}),
        },
      });

      await logActivity({
        userId: user.id,
        action: ActivityAction.UPDATE,
        entityType: "OtherActivity",
        entityId: record.id,
        description: `Memperbarui kegiatan lainnya "${record.title}".`,
        tx,
      });

      return record;
    });

    if (oldCertToDelete) {
      await deleteStoredFile(oldCertToDelete);
    }

    return NextResponse.json(
      { message: "Data kegiatan berhasil diperbarui", data: updated },
      { status: 200 }
    );
  } catch (error) {
    await cleanupUploadedFiles(newlyUploaded);
    return handleApiError(error, "Gagal memperbarui kegiatan lainnya");
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;

    const existing = await prisma.otherActivity.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Data kegiatan tidak ditemukan" },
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
      await tx.otherActivity.delete({ where: { id } });
      await logActivity({
        userId: user.id,
        action: ActivityAction.DELETE,
        entityType: "OtherActivity",
        entityId: existing.id,
        description: `Menghapus kegiatan lainnya "${existing.title}".`,
        tx,
      });
    });

    if (existing.certificatePath) {
      await deleteStoredFile(existing.certificatePath);
    }

    return NextResponse.json(
      { message: "Data kegiatan berhasil dihapus" },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal menghapus kegiatan lainnya");
  }
}
