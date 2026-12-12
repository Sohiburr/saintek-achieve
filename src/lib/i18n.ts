import idMessages from "@/messages/id.json";
import enMessages from "@/messages/en.json";

export type Locale = "id" | "en";
export const LOCALE_COOKIE_NAME = "saintek_locale";

export type Messages = typeof idMessages;

const dictionaries: Record<Locale, Messages> = {
  id: idMessages,
  en: enMessages,
};

export function normalizeLocale(input?: string | null): Locale {
  return input === "en" ? "en" : "id";
}

export function getMessages(locale: Locale): Messages {
  return dictionaries[locale] ?? dictionaries.id;
}

export function translate(
  messages: Messages,
  path: string,
  vars?: Record<string, string | number>
): string {
  const keys = path.split(".");
  let current: unknown = messages;

  for (const key of keys) {
    if (current && typeof current === "object" && key in current) {
      current = (current as Record<string, unknown>)[key];
    } else {
      return path;
    }
  }

  if (typeof current !== "string") return path;
  if (!vars) return current;

  return current.replace(/\{(\w+)\}/g, (_, k: string) =>
    vars[k] !== undefined ? String(vars[k]) : `{${k}}`
  );
}

export function getFileUrl(relativePath: string | null | undefined): string | null {
  if (!relativePath) return null;
  const trimmed = relativePath.trim();
  if (!trimmed) return null;

  // Support full external URLs (e.g. Vercel Blob https://...) and already-resolved public paths
  if (
    /^https?:\/\//i.test(trimmed) ||
    trimmed.startsWith("/demo-assets/") ||
    trimmed.startsWith("/api/files/")
  ) {
    return trimmed;
  }

  const cleaned = trimmed
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .replace(/^storage\/uploads\//, "");
  return `/api/files/${cleaned}`;
}
