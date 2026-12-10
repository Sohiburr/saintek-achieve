import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ActivityAction, Prisma, Role } from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteStoredFile } from "@/lib/file-storage";
import { handleApiError, logActivity, parsePagination } from "@/lib/api-utils";

export const runtime = "nodejs";

const updateUserSchema = z.object({
  id: z.string().trim().min(1, "ID pengguna wajib diisi"),
  name: z.string().trim().min(2).max(100).optional(),
  role: z.nativeEnum(Role).optional(),
});

const deleteUserSchema = z.object({
  id: z.string().trim().min(1, "ID pengguna wajib diisi"),
});

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();

    const sp = request.nextUrl.searchParams;
    const { page, limit, skip } = parsePagination(sp, 15);
    const q = sp.get("q")?.trim() || "";
    const roleParam = sp.get("role")?.trim() || "";
    const studyProgramId = sp.get("studyProgramId")?.trim() || "";

    const andConditions: Prisma.UserWhereInput[] = [];

    if (roleParam && Object.values(Role).includes(roleParam as Role)) {
      andConditions.push({ role: roleParam as Role });
    }

    if (studyProgramId) {
      andConditions.push({
        studentProfile: { studyProgramId },
      });
    }

    // MySQL case-insensitive search (do NOT use mode: "insensitive")
    if (q) {
      andConditions.push({
        OR: [
          { name: { contains: q } },
          { email: { contains: q } },
          { studentProfile: { nim: { contains: q } } },
        ],
      });
    }

    const where: Prisma.UserWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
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
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
    ]);

    return NextResponse.json(
      {
        data: users,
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
    return handleApiError(error, "Gagal mengambil daftar pengguna");
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data pembaruan pengguna tidak valid",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { id, name, role } = parsed.data;

    // Self-demotion protection
    if (id === admin.id && role && role !== Role.ADMIN) {
      return NextResponse.json(
        { error: "Admin tidak dapat menurunkan role akunnya sendiri" },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Pengguna tidak ditemukan" },
        { status: 404 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const record = await tx.user.update({
        where: { id },
        data: {
          ...(name !== undefined ? { name } : {}),
          ...(role !== undefined ? { role } : {}),
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
          updatedAt: true,
          studentProfile: {
            include: { studyProgram: true },
          },
        },
      });

      await logActivity({
        userId: admin.id,
        action: ActivityAction.UPDATE,
        entityType: "User",
        entityId: record.id,
        description: `Memperbarui pengguna "${record.name}" (${record.email}, role: ${record.role}).`,
        tx,
      });

      return record;
    });

    return NextResponse.json(
      { message: "Data pengguna berhasil diperbarui", data: updated },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal memperbarui pengguna");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const admin = await requireAdmin();

    let targetId = request.nextUrl.searchParams.get("id")?.trim() || "";
    if (!targetId) {
      const body = await request.json().catch(() => ({}));
      const parsed = deleteUserSchema.safeParse(body);
      if (parsed.success) {
        targetId = parsed.data.id;
      }
    }

    if (!targetId) {
      return NextResponse.json(
        { error: "ID pengguna wajib disertakan" },
        { status: 400 }
      );
    }

    // Self-deletion protection
    if (targetId === admin.id) {
      return NextResponse.json(
        { error: "Admin tidak dapat menghapus akunnya sendiri" },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { id: targetId },
      include: {
        studentProfile: {
          include: {
            achievements: {
              select: { certificatePath: true, photoPath: true },
            },
            trainings: {
              select: { certificatePath: true },
            },
          },
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Pengguna tidak ditemukan" },
        { status: 404 }
      );
    }

    const filesToCleanup: Array<string | null | undefined> = [];
    if (existing.studentProfile) {
      filesToCleanup.push(existing.studentProfile.avatarPath);
      for (const ach of existing.studentProfile.achievements) {
        filesToCleanup.push(ach.certificatePath, ach.photoPath);
      }
      for (const trn of existing.studentProfile.trainings) {
        filesToCleanup.push(trn.certificatePath);
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.delete({ where: { id: targetId } });
      await logActivity({
        userId: admin.id,
        action: ActivityAction.DELETE,
        entityType: "User",
        entityId: existing.id,
        description: `Menghapus akun pengguna "${existing.name}" (${existing.email}).`,
        tx,
      });
    });

    await Promise.all(filesToCleanup.map((p) => deleteStoredFile(p)));

    return NextResponse.json(
      { message: "Pengguna berhasil dihapus" },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal menghapus pengguna");
  }
}
