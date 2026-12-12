import type { Locale } from "@/lib/i18n";

/**
 * Localizes the faculty name consistently for ID and EN.
 */
export function localizeFaculty(
  faculty: string | null | undefined,
  locale: Locale
): string {
  const normalized = (faculty ?? "").trim().toLowerCase();
  if (
    !normalized ||
    normalized === "fakultas sains dan teknologi" ||
    normalized === "faculty of science and technology"
  ) {
    return locale === "en"
      ? "Faculty of Science and Technology"
      : "Fakultas Sains dan Teknologi";
  }
  return faculty!.trim();
}

const ROLE_PAIRS: Array<{ id: string; en: string; aliases?: string[] }> = [
  { id: "Ketua", en: "Chairperson", aliases: ["chairman", "president", "leader"] },
  {
    id: "Wakil Ketua",
    en: "Vice Chairperson",
    aliases: ["vice chairman", "vice president"],
  },
  { id: "Sekretaris Umum", en: "General Secretary" },
  { id: "Sekretaris", en: "Secretary" },
  { id: "Bendahara Umum", en: "General Treasurer" },
  { id: "Bendahara", en: "Treasurer" },
  { id: "Kepala Divisi", en: "Division Head" },
  { id: "Koordinator", en: "Coordinator" },
  { id: "Staf/Anggota", en: "Staff / Member", aliases: ["staff/member"] },
  { id: "Staf", en: "Staff" },
  { id: "Anggota", en: "Member" },
];

/**
 * Translates preset organization roles bidirectionally (ID <-> EN).
 * Custom roles outside the preset list are returned as-is.
 */
export function localizeOrganizationRole(role: string, locale: Locale): string {
  const trimmed = role.trim();
  const lower = trimmed.toLowerCase();

  for (const pair of ROLE_PAIRS) {
    if (
      lower === pair.id.toLowerCase() ||
      lower === pair.en.toLowerCase() ||
      pair.aliases?.includes(lower)
    ) {
      return locale === "en" ? pair.en : pair.id;
    }
  }

  return trimmed;
}

const ENTITY_TYPE_MAP: Record<string, { id: string; en: string }> = {
  Achievement: { id: "Prestasi", en: "Achievement" },
  Organization: { id: "Organisasi", en: "Organization" },
  Training: { id: "Pelatihan", en: "Training" },
  OtherActivity: { id: "Kegiatan Lainnya", en: "Other Activity" },
  StudentProfile: { id: "Profil", en: "Profile" },
  AdminProfile: { id: "Profil Admin", en: "Admin Profile" },
  User: { id: "Pengguna", en: "User" },
};

/**
 * Localizes raw ActivityLog entityType codes for ID and EN.
 */
export function localizeEntityType(entityType: string, locale: Locale): string {
  const mapped = ENTITY_TYPE_MAP[entityType];
  if (mapped) {
    return locale === "en" ? mapped.en : mapped.id;
  }
  return entityType;
}

/**
 * Localizes system-generated ActivityLog descriptions when EN mode is active.
 */
export function localizeActivityDescription(
  description: string,
  locale: Locale
): string {
  if (locale !== "en") return description;

  const text = description.trim();
  let match: RegExpMatchArray | null;

  if ((match = text.match(/^Mengajukan prestasi (.+)$/))) {
    return `Submitted achievement ${match[1]}`;
  }
  if ((match = text.match(/^Memperbarui prestasi (.+)$/))) {
    return `Updated achievement ${match[1]}`;
  }
  if ((match = text.match(/^Menghapus prestasi (.+)$/))) {
    return `Deleted achievement ${match[1]}`;
  }
  if ((match = text.match(/^Memverifikasi prestasi "(.+?)" milik (.+)\.$/))) {
    return `Verified achievement "${match[1]}" by ${match[2]}.`;
  }
  if (
    (match = text.match(
      /^Menolak prestasi "(.+?)" milik ([^.]+?) dengan catatan revisi dokumen\.$/
    ))
  ) {
    return `Rejected achievement "${match[1]}" by ${match[2]} with a document revision note.`;
  }
  if ((match = text.match(/^Menolak prestasi "(.+?)" milik ([^.]+)\.(.*)$/))) {
    const tail = match[3]
      .replace(/Catatan admin:/gi, "Admin note:")
      .trim();
    return `Rejected achievement "${match[1]}" by ${match[2]}.${tail ? ` ${tail}` : ""}`;
  }
  if ((match = text.match(/^Menambahkan pengalaman organisasi (.+)$/))) {
    return `Added organization experience ${match[1]}`;
  }
  if ((match = text.match(/^Memperbarui pengalaman organisasi (.+)$/))) {
    return `Updated organization experience ${match[1]}`;
  }
  if ((match = text.match(/^Menghapus pengalaman organisasi (.+)$/))) {
    return `Deleted organization experience ${match[1]}`;
  }
  if ((match = text.match(/^Menambahkan pelatihan (.+)$/))) {
    return `Added training ${match[1]}`;
  }
  if ((match = text.match(/^Memperbarui data pelatihan (.+)$/))) {
    return `Updated training ${match[1]}`;
  }
  if ((match = text.match(/^Menghapus data pelatihan (.+)$/))) {
    return `Deleted training ${match[1]}`;
  }
  if ((match = text.match(/^Menambahkan kegiatan lainnya (.+)$/))) {
    return `Added other activity ${match[1]}`;
  }
  if ((match = text.match(/^Memperbarui kegiatan lainnya (.+)$/))) {
    return `Updated other activity ${match[1]}`;
  }
  if ((match = text.match(/^Menghapus kegiatan lainnya (.+)$/))) {
    return `Deleted other activity ${match[1]}`;
  }
  if ((match = text.match(/^Memperbarui profil akun (.+)$/))) {
    return `Updated account profile ${match[1]}`;
  }
  if (
    (match = text.match(
      /^Admin "(.+?)" memperbarui profil dan password akun\.$/
    ))
  ) {
    return `Admin "${match[1]}" updated account profile and password.`;
  }
  if ((match = text.match(/^Admin "(.+?)" memperbarui nama profil akun\.$/))) {
    return `Admin "${match[1]}" updated account profile name.`;
  }
  if (
    (match = text.match(/^Melakukan reset password akun mahasiswa \((.+)\)\.$/))
  ) {
    return `Reset student account password (${match[1]}).`;
  }
  if ((match = text.match(/^Memperbarui pengguna (.+)$/))) {
    return `Updated user ${match[1]}`;
  }
  if ((match = text.match(/^Menghapus akun pengguna (.+)$/))) {
    return `Deleted user account ${match[1]}`;
  }

  // Fallback prefix translation
  return text
    .replace(/^Menambahkan /, "Added ")
    .replace(/^Memperbarui /, "Updated ")
    .replace(/^Menghapus /, "Deleted ")
    .replace(/^Memverifikasi /, "Verified ")
    .replace(/^Menolak /, "Rejected ");
}

const NOTIF_TITLE_EN: Record<string, string> = {
  "Prestasi Terverifikasi": "Verified Achievement",
  "Prestasi Ditolak / Perlu Revisi": "Achievement Rejected / Needs Revision",
  "Prestasi Perlu Revisi": "Achievement Needs Revision",
  "Prestasi Ditolak": "Achievement Rejected",
  "Selamat Datang di SaintekAchieve": "Welcome to SaintekAchieve",
};

/**
 * Localizes system-generated Notification titles and messages when EN mode is active.
 */
export function localizeNotification(
  title: string,
  message: string,
  locale: Locale
): { title: string; message: string } {
  if (locale !== "en") return { title, message };

  const localizedTitle = NOTIF_TITLE_EN[title.trim()] ?? title;
  let localizedMessage = message.trim();

  let match: RegExpMatchArray | null;

  if (
    (match = localizedMessage.match(
      /^Prestasi "(.+?)" telah diverifikasi oleh Admin FST\.(?:\s*Catatan admin:\s*(.+))?$/
    ))
  ) {
    localizedMessage = `Achievement "${match[1]}" has been verified by FST Admin.${
      match[2] ? ` Admin note: ${match[2]}` : ""
    }`;
  } else if (
    (match = localizedMessage.match(
      /^Pengajuan(?: prestasi)? "(.+?)" ditolak(?: oleh Admin FST)?\.(?:\s*(.+))?$/
    ))
  ) {
    const rest = (match[2] ?? "")
      .replace(
        /Silakan periksa catatan admin dan unggah ulang dokumen\./i,
        "Please review the admin note and re-upload your document."
      )
      .replace(/Catatan admin:/gi, "Admin note:")
      .trim();
    localizedMessage = `Achievement submission "${match[1]}" was rejected by FST Admin.${
      rest ? ` ${rest}` : ""
    }`;
  } else if (
    localizedMessage ===
    "Lengkapi profil dan unggah prestasi terbaru Anda untuk membangun portofolio digital Fakultas Sains dan Teknologi."
  ) {
    localizedMessage =
      "Complete your profile and upload your latest achievements to build your digital portfolio at the Faculty of Science and Technology.";
  }

  return { title: localizedTitle, message: localizedMessage };
}
