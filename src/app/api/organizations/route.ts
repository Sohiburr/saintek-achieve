import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ActivityAction } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cleanupUploadedFiles, saveUploadedFile } from "@/lib/file-storage";
import {
  getFormFile,
  getFormString,
  handleApiError,
  logActivity,
} from "@/lib/api-utils";

export const runtime = "nodejs";

const createOrganizationSchema = z.object({
  name: z.string().trim().min(2, "Nama organisasi minimal 2 karakter").max(150),
  role: z.string().trim().min(2, "Jabatan/peran minimal 2 karakter").max(120),
  period: z.string().trim().min(2, "Periode wajib diisi").max(60),
  description: z.string().trim().max(2000).optional().nullable(),
});

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth();
    const studentIdParam = request.nextUrl.searchParams.get("studentId");

    let targetStudentId = user.studentProfile?.id;
    if (user.role === "ADMIN" && studentIdParam) {
      targetStudentId = studentIdParam;
    }

    if (!targetStudentId) {
      if (user.role === "ADMIN") {
        const organizations = await prisma.organization.findMany({
          include: {
            student: {
              include: {
                user: { select: { id: true, name: true, email: true } },
                studyProgram: true,
              },
            },
          },
          orderBy: { createdAt: "desc" },
        });
        return NextResponse.json({ data: organizations }, { status: 200 });
      }
      return NextResponse.json({ data: [] }, { status: 200 });
    }

    const organizations = await prisma.organization.findMany({
      where: { studentId: targetStudentId },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ data: organizations }, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Gagal mengambil data organisasi");
  }
}

export async function POST(request: Request) {
  const newlyUploaded: string[] = [];

  try {
    const user = await requireAuth();
    if (!user.studentProfile) {
      return NextResponse.json(
        { error: "Profil mahasiswa tidak ditemukan untuk akun ini" },
        { status: 400 }
      );
    }

    const contentType = request.headers.get("content-type") || "";
    let rawData: Record<string, unknown> = {};
    let certificateFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      rawData = {
        name: getFormString(formData, "name"),
        role: getFormString(formData, "role"),
        period: getFormString(formData, "period"),
        description: getFormString(formData, "description") || null,
      };
      certificateFile = getFormFile(formData, "certificate");
    } else {
      rawData = await request.json();
    }

    const parsed = createOrganizationSchema.safeParse(rawData);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data organisasi tidak valid",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    let certificatePath: string | null = null;
    let certificateName: string | null = null;
    if (certificateFile) {
      const saved = await saveUploadedFile(certificateFile, "certificates");
      certificatePath = saved.relativePath;
      certificateName = saved.originalName;
      newlyUploaded.push(saved.relativePath);
    }

    const organization = await prisma.$transaction(async (tx) => {
      const created = await tx.organization.create({
        data: {
          studentId: user.studentProfile!.id,
          name: parsed.data.name,
          role: parsed.data.role,
          period: parsed.data.period,
          description: parsed.data.description ?? null,
          certificatePath,
          certificateName,
        },
      });

      await logActivity({
        userId: user.id,
        action: ActivityAction.CREATE,
        entityType: "Organization",
        entityId: created.id,
        description: `Menambahkan pengalaman organisasi "${created.name}" (${created.role}).`,
        tx,
      });

      return created;
    });

    return NextResponse.json(
      { message: "Pengalaman organisasi berhasil ditambahkan", data: organization },
      { status: 201 }
    );
  } catch (error) {
    await cleanupUploadedFiles(newlyUploaded);
    return handleApiError(error, "Gagal menambahkan pengalaman organisasi");
  }
}
