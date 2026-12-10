import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
  AUTH_COOKIE_NAME,
  getSessionCookieOptions,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
} from "@/lib/jwt";

async function isHttpsRequest(): Promise<boolean> {
  try {
    const hdrs = await headers();
    const forwardedProto = hdrs
      .get("x-forwarded-proto")
      ?.split(",")[0]
      ?.trim()
      .toLowerCase();
    if (forwardedProto === "https") return true;
    if (forwardedProto === "http") return false;

    const cfVisitor = hdrs.get("cf-visitor") ?? "";
    if (cfVisitor.includes('"https"')) return true;

    const origin = hdrs.get("origin") ?? "";
    if (origin.startsWith("https://")) return true;
  } catch {
    // Fallback if called outside request context
  }
  return (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://");
}

export class AuthError extends Error {
  public readonly status: 401 | 403;

  constructor(message: string, status: 401 | 403 = 401) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export async function setSessionCookie(
  payload: SessionPayload
): Promise<string> {
  const token = await signSessionToken(payload);
  const [cookieStore, secure] = await Promise.all([
    cookies(),
    isHttpsRequest(),
  ]);
  cookieStore.set(
    AUTH_COOKIE_NAME,
    token,
    getSessionCookieOptions(SESSION_MAX_AGE_SECONDS, secure)
  );
  return token;
}

export async function clearSessionCookie(): Promise<void> {
  const [cookieStore, secure] = await Promise.all([
    cookies(),
    isHttpsRequest(),
  ]);
  cookieStore.set(AUTH_COOKIE_NAME, "", getSessionCookieOptions(0, secure));
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (!token) return null;

  const session = await verifySessionToken(token);
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.sub },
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

  return user;
}

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

export async function requireAuth(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("Autentikasi diperlukan. Silakan login terlebih dahulu.", 401);
  }
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireAuth();
  if (user.role !== "ADMIN") {
    throw new AuthError("Akses ditolak. Khusus administrator.", 403);
  }
  return user;
}
