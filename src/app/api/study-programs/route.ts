import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const studyPrograms = await prisma.studyProgram.findMany({
      orderBy: { code: "asc" },
    });
    return NextResponse.json({ data: studyPrograms }, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Gagal mengambil daftar program studi");
  }
}
