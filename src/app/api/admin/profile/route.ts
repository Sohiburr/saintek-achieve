import { NextResponse } from "next/server";
import { z } from "zod";
import { ActivityAction } from "@prisma/client";
import { hashPassword, requireAdmin, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError, logActivity } from "@/lib/api-utils";

const updateAdminProfileSchema = z
  .object({
    name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100).optional(),
    currentPassword: z.string().optional(),
    newPassword: z
      .string()
      .min(8, "Password baru minimal 8 karakter")
      .max(100)
      .optional(),
    confirmNewPassword: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.newPassword && !data.currentPassword) return false;
      return true;
    },
    {
      message: "Password saat ini wajib diisi untuk mengganti password",
      path: ["currentPassword"],
    }
  )
  .refine(
    (data) => {
      if (data.newPassword && data.newPassword !== data.confirmNewPassword) {
        return false;
      }
      return true;
    },
    {
      message: "Konfirmasi password baru tidak cocok",
      path: ["confirmNewPassword"],
    }
  );

export async function GET() {
  try {
    const admin = await requireAdmin();
    return NextResponse.json(
      {
        user: {
          id: admin.id,
          name: admin.name,
          email: admin.email,
          role: admin.role,
          createdAt: admin.createdAt,
          updatedAt: admin.updatedAt,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal mengambil profil admin");
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();
    const parsed = updateAdminProfileSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message;
      return NextResponse.json(
        {
          error: firstIssue || "Data profil admin tidak valid",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { name, currentPassword, newPassword } = parsed.data;

    let nextPasswordHash: string | undefined;
    if (newPassword) {
      const dbUser = await prisma.user.findUnique({
        where: { id: admin.id },
        select: { passwordHash: true },
      });
      if (!dbUser) {
        return NextResponse.json(
          { error: "Akun admin tidak ditemukan" },
          { status: 404 }
        );
      }

      const validCurrent = await verifyPassword(
        currentPassword || "",
        dbUser.passwordHash
      );
      if (!validCurrent) {
        return NextResponse.json(
          { error: "Password saat ini tidak sesuai" },
          { status: 400 }
        );
      }
      nextPasswordHash = await hashPassword(newPassword);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const record = await tx.user.update({
        where: { id: admin.id },
        data: {
          ...(name ? { name } : {}),
          ...(nextPasswordHash ? { passwordHash: nextPasswordHash } : {}),
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      await logActivity({
        userId: admin.id,
        action: ActivityAction.UPDATE,
        entityType: "AdminProfile",
        entityId: admin.id,
        description: nextPasswordHash
          ? `Admin "${record.name}" memperbarui profil dan password akun.`
          : `Admin "${record.name}" memperbarui nama profil akun.`,
        tx,
      });

      return record;
    });

    return NextResponse.json(
      { message: "Profil admin berhasil diperbarui", user: updated },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal memperbarui profil admin");
  }
}
