import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import {
  AchievementCategory,
  AchievementLevel,
  AchievementStatus,
  ActivityAction,
  NotificationType,
  PrismaClient,
  Role,
} from "@prisma/client";

const prisma = new PrismaClient();

function createMinimalPdfBuffer(title: string, subtitle: string): Buffer {
  const safeTitle = title.replace(/[()\\]/g, "");
  const safeSubtitle = subtitle.replace(/[()\\]/g, "");
  const contentStream = `BT\n/F1 18 Tf\n50 740 Td\n(${safeTitle}) Tj\n/F1 12 Tf\n0 -28 Td\n(${safeSubtitle}) Tj\n0 -22 Td\n(Fakultas Sains dan Teknologi - SaintekAchieve) Tj\nET\n`;

  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(contentStream, "utf8")} >>\nstream\n${contentStream}endstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }

  const xrefStart = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(pdf, "utf8");
}

// Valid 1x1 colored PNG buffers for lightweight placeholder images
const PLACEHOLDER_PNG_BLUE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

const PLACEHOLDER_PNG_EMERALD = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPj/HwADBwIAMCbHYQAAAABJRU5ErkJggg==",
  "base64"
);

function ensurePlaceholderFiles(): void {
  const rootDir = process.cwd();
  const dirs = [
    path.join(rootDir, "storage", "uploads", "profiles"),
    path.join(rootDir, "storage", "uploads", "certificates"),
    path.join(rootDir, "storage", "uploads", "docs"),
  ];

  for (const dir of dirs) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const files: Array<{ relPath: string; data: Buffer }> = [
    {
      relPath: "storage/uploads/profiles/avatar-mahasiswa-1.png",
      data: PLACEHOLDER_PNG_BLUE,
    },
    {
      relPath: "storage/uploads/profiles/avatar-mahasiswa-2.png",
      data: PLACEHOLDER_PNG_EMERALD,
    },
    {
      relPath: "storage/uploads/profiles/avatar-mahasiswa-3.png",
      data: PLACEHOLDER_PNG_BLUE,
    },
    {
      relPath: "storage/uploads/certificates/sertifikat-gemastik-2025.pdf",
      data: createMinimalPdfBuffer(
        "Sertifikat Juara 1 GEMASTIK 2025",
        "Diberikan kepada Ahmad Fauzan - Teknik Informatika"
      ),
    },
    {
      relPath: "storage/uploads/certificates/sertifikat-ieee-iccs-2025.pdf",
      data: createMinimalPdfBuffer(
        "Certificate of Publication IEEE ICCS 2025",
        "Awarded to Ahmad Fauzan - Informatics Engineering"
      ),
    },
    {
      relPath: "storage/uploads/certificates/sertifikat-hackathon-fintech-2024.pdf",
      data: createMinimalPdfBuffer(
        "Sertifikat Juara 2 Hackathon FinTech Nasional 2024",
        "Diberikan kepada Nadia Putri Ramadhani - Sistem Informasi"
      ),
    },
    {
      relPath: "storage/uploads/certificates/sertifikat-mining-expo-2025.pdf",
      data: createMinimalPdfBuffer(
        "Sertifikat Best Paper Student Mining Expo 2025",
        "Diberikan kepada Fajar Nugroho - Teknik Pertambangan"
      ),
    },
    {
      relPath: "storage/uploads/certificates/sertifikat-pkm-2024.pdf",
      data: createMinimalPdfBuffer(
        "Sertifikat Pendanaan PKM-KC 2024",
        "Diberikan kepada Nadia Putri Ramadhani - Sistem Informasi"
      ),
    },
    {
      relPath: "storage/uploads/certificates/sertifikat-kkn-desa-digital-2025.pdf",
      data: createMinimalPdfBuffer(
        "Sertifikat Pengabdian Masyarakat Desa Digital 2025",
        "Diberikan kepada Fajar Nugroho - Teknik Pertambangan"
      ),
    },
    {
      relPath: "storage/uploads/certificates/sertifikat-aws-cloud-2025.pdf",
      data: createMinimalPdfBuffer(
        "AWS Cloud Practitioner Essentials 2025",
        "Ahmad Fauzan - Teknik Informatika"
      ),
    },
    {
      relPath: "storage/uploads/certificates/sertifikat-gis-pertambangan-2025.pdf",
      data: createMinimalPdfBuffer(
        "Pelatihan GIS dan Pemodelan Tambang 2025",
        "Fajar Nugroho - Teknik Pertambangan"
      ),
    },
    {
      relPath: "storage/uploads/docs/foto-gemastik-2025.png",
      data: PLACEHOLDER_PNG_BLUE,
    },
    {
      relPath: "storage/uploads/docs/foto-hackathon-2024.png",
      data: PLACEHOLDER_PNG_EMERALD,
    },
    {
      relPath: "storage/uploads/docs/foto-mining-expo-2025.png",
      data: PLACEHOLDER_PNG_BLUE,
    },
  ];

  for (const file of files) {
    const absPath = path.join(rootDir, file.relPath);
    if (!fs.existsSync(absPath)) {
      fs.writeFileSync(absPath, file.data);
    }
  }
}

async function main() {
  console.log("Seeding SaintekAchieve database...");
  ensurePlaceholderFiles();

  // 1. Seed 8 Study Programs (FST)
  const studyProgramsData = [
    { code: "TI", nameId: "Teknik Informatika", nameEn: "Informatics Engineering" },
    { code: "SI", nameId: "Sistem Informasi", nameEn: "Information Systems" },
    { code: "MTK", nameId: "Matematika", nameEn: "Mathematics" },
    { code: "FIS", nameId: "Fisika", nameEn: "Physics" },
    { code: "KIM", nameId: "Kimia", nameEn: "Chemistry" },
    { code: "BIO", nameId: "Biologi", nameEn: "Biology" },
    { code: "AGR", nameId: "Agribisnis", nameEn: "Agribusiness" },
    { code: "TP", nameId: "Teknik Pertambangan", nameEn: "Mining Engineering" },
  ];

  const studyPrograms: Record<string, { id: string; code: string }> = {};
  for (const sp of studyProgramsData) {
    const record = await prisma.studyProgram.upsert({
      where: { code: sp.code },
      update: { nameId: sp.nameId, nameEn: sp.nameEn },
      create: sp,
    });
    studyPrograms[sp.code] = record;
  }

  // 2. Seed Admin & 3 Sample Student Users
  const adminPasswordHash = await bcrypt.hash("AdminFST123!", 10);
  const studentPasswordHash = await bcrypt.hash("UserFST123!", 10);

  const adminUser = await prisma.user.upsert({
    where: { email: "admin@fst.ac.id" },
    update: {
      name: "Admin Fakultas Sains dan Teknologi",
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
    },
    create: {
      id: "seed-user-admin",
      name: "Admin Fakultas Sains dan Teknologi",
      email: "admin@fst.ac.id",
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
    },
  });

  const student1User = await prisma.user.upsert({
    where: { email: "mahasiswa@fst.ac.id" },
    update: {
      name: "Ahmad Fauzan",
      passwordHash: studentPasswordHash,
      role: Role.STUDENT,
    },
    create: {
      id: "seed-user-student-1",
      name: "Ahmad Fauzan",
      email: "mahasiswa@fst.ac.id",
      passwordHash: studentPasswordHash,
      role: Role.STUDENT,
    },
  });

  const student2User = await prisma.user.upsert({
    where: { email: "nadia.putri@fst.ac.id" },
    update: {
      name: "Nadia Putri Ramadhani",
      passwordHash: studentPasswordHash,
      role: Role.STUDENT,
    },
    create: {
      id: "seed-user-student-2",
      name: "Nadia Putri Ramadhani",
      email: "nadia.putri@fst.ac.id",
      passwordHash: studentPasswordHash,
      role: Role.STUDENT,
    },
  });

  const student3User = await prisma.user.upsert({
    where: { email: "fajar.nugroho@fst.ac.id" },
    update: {
      name: "Fajar Nugroho",
      passwordHash: studentPasswordHash,
      role: Role.STUDENT,
    },
    create: {
      id: "seed-user-student-3",
      name: "Fajar Nugroho",
      email: "fajar.nugroho@fst.ac.id",
      passwordHash: studentPasswordHash,
      role: Role.STUDENT,
    },
  });

  // 3. Seed Student Profiles
  const profile1 = await prisma.studentProfile.upsert({
    where: { userId: student1User.id },
    update: {
      nim: "11220910000001",
      studyProgramId: studyPrograms["TI"].id,
      faculty: "Fakultas Sains dan Teknologi",
      bio: "Mahasiswa Teknik Informatika yang fokus pada rekayasa perangkat lunak, kecerdasan buatan, dan sistem terdistribusi.",
      phone: "081234567801",
      avatarPath: "storage/uploads/profiles/avatar-mahasiswa-1.png",
      portfolioSlug: "ahmad-fauzan-11220910000001",
    },
    create: {
      id: "seed-profile-student-1",
      userId: student1User.id,
      nim: "11220910000001",
      studyProgramId: studyPrograms["TI"].id,
      faculty: "Fakultas Sains dan Teknologi",
      bio: "Mahasiswa Teknik Informatika yang fokus pada rekayasa perangkat lunak, kecerdasan buatan, dan sistem terdistribusi.",
      phone: "081234567801",
      avatarPath: "storage/uploads/profiles/avatar-mahasiswa-1.png",
      portfolioSlug: "ahmad-fauzan-11220910000001",
    },
  });

  const profile2 = await prisma.studentProfile.upsert({
    where: { userId: student2User.id },
    update: {
      nim: "11220930000012",
      studyProgramId: studyPrograms["SI"].id,
      faculty: "Fakultas Sains dan Teknologi",
      bio: "Mahasiswa Sistem Informasi yang antusias pada UI/UX, analisis data bisnis, dan inovasi produk digital.",
      phone: "081234567802",
      avatarPath: "storage/uploads/profiles/avatar-mahasiswa-2.png",
      portfolioSlug: "nadia-putri-11220930000012",
    },
    create: {
      id: "seed-profile-student-2",
      userId: student2User.id,
      nim: "11220930000012",
      studyProgramId: studyPrograms["SI"].id,
      faculty: "Fakultas Sains dan Teknologi",
      bio: "Mahasiswa Sistem Informasi yang antusias pada UI/UX, analisis data bisnis, dan inovasi produk digital.",
      phone: "081234567802",
      avatarPath: "storage/uploads/profiles/avatar-mahasiswa-2.png",
      portfolioSlug: "nadia-putri-11220930000012",
    },
  });

  const profile3 = await prisma.studentProfile.upsert({
    where: { userId: student3User.id },
    update: {
      nim: "11220980000025",
      studyProgramId: studyPrograms["TP"].id,
      faculty: "Fakultas Sains dan Teknologi",
      bio: "Mahasiswa Teknik Pertambangan dengan minat pada geoteknik, tambang berkelanjutan, dan pemetaan GIS.",
      phone: "081234567803",
      avatarPath: "storage/uploads/profiles/avatar-mahasiswa-3.png",
      portfolioSlug: "fajar-nugroho-11220980000025",
    },
    create: {
      id: "seed-profile-student-3",
      userId: student3User.id,
      nim: "11220980000025",
      studyProgramId: studyPrograms["TP"].id,
      faculty: "Fakultas Sains dan Teknologi",
      bio: "Mahasiswa Teknik Pertambangan dengan minat pada geoteknik, tambang berkelanjutan, dan pemetaan GIS.",
      phone: "081234567803",
      avatarPath: "storage/uploads/profiles/avatar-mahasiswa-3.png",
      portfolioSlug: "fajar-nugroho-11220980000025",
    },
  });

  // 4. Seed Achievements (8 records across categories, levels, years, and statuses)
  const achievementsData = [
    {
      id: "seed-ach-1",
      studentId: profile1.id,
      title: "Juara 1 GEMASTIK XVIII Divisi Pengembangan Perangkat Lunak",
      category: AchievementCategory.KOMPETISI,
      level: AchievementLevel.NASIONAL,
      organizer: "Puspresnas Kemendikbudristek",
      eventDate: new Date("2025-10-18T00:00:00.000Z"),
      year: 2025,
      rank: "Juara 1",
      description:
        "Membangun platform deteksi dini bencana banjir berbasis IoT dan machine learning untuk wilayah urban.",
      certificatePath: "storage/uploads/certificates/sertifikat-gemastik-2025.pdf",
      certificateName: "sertifikat-gemastik-2025.pdf",
      photoPath: "storage/uploads/docs/foto-gemastik-2025.png",
      status: AchievementStatus.VERIFIED,
      adminNote: "Sertifikat valid dan terverifikasi sesuai SK pemenang.",
      verifiedById: adminUser.id,
      verifiedAt: new Date("2025-10-25T09:00:00.000Z"),
    },
    {
      id: "seed-ach-2",
      studentId: profile1.id,
      title: "Publikasi Paper IEEE International Conference on Computer Science",
      category: AchievementCategory.PENELITIAN,
      level: AchievementLevel.INTERNASIONAL,
      organizer: "IEEE Indonesia Section",
      eventDate: new Date("2025-07-12T00:00:00.000Z"),
      year: 2025,
      rank: "Best Presenter",
      description:
        "Penelitian optimasi klasifikasi citra medis menggunakan arsitektur Vision Transformer ringan.",
      certificatePath: "storage/uploads/certificates/sertifikat-ieee-iccs-2025.pdf",
      certificateName: "sertifikat-ieee-iccs-2025.pdf",
      photoPath: null,
      status: AchievementStatus.VERIFIED,
      adminNote: "DOI dan sertifikat presentasi telah dikonfirmasi.",
      verifiedById: adminUser.id,
      verifiedAt: new Date("2025-07-20T10:30:00.000Z"),
    },
    {
      id: "seed-ach-3",
      studentId: profile1.id,
      title: "Finalis Kompetisi Keamanan Siber Cyber Jawara",
      category: AchievementCategory.AKADEMIK,
      level: AchievementLevel.NASIONAL,
      organizer: "ID-SIRTII / BSSN",
      eventDate: new Date("2026-03-14T00:00:00.000Z"),
      year: 2026,
      rank: "Finalis Top 10",
      description:
        "Berhasil menyelesaikan tantangan Capture The Flag kategori web exploitation dan forensics.",
      certificatePath: "storage/uploads/certificates/sertifikat-gemastik-2025.pdf",
      certificateName: "sertifikat-cyber-jawara-2026.pdf",
      photoPath: null,
      status: AchievementStatus.PENDING,
      adminNote: null,
      verifiedById: null,
      verifiedAt: null,
    },
    {
      id: "seed-ach-4",
      studentId: profile2.id,
      title: "Juara 2 Hackathon FinTech Nasional 2024",
      category: AchievementCategory.KOMPETISI,
      level: AchievementLevel.NASIONAL,
      organizer: "Asosiasi FinTech Indonesia",
      eventDate: new Date("2024-11-09T00:00:00.000Z"),
      year: 2024,
      rank: "Juara 2",
      description:
        "Merancang aplikasi literasi keuangan mikro untuk UMKM berbasis analitik arus kas otomatis.",
      certificatePath:
        "storage/uploads/certificates/sertifikat-hackathon-fintech-2024.pdf",
      certificateName: "sertifikat-hackathon-fintech-2024.pdf",
      photoPath: "storage/uploads/docs/foto-hackathon-2024.png",
      status: AchievementStatus.VERIFIED,
      adminNote: "Dokumen lengkap dan sesuai.",
      verifiedById: adminUser.id,
      verifiedAt: new Date("2024-11-15T14:00:00.000Z"),
    },
    {
      id: "seed-ach-5",
      studentId: profile2.id,
      title: "Penerima Pendanaan PKM Karsa Cipta 2024",
      category: AchievementCategory.PENELITIAN,
      level: AchievementLevel.NASIONAL,
      organizer: "Direktorat Belmawa Kemendikbudristek",
      eventDate: new Date("2024-05-20T00:00:00.000Z"),
      year: 2024,
      rank: "Lolos Pendanaan",
      description:
        "Pengembangan asisten belajar adaptif untuk mahasiswa tunanetra menggunakan antarmuka suara.",
      certificatePath: "storage/uploads/certificates/sertifikat-pkm-2024.pdf",
      certificateName: "sertifikat-pkm-2024.pdf",
      photoPath: null,
      status: AchievementStatus.REJECTED,
      adminNote:
        "Mohon unggah ulang surat kontrak pendanaan resmi yang memuat tanda tangan pembimbing.",
      verifiedById: adminUser.id,
      verifiedAt: new Date("2024-06-01T08:15:00.000Z"),
    },
    {
      id: "seed-ach-6",
      studentId: profile3.id,
      title: "Best Paper Student Mining Expo Indonesia 2025",
      category: AchievementCategory.AKADEMIK,
      level: AchievementLevel.NASIONAL,
      organizer: "PERHAPI Indonesia",
      eventDate: new Date("2025-09-05T00:00:00.000Z"),
      year: 2025,
      rank: "Best Paper",
      description:
        "Kajian reklamasi lahan pascatambang berkelanjutan dengan pendekatan pemetaan drone dan GIS.",
      certificatePath: "storage/uploads/certificates/sertifikat-mining-expo-2025.pdf",
      certificateName: "sertifikat-mining-expo-2025.pdf",
      photoPath: "storage/uploads/docs/foto-mining-expo-2025.png",
      status: AchievementStatus.VERIFIED,
      adminNote: "Terverifikasi oleh admin kemahasiswaan FST.",
      verifiedById: adminUser.id,
      verifiedAt: new Date("2025-09-12T11:20:00.000Z"),
    },
    {
      id: "seed-ach-7",
      studentId: profile3.id,
      title: "Program Pengabdian Masyarakat Desa Digital & Mitigasi Longsor",
      category: AchievementCategory.PENGABDIAN_MASYARAKAT,
      level: AchievementLevel.REGIONAL,
      organizer: "LP2M Fakultas Sains dan Teknologi",
      eventDate: new Date("2025-08-22T00:00:00.000Z"),
      year: 2025,
      rank: "Ketua Pelaksana",
      description:
        "Edukasi mitigasi longsor dan pemetaan rawan bencana bersama perangkat desa di Jawa Barat.",
      certificatePath:
        "storage/uploads/certificates/sertifikat-kkn-desa-digital-2025.pdf",
      certificateName: "sertifikat-kkn-desa-digital-2025.pdf",
      photoPath: null,
      status: AchievementStatus.PENDING,
      adminNote: null,
      verifiedById: null,
      verifiedAt: null,
    },
    {
      id: "seed-ach-8",
      studentId: profile2.id,
      title: "Juara 3 Lomba Debat Bahasa Inggris Tingkat Fakultas",
      category: AchievementCategory.NONAKADEMIK,
      level: AchievementLevel.LOKAL,
      organizer: "BEM Fakultas Sains dan Teknologi",
      eventDate: new Date("2023-10-10T00:00:00.000Z"),
      year: 2023,
      rank: "Juara 3",
      description:
        "Kompetisi debat parlementer bahasa Inggris bertema etika teknologi dan keberlanjutan.",
      certificatePath: null,
      certificateName: null,
      photoPath: null,
      status: AchievementStatus.VERIFIED,
      adminNote: "Terverifikasi dari daftar pemenang resmi BEM FST.",
      verifiedById: adminUser.id,
      verifiedAt: new Date("2023-10-18T13:00:00.000Z"),
    },
  ];

  for (const ach of achievementsData) {
    await prisma.achievement.upsert({
      where: { id: ach.id },
      update: ach,
      create: ach,
    });
  }

  // 5. Seed Organizations
  const organizationsData = [
    {
      id: "seed-org-1",
      studentId: profile1.id,
      name: "Himpunan Mahasiswa Teknik Informatika (HIMTI)",
      role: "Kepala Departemen Riset dan Teknologi",
      period: "2024 - 2025",
      description:
        "Menginisiasi program mentoring kompetisi pemrograman dan seminar teknologi bulanan.",
    },
    {
      id: "seed-org-2",
      studentId: profile2.id,
      name: "Himpunan Mahasiswa Sistem Informasi (HIMSI)",
      role: "Sekretaris Umum",
      period: "2024 - 2025",
      description:
        "Mengelola administrasi organisasi dan koordinasi program kerja antar divisi.",
    },
    {
      id: "seed-org-3",
      studentId: profile3.id,
      name: "Himpunan Mahasiswa Teknik Pertambangan (HMTP)",
      role: "Koordinator Lapangan & Ekskursi",
      period: "2024 - 2025",
      description:
        "Mengorganisasi kunjungan industri tambang dan pelatihan keselamatan kerja (K3).",
    },
  ];

  for (const org of organizationsData) {
    await prisma.organization.upsert({
      where: { id: org.id },
      update: org,
      create: org,
    });
  }

  // 6. Seed Trainings
  const trainingsData = [
    {
      id: "seed-trn-1",
      studentId: profile1.id,
      title: "AWS Cloud Practitioner Essentials",
      organizer: "Amazon Web Services Training",
      eventDate: new Date("2025-04-10T00:00:00.000Z"),
      certificatePath: "storage/uploads/certificates/sertifikat-aws-cloud-2025.pdf",
      certificateName: "sertifikat-aws-cloud-2025.pdf",
    },
    {
      id: "seed-trn-2",
      studentId: profile2.id,
      title: "Google UX Design Professional Workshop",
      organizer: "Dicoding & Google Developers",
      eventDate: new Date("2024-08-15T00:00:00.000Z"),
      certificatePath: null,
      certificateName: null,
    },
    {
      id: "seed-trn-3",
      studentId: profile3.id,
      title: "Pelatihan GIS dan Pemodelan Tambang Terbuka",
      organizer: "Pusat Studi Geospasial FST",
      eventDate: new Date("2025-06-20T00:00:00.000Z"),
      certificatePath:
        "storage/uploads/certificates/sertifikat-gis-pertambangan-2025.pdf",
      certificateName: "sertifikat-gis-pertambangan-2025.pdf",
    },
  ];

  for (const trn of trainingsData) {
    await prisma.training.upsert({
      where: { id: trn.id },
      update: trn,
      create: trn,
    });
  }

  // 7. Seed Notifications
  const notificationsData = [
    {
      id: "seed-notif-1",
      userId: student1User.id,
      title: "Prestasi Terverifikasi",
      message:
        'Prestasi "Juara 1 GEMASTIK XVIII Divisi Pengembangan Perangkat Lunak" telah diverifikasi oleh Admin FST.',
      type: NotificationType.VERIFIED,
      isRead: false,
      relatedAchievementId: "seed-ach-1",
    },
    {
      id: "seed-notif-2",
      userId: student2User.id,
      title: "Prestasi Perlu Revisi",
      message:
        'Pengajuan "Penerima Pendanaan PKM Karsa Cipta 2024" ditolak. Silakan periksa catatan admin dan unggah ulang dokumen.',
      type: NotificationType.REJECTED,
      isRead: false,
      relatedAchievementId: "seed-ach-5",
    },
    {
      id: "seed-notif-3",
      userId: student3User.id,
      title: "Selamat Datang di SaintekAchieve",
      message:
        "Lengkapi profil dan unggah prestasi terbaru Anda untuk membangun portofolio digital Fakultas Sains dan Teknologi.",
      type: NotificationType.INFO,
      isRead: true,
      relatedAchievementId: null,
    },
  ];

  for (const notif of notificationsData) {
    await prisma.notification.upsert({
      where: { id: notif.id },
      update: notif,
      create: notif,
    });
  }

  // 8. Seed Bookmarks
  await prisma.bookmark.upsert({
    where: {
      userId_studentProfileId: {
        userId: adminUser.id,
        studentProfileId: profile1.id,
      },
    },
    update: {},
    create: {
      id: "seed-bookmark-1",
      userId: adminUser.id,
      studentProfileId: profile1.id,
    },
  });

  // 9. Seed Activity Logs
  const activityLogsData = [
    {
      id: "seed-log-1",
      userId: student1User.id,
      action: ActivityAction.CREATE,
      entityType: "Achievement",
      entityId: "seed-ach-1",
      description:
        'Mengajukan prestasi "Juara 1 GEMASTIK XVIII Divisi Pengembangan Perangkat Lunak".',
    },
    {
      id: "seed-log-2",
      userId: adminUser.id,
      action: ActivityAction.VERIFY,
      entityType: "Achievement",
      entityId: "seed-ach-1",
      description:
        'Memverifikasi prestasi "Juara 1 GEMASTIK XVIII Divisi Pengembangan Perangkat Lunak" milik Ahmad Fauzan.',
    },
    {
      id: "seed-log-3",
      userId: adminUser.id,
      action: ActivityAction.REJECT,
      entityType: "Achievement",
      entityId: "seed-ach-5",
      description:
        'Menolak prestasi "Penerima Pendanaan PKM Karsa Cipta 2024" milik Nadia Putri Ramadhani dengan catatan revisi dokumen.',
    },
    {
      id: "seed-log-4",
      userId: adminUser.id,
      action: ActivityAction.VERIFY,
      entityType: "Achievement",
      entityId: "seed-ach-6",
      description:
        'Memverifikasi prestasi "Best Paper Student Mining Expo Indonesia 2025" milik Fajar Nugroho.',
    },
  ];

  for (const log of activityLogsData) {
    await prisma.activityLog.upsert({
      where: { id: log.id },
      update: log,
      create: log,
    });
  }

  console.log("Seeding completed successfully!");
}

main()
  .catch((error) => {
    console.error("Error seeding database:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
