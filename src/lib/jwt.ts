import { SignJWT, jwtVerify, type JWTPayload } from "jose";

export const AUTH_COOKIE_NAME = "saintek_achieve_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export type UserRole = "ADMIN" | "STUDENT";

export interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
}

function getJwtSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error(
      "JWT_SECRET environment variable must be set and at least 16 characters long."
    );
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(
  payload: SessionPayload,
  expiresIn: string = "7d"
): Promise<string> {
  return new SignJWT({
    email: payload.email,
    name: payload.name,
    role: payload.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(getJwtSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey(), {
      algorithms: ["HS256"],
    });

    const typed = payload as JWTPayload & {
      email?: unknown;
      name?: unknown;
      role?: unknown;
    };

    if (
      typeof typed.sub !== "string" ||
      typeof typed.email !== "string" ||
      typeof typed.name !== "string" ||
      (typed.role !== "ADMIN" && typed.role !== "STUDENT")
    ) {
      return null;
    }

    return {
      sub: typed.sub,
      email: typed.email,
      name: typed.name,
      role: typed.role,
    };
  } catch {
    return null;
  }
}

export function getSessionCookieOptions(
  maxAge: number = SESSION_MAX_AGE_SECONDS,
  secure: boolean = process.env.NODE_ENV === "production"
) {
  return {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}
