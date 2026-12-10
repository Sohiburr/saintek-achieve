import { NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSessionCookie } from "@/lib/auth";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  email: z.string().trim().email("Format email tidak valid").toLowerCase(),
  password: z
    .string()
    .min(8, "Password minimal 8 karakter")
    .max(100, "Password maksimal 100 karakter"),
  nim: z
    .string()
    .trim()
    .min(5, "NIM minimal 5 karakter")
    .max(30, "NIM maksimal 30 karakter")
    .regex(/^[a-zA-Z0-9-]+$/, "NIM hanya boleh berisi huruf, angka, dan tanda hubung"),
  studyProgramId: z.string().trim().optional(),
  studyProgramCode: z.string().trim().optional(),
  phone: z.string().trim().max(30).optional(),
});

function buildPortfolioSlug(name: string, nim: string): string {
  const namePart = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const nimPart = nim.toLowerCase().replace(/[^a-z0-9]+/g, "");
  return `${namePart || "mahasiswa"}-${nimPart}`;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data registrasi tidak valid",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { name, email, password, nim, studyProgramId, studyProgramCode, phone } =
      parsed.data;

    // Check existing email or NIM
    const [existingUser, existingNim] = await Promise.all([
      prisma.user.findUnique({ where: { email }, select: { id: true } }),
      prisma.studentProfile.findUnique({ where: { nim }, select: { id: true } }),
    ]);

    if (existingUser) {
      return NextResponse.json(
        { error: "Email sudah terdaftar" },
        { status: 409 }
      );
    }

    if (existingNim) {
      return NextResponse.json(
        { error: "NIM sudah terdaftar" },
        { status: 409 }
      );
    }

    // Resolve StudyProgram
    let studyProgram = null;
    if (studyProgramId) {
      studyProgram = await prisma.studyProgram.findUnique({
        where: { id: studyProgramId },
      });
    } else if (studyProgramCode) {
      studyProgram = await prisma.studyProgram.findUnique({
        where: { code: studyProgramCode.toUpperCase() },
      });
    } else {
      studyProgram = await prisma.studyProgram.findFirst({
        orderBy: { code: "asc" },
      });
    }

    if (!studyProgram) {
      return NextResponse.json(
        { error: "Program studi tidak ditemukan" },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(password);
    let portfolioSlug = buildPortfolioSlug(name, nim);
    const existingSlug = await prisma.studentProfile.findUnique({
      where: { portfolioSlug },
      select: { id: true },
    });
    if (existingSlug) {
      portfolioSlug = `${portfolioSlug}-${Date.now().toString(36)}`;
    }

    const createdUser = await prisma.$transaction(async (tx) => {
      return tx.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: Role.STUDENT,
          studentProfile: {
            create: {
              nim,
              studyProgramId: studyProgram.id,
              faculty: "Fakultas Sains dan Teknologi",
              phone: phone || null,
              portfolioSlug,
            },
          },
        },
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
            },
          },
        },
      });
    });

    await setSessionCookie({
      sub: createdUser.id,
      email: createdUser.email,
      name: createdUser.name,
      role: createdUser.role,
    });

    return NextResponse.json(
      {
        message: "Registrasi berhasil",
        user: createdUser,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses registrasi" },
      { status: 500 }
    );
  }
}
