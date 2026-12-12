import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  AchievementCategory,
  AchievementLevel,
  AchievementStatus,
  ActivityAction,
  Prisma,
} from "@prisma/client";
import { getCurrentUser, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cleanupUploadedFiles, saveUploadedFile } from "@/lib/file-storage";
import {
  getFormFile,
  getFormString,
  handleApiError,
  logActivity,
  parsePagination,
} from "@/lib/api-utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createAchievementSchema = z.object({
  title: z.string().trim().min(3, "Judul prestasi minimal 3 karakter").max(250),
  category: z.nativeEnum(AchievementCategory),
  level: z.nativeEnum(AchievementLevel),
  organizer: z.string().trim().min(2, "Penyelenggara wajib diisi").max(200),
  eventDate: z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
    message: "Tanggal kegiatan tidak valid",
  }),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  rank: z.string().trim().max(120).optional().nullable(),
  description: z.string().trim().max(4000).optional().nullable(),
  studentId: z.string().trim().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    const sp = request.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp, 10);

    const q = sp.get("q")?.trim() || "";
    const studyProgramId = sp.get("studyProgramId")?.trim() || "";
    const category = sp.get("category")?.trim() || "";
    const level = sp.get("level")?.trim() || "";
    const yearParam = sp.get("year")?.trim() || "";
    const statusParam = sp.get("status")?.trim() || "";
    const mine = sp.get("mine") === "true";
    const studentIdParam = sp.get("studentId")?.trim() || "";

    const andConditions: Prisma.AchievementWhereInput[] = [];

    // Role-based visibility
    if (!user) {
      andConditions.push({ status: AchievementStatus.VERIFIED });
    } else if (user.role === "STUDENT") {
      if (mine) {
        if (!user.studentProfile) {
          return NextResponse.json(
            {
              data: [],
              pagination: { page, limit, total: 0, totalPages: 0 },
            },
            { status: 200 }
          );
        }
        andConditions.push({ studentId: user.studentProfile.id });
      } else if (
        statusParam &&
        statusParam !== AchievementStatus.VERIFIED &&
        user.studentProfile
      ) {
        // Students can only view non-VERIFIED records that belong to themselves
        andConditions.push({ studentId: user.studentProfile.id });
      } else if (!statusParam) {
        if (user.studentProfile) {
          andConditions.push({
            OR: [
              { status: AchievementStatus.VERIFIED },
              { studentId: user.studentProfile.id },
            ],
          });
        } else {
          andConditions.push({ status: AchievementStatus.VERIFIED });
        }
      }
    }

    if (
      statusParam &&
      Object.values(AchievementStatus).includes(statusParam as AchievementStatus)
    ) {
      andConditions.push({ status: statusParam as AchievementStatus });
    }

    if (
      category &&
      Object.values(AchievementCategory).includes(category as AchievementCategory)
    ) {
      andConditions.push({ category: category as AchievementCategory });
    }

    if (
      level &&
      Object.values(AchievementLevel).includes(level as AchievementLevel)
    ) {
      andConditions.push({ level: level as AchievementLevel });
    }

    if (yearParam) {
      const parsedYear = Number.parseInt(yearParam, 10);
      if (Number.isFinite(parsedYear)) {
        andConditions.push({ year: parsedYear });
      }
    }

    if (studyProgramId) {
      andConditions.push({
        student: {
          studyProgramId,
        },
      });
    }

    if (studentIdParam) {
      andConditions.push({ studentId: studentIdParam });
    }

    // MySQL case-insensitive search (do NOT use mode: "insensitive")
    if (q) {
      andConditions.push({
        OR: [
          { title: { contains: q } },
          { organizer: { contains: q } },
          { description: { contains: q } },
          { rank: { contains: q } },
          { student: { nim: { contains: q } } },
          { student: { user: { name: { contains: q } } } },
        ],
      });
    }

    const where: Prisma.AchievementWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    const [total, achievements] = await Promise.all([
      prisma.achievement.count({ where }),
      prisma.achievement.findMany({
        where,
        include: {
          student: {
            include: {
              user: { select: { id: true, name: true, email: true } },
              studyProgram: true,
            },
          },
          verifiedBy: {
            select: { id: true, name: true, email: true },
          },
        },
        orderBy: [{ createdAt: "desc" }],
        skip,
        take: limit,
      }),
    ]);

    return NextResponse.json(
      {
        data: achievements,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal mengambil data prestasi");
  }
}

export async function POST(request: Request) {
  const newlyUploaded: string[] = [];

  try {
    const user = await requireAuth();
    const contentType = request.headers.get("content-type") || "";

    let rawData: Record<string, unknown> = {};
    let certificateFile: File | null = null;
    let photoFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      rawData = {
        title: getFormString(formData, "title"),
        category: getFormString(formData, "category"),
        level: getFormString(formData, "level"),
        organizer: getFormString(formData, "organizer"),
        eventDate: getFormString(formData, "eventDate"),
        year: getFormString(formData, "year") || undefined,
        rank: getFormString(formData, "rank") || null,
        description: getFormString(formData, "description") || null,
        studentId: getFormString(formData, "studentId") || undefined,
      };
      certificateFile = getFormFile(formData, "certificate");
      photoFile = getFormFile(formData, "photo");
    } else {
      rawData = await request.json();
    }

    const parsed = createAchievementSchema.safeParse(rawData);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data prestasi tidak valid",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    let targetStudentId = user.studentProfile?.id;
    if (user.role === "ADMIN" && parsed.data.studentId) {
      targetStudentId = parsed.data.studentId;
    }

    if (!targetStudentId) {
      return NextResponse.json(
        { error: "Profil mahasiswa tidak ditemukan untuk akun ini" },
        { status: 400 }
      );
    }

    let certificatePath: string | null = null;
    let certificateName: string | null = null;
    let photoPath: string | null = null;

    if (certificateFile) {
      const savedCert = await saveUploadedFile(certificateFile, "certificates");
      certificatePath = savedCert.relativePath;
      certificateName = savedCert.originalName;
      newlyUploaded.push(savedCert.relativePath);
    }

    if (photoFile) {
      const savedPhoto = await saveUploadedFile(photoFile, "docs");
      photoPath = savedPhoto.relativePath;
      newlyUploaded.push(savedPhoto.relativePath);
    }

    const eventDate = new Date(parsed.data.eventDate);
    const year = parsed.data.year ?? eventDate.getUTCFullYear();

    const achievement = await prisma.$transaction(async (tx) => {
      const created = await tx.achievement.create({
        data: {
          studentId: targetStudentId,
          title: parsed.data.title,
          category: parsed.data.category,
          level: parsed.data.level,
          organizer: parsed.data.organizer,
          eventDate,
          year,
          rank: parsed.data.rank ?? null,
          description: parsed.data.description ?? null,
          certificatePath,
          certificateName,
          photoPath,
          status: AchievementStatus.PENDING,
        },
        include: {
          student: {
            include: {
              user: { select: { id: true, name: true, email: true } },
              studyProgram: true,
            },
          },
        },
      });

      await logActivity({
        userId: user.id,
        action: ActivityAction.CREATE,
        entityType: "Achievement",
        entityId: created.id,
        description: `Mengajukan prestasi "${created.title}" (${created.category}, ${created.year}).`,
        tx,
      });

      return created;
    });

    return NextResponse.json(
      { message: "Prestasi berhasil ditambahkan", data: achievement },
      { status: 201 }
    );
  } catch (error) {
    await cleanupUploadedFiles(newlyUploaded);
    return handleApiError(error, "Gagal menambahkan prestasi");
  }
}
