import { NextResponse } from "next/server";
import { z } from "zod";
import { ActivityAction } from "@prisma/client";
import { hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError, logActivity } from "@/lib/api-utils";

const forgotPasswordSchema = z
  .object({
    email: z.string().trim().email("Format email tidak valid").toLowerCase(),
    nim: z.string().trim().min(5, "NIM minimal 5 karakter").max(30),
    newPassword: z
      .string()
      .min(8, "Password baru minimal 8 karakter")
      .max(100, "Password maksimal 100 karakter"),
    confirmPassword: z.string().min(1, "Konfirmasi password wajib diisi"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Konfirmasi password baru tidak cocok",
    path: ["confirmPassword"],
  });

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = forgotPasswordSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message;
      return NextResponse.json(
        {
          error: firstIssue || "Data reset password tidak valid",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { email, nim, newPassword } = parsed.data;

    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        studentProfile: {
          select: { id: true, nim: true },
        },
      },
    });

    if (!user || !user.studentProfile || user.studentProfile.nim !== nim) {
      return NextResponse.json(
        { error: "Email kampus dan NIM mahasiswa tidak cocok atau tidak ditemukan" },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(newPassword);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash },
      });

      await logActivity({
        userId: user.id,
        action: ActivityAction.UPDATE,
        entityType: "User",
        entityId: user.id,
        description: `Melakukan reset password akun mahasiswa (${nim}).`,
        tx,
      });
    });

    return NextResponse.json(
      { message: "Password berhasil diperbarui. Silakan masuk dengan password baru Anda." },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal mereset password");
  }
}
