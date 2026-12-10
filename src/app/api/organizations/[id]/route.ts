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

const updateOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  role: z.string().trim().min(2).max(120).optional(),
  period: z.string().trim().min(2).max(60).optional(),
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

    const existing = await prisma.organization.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Data organisasi tidak ditemukan" },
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
      const name = getFormString(formData, "name");
      const role = getFormString(formData, "role");
      const period = getFormString(formData, "period");
      const description = getFormString(formData, "description");
      const removeCertificate = getFormString(formData, "removeCertificate");

      if (name) rawData.name = name;
      if (role) rawData.role = role;
      if (period) rawData.period = period;
      if (description !== undefined) rawData.description = description || null;
      if (removeCertificate === "true") rawData.removeCertificate = true;

      certificateFile = getFormFile(formData, "certificate");
    } else {
      rawData = await request.json();
    }

    const parsed = updateOrganizationSchema.safeParse(rawData);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data pembaruan organisasi tidak valid",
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
      const record = await tx.organization.update({
        where: { id },
        data: {
          ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
          ...(parsed.data.role !== undefined ? { role: parsed.data.role } : {}),
          ...(parsed.data.period !== undefined
            ? { period: parsed.data.period }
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
        entityType: "Organization",
        entityId: record.id,
        description: `Memperbarui pengalaman organisasi "${record.name}".`,
        tx,
      });

      return record;
    });

    if (oldCertToDelete) {
      await deleteStoredFile(oldCertToDelete);
    }

    return NextResponse.json(
      { message: "Data organisasi berhasil diperbarui", data: updated },
      { status: 200 }
    );
  } catch (error) {
    await cleanupUploadedFiles(newlyUploaded);
    return handleApiError(error, "Gagal memperbarui data organisasi");
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;

    const existing = await prisma.organization.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Data organisasi tidak ditemukan" },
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
      await tx.organization.delete({ where: { id } });
      await logActivity({
        userId: user.id,
        action: ActivityAction.DELETE,
        entityType: "Organization",
        entityId: existing.id,
        description: `Menghapus pengalaman organisasi "${existing.name}".`,
        tx,
      });
    });

    if (existing.certificatePath) {
      await deleteStoredFile(existing.certificatePath);
    }

    return NextResponse.json(
      { message: "Data organisasi berhasil dihapus" },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal menghapus data organisasi");
  }
}
