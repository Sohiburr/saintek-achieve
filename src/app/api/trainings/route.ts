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

const createTrainingSchema = z.object({
  title: z.string().trim().min(2, "Judul pelatihan minimal 2 karakter").max(200),
  organizer: z
    .string()
    .trim()
    .min(2, "Penyelenggara minimal 2 karakter")
    .max(150),
  eventDate: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: "Tanggal pelatihan tidak valid",
    })
    .refine((val) => !isFutureDateInput(val), {
      message: "Tanggal pelatihan tidak boleh melebihi hari ini",
    }),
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
        const trainings = await prisma.training.findMany({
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
        return NextResponse.json({ data: trainings }, { status: 200 });
      }
      return NextResponse.json({ data: [] }, { status: 200 });
    }

    const trainings = await prisma.training.findMany({
      where: { studentId: targetStudentId },
      orderBy: { eventDate: "desc" },
    });

    return NextResponse.json({ data: trainings }, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Gagal mengambil data pelatihan");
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
        organizer: getFormString(formData, "organizer"),
        eventDate: getFormString(formData, "eventDate"),
      };
      certificateFile = getFormFile(formData, "certificate");
    } else {
      rawData = await request.json();
    }

    const parsed = createTrainingSchema.safeParse(rawData);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message;
      return NextResponse.json(
        {
          error: firstIssue || "Data pelatihan tidak valid",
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

    const training = await prisma.$transaction(async (tx) => {
      const created = await tx.training.create({
        data: {
          studentId: user.studentProfile!.id,
          title: parsed.data.title,
          organizer: parsed.data.organizer,
          eventDate: new Date(parsed.data.eventDate),
          certificatePath,
          certificateName,
        },
      });

      await logActivity({
        userId: user.id,
        action: ActivityAction.CREATE,
        entityType: "Training",
        entityId: created.id,
        description: `Menambahkan pelatihan "${created.title}" (${created.organizer}).`,
        tx,
      });

      return created;
    });

    return NextResponse.json(
      { message: "Data pelatihan berhasil ditambahkan", data: training },
      { status: 201 }
    );
  } catch (error) {
    await cleanupUploadedFiles(newlyUploaded);
    return handleApiError(error, "Gagal menambahkan data pelatihan");
  }
}
