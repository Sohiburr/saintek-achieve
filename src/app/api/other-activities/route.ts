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
  isFutureDateInput,
  logActivity,
} from "@/lib/api-utils";

export const runtime = "nodejs";

const createOtherActivitySchema = z.object({
  title: z.string().trim().min(2, "Judul kegiatan minimal 2 karakter").max(200),
  role: z.string().trim().min(2, "Peran minimal 2 karakter").max(120),
  organizer: z
    .string()
    .trim()
    .min(2, "Penyelenggara minimal 2 karakter")
    .max(150),
  eventDate: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: "Tanggal kegiatan tidak valid",
    })
    .refine((val) => !isFutureDateInput(val), {
      message: "Tanggal kegiatan tidak boleh melebihi hari ini",
    }),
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
        const activities = await prisma.otherActivity.findMany({
          include: {
            student: {
              include: {
                user: { select: { id: true, name: true, email: true } },
                studyProgram: true,
              },
            },
          },
          orderBy: { eventDate: "desc" },
        });
        return NextResponse.json({ data: activities }, { status: 200 });
      }
      return NextResponse.json({ data: [] }, { status: 200 });
    }

    const activities = await prisma.otherActivity.findMany({
      where: { studentId: targetStudentId },
      orderBy: { eventDate: "desc" },
    });

    return NextResponse.json({ data: activities }, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Gagal mengambil data kegiatan lainnya");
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
        title: getFormString(formData, "title"),
        role: getFormString(formData, "role"),
        organizer: getFormString(formData, "organizer"),
        eventDate: getFormString(formData, "eventDate"),
        description: getFormString(formData, "description") || null,
      };
      certificateFile = getFormFile(formData, "certificate");
    } else {
      rawData = await request.json();
    }

    const parsed = createOtherActivitySchema.safeParse(rawData);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message;
      return NextResponse.json(
        {
          error: firstIssue || "Data kegiatan tidak valid",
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

    const activity = await prisma.$transaction(async (tx) => {
      const created = await tx.otherActivity.create({
        data: {
          studentId: user.studentProfile!.id,
          title: parsed.data.title,
          role: parsed.data.role,
          organizer: parsed.data.organizer,
          eventDate: new Date(parsed.data.eventDate),
          description: parsed.data.description ?? null,
          certificatePath,
          certificateName,
        },
      });

      await logActivity({
        userId: user.id,
        action: ActivityAction.CREATE,
        entityType: "OtherActivity",
        entityId: created.id,
        description: `Menambahkan kegiatan lainnya "${created.title}" (${created.role}).`,
        tx,
      });

      return created;
    });

    return NextResponse.json(
      { message: "Kegiatan lainnya berhasil ditambahkan", data: activity },
      { status: 201 }
    );
  } catch (error) {
    await cleanupUploadedFiles(newlyUploaded);
    return handleApiError(error, "Gagal menambahkan kegiatan lainnya");
  }
}
