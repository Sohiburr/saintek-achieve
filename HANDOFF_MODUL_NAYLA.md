# Paket Handoff Modul Tutorial — SaintekAchieve

Dokumen ini disiapkan sebagai bahan baku penyusunan **Modul Tutorial (.docx & .pdf)** untuk **Nayla**. Seluruh informasi, struktur folder, diagram Mermaid, potongan kode, dan daftar API mengacu langsung pada implementasi aktual proyek **SaintekAchieve**.

---

## 1. Identitas Aplikasi & Tech Stack

- **Nama Aplikasi**: **SaintekAchieve** — *Student Achievement and Portfolio System*
- **Instansi**: Fakultas Sains dan Teknologi (8 Program Studi: TI, SI, MTK, FIS, KIM, BIO, AGR, TP)
- **Database**: MySQL (`fst_portfolio`)
- **Tema UI**: Akademik modern bersih (Navy `#1B365D`, aksen Emerald & Amber), dwibahasa **ID / EN** (`saintek_locale` cookie), responsif Desktop & HP.

| Lapisan | Teknologi & Versi | Kegunaan |
| :--- | :--- | :--- |
| Framework | Next.js `^15.3.1` (App Router) | Full-stack SSR, API Routes, Middleware RBAC |
| UI Library | React `^19.1.0` & TypeScript `^5.8.3` | Komponen UI type-safe |
| Styling | Tailwind CSS `^4.1.4` & `shadcn/ui` | Utility-first CSS & komponen akademik |
| ORM & DB | Prisma ORM `^6.6.0` (MySQL) | Schema, relasi 9 tabel, query type-safe |
| Auth & Security | `jose` `^6.0.10`, `bcryptjs` `^3.0.2`, `zod` `^3.24.3` | JWT HTTP-Only cookie, hashing password, validasi |
| Visualisasi | Recharts `^2.15.3` & `lucide-react` `^0.503.0` | Grafik statistik kategori/tahunan & ikon |
| Utilitas | `qrcode` `^1.5.4` & `xlsx` `^0.18.5` | QR Code portofolio (PNG) & ekspor Excel (`.xlsx`) |

---

## 2. Struktur Folder Proyek

```text
saintek-achieve/
├── prisma/
│   ├── schema.prisma                # 9 model + enum + index MySQL
│   └── seed.ts                      # Seeder idempoten (8 prodi, 4 akun, 8 prestasi, file placeholder)
├── storage/
│   └── uploads/
│       ├── profiles/.gitkeep        # Foto profil (JPG/PNG maks 5 MB)
│       ├── certificates/.gitkeep    # Sertifikat prestasi & pelatihan (PDF/JPG/PNG maks 10 MB)
│       └── docs/.gitkeep            # Foto dokumentasi kegiatan (JPG/PNG maks 5 MB)
├── src/
│   ├── middleware.ts                # Proteksi RBAC (/admin, /api/admin, /dashboard) + proxy-safe redirect
│   ├── messages/
│   │   ├── id.json                  # Kamus Bahasa Indonesia (259 key)
│   │   └── en.json                  # Kamus Bahasa Inggris (259 key, 100% sinkron)
│   ├── lib/
│   │   ├── prisma.ts                # Singleton PrismaClient
│   │   ├── jwt.ts                   # Edge-safe JWT (jose)
│   │   ├── auth.ts                  # bcryptjs, getCurrentUser, requireAuth, requireAdmin, HTTPS cookie
│   │   ├── file-storage.ts          # Validasi ekstensi+MIME+magic bytes, UUID, anti path traversal
│   │   ├── api-utils.ts             # Error handler, pagination, FormData helper, logActivity
│   │   ├── i18n.ts                  # Helper translasi & URL file
│   │   └── utils.ts                 # Helper cn()
│   ├── components/
│   │   ├── brand/logo.tsx           # Logo SVG kustom SaintekAchieve
│   │   ├── layout/                  # Navbar adaptif (ID|EN + lonceng notifikasi) & Footer
│   │   ├── providers/               # LanguageProvider, ToastProvider, AuthProvider
│   │   ├── ui/                      # Button, Card, Input, Select, Textarea, Badge, Modal, FilePreviewModal
│   │   ├── dashboard/               # StudentDashboard, AchievementsTab, OrganizationsTab, TrainingsTab
│   │   └── admin/                   # AdminStatsTab (Recharts), AdminVerifyTab, AdminReportsTab, AdminUsers/Logs
│   └── app/
│       ├── icon.svg                 # Favicon SVG SaintekAchieve
│       ├── globals.css              # Tema Tailwind v4 + @media print
│       ├── layout.tsx               # RootLayout + server hydration cookie bahasa & sesi
│       ├── page.tsx                 # Beranda, Pencarian, Filter, Direktori & Ranking
│       ├── login/page.tsx           # Login + Klik Cepat Akun Demo
│       ├── register/page.tsx        # Registrasi Mahasiswa + auto StudentProfile
│       ├── portfolio/[nim]/page.tsx # Portofolio CV Digital + QR Code + Cetak PDF + Bookmark
│       ├── dashboard/page.tsx       # Dashboard Mahasiswa (7 Tab)
│       ├── admin/page.tsx           # Panel Admin FST (5 Tab)
│       └── api/                     # 19+ route handler REST API
├── .env.example
├── .gitignore
├── HANDOFF_MODUL_NAYLA.md
└── README.md
```

---

## 3. Diagram Mermaid (Siap Render di Modul)

### 3.1 Entity Relationship Diagram (ERD 9 Tabel)

```mermaid
erDiagram
    User ||--o| StudentProfile : "memiliki"
    User ||--o{ Achievement : "memverifikasi"
    User ||--o{ Notification : "menerima"
    User ||--o{ Bookmark : "menyimpan"
    User ||--o{ ActivityLog : "mencatat"
    StudyProgram ||--o{ StudentProfile : "menaungi"
    StudentProfile ||--o{ Achievement : "memiliki"
    StudentProfile ||--o{ Organization : "mengikuti"
    StudentProfile ||--o{ Training : "mengikuti"
    StudentProfile ||--o{ Bookmark : "di-bookmark"
    Achievement ||--o{ Notification : "memicu"

    User {
        string id PK
        string name
        string email UK
        string passwordHash
        enum role "ADMIN | STUDENT"
    }
    StudyProgram {
        string id PK
        string code UK
        string nameId
        string nameEn
    }
    StudentProfile {
        string id PK
        string userId FK
        string nim UK
        string studyProgramId FK
        string faculty
        string portfolioSlug UK
        string avatarPath
    }
    Achievement {
        string id PK
        string studentId FK
        string title
        enum category
        enum level
        int year
        enum status "PENDING | VERIFIED | REJECTED"
        string verifiedById FK
    }
    Organization {
        string id PK
        string studentId FK
        string name
        string role
        string period
    }
    Training {
        string id PK
        string studentId FK
        string title
        string organizer
        datetime eventDate
    }
    Notification {
        string id PK
        string userId FK
        string title
        enum type "VERIFIED | REJECTED | INFO"
        boolean isRead
        string relatedAchievementId FK
    }
    Bookmark {
        string id PK
        string userId FK
        string studentProfileId FK
    }
    ActivityLog {
        string id PK
        string userId FK
        enum action "CREATE | UPDATE | DELETE | VERIFY | REJECT"
        string entityType
        string entityId
    }
```

### 3.2 Flowchart Verifikasi Prestasi Admin

```mermaid
flowchart TD
    A["Mahasiswa Login & Unggah Prestasi"] --> B["Validasi File (Ekstensi, MIME, Magic Bytes)"]
    B -->|Tidak Valid| C["Tolak Upload (HTTP 400)"]
    B -->|Valid| D["Simpan File UUID & Insert DB (Status: PENDING)"]
    D --> E["Catat ActivityLog (CREATE)"]
    E --> F["Admin FST Membuka Tab Verifikasi"]
    F --> G["Pratinjau Sertifikat & Periksa Data"]
    G --> H{"Keputusan Admin"}
    H -->|Setujui| I["Transaksi: Status -> VERIFIED"]
    H -->|Tolak + Catatan| J["Transaksi: Status -> REJECTED"]
    I --> K["Buat Notification (VERIFIED) & ActivityLog (VERIFY)"]
    J --> L["Buat Notification (REJECTED) & ActivityLog (REJECT)"]
    K --> M["Prestasi Tampil di Portofolio Publik & Ranking"]
    L --> N["Mahasiswa Menerima Notifikasi Revisi"]
```

---

## 4. Potongan Kode Inti (12 Fitur Utama & 13 Fitur Bonus)

### 4.1 Validasi File Ketat dengan Magic Bytes & Anti Path Traversal (`src/lib/file-storage.ts`)
```ts
const PDF_SPEC = {
  ext: ".pdf",
  mimes: ["application/pdf"],
  checkMagicBytes: (buf: Buffer) =>
    buf.length >= 5 &&
    buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46 && buf[4] === 0x2d,
};
```

### 4.2 Transaksi Verifikasi Admin + Notifikasi + ActivityLog (`src/app/api/admin/achievements/[id]/verify/route.ts`)
```ts
await prisma.$transaction(async (tx) => {
  const updated = await tx.achievement.update({
    where: { id },
    data: { status, adminNote, verifiedById: admin.id, verifiedAt: new Date() },
  });
  await tx.notification.create({
    data: {
      userId: existing.student.userId,
      title: isVerified ? "Prestasi Terverifikasi" : "Prestasi Ditolak / Perlu Revisi",
      message: notifMessage,
      type: isVerified ? NotificationType.VERIFIED : NotificationType.REJECTED,
      relatedAchievementId: existing.id,
    },
  });
  await logActivity({
    userId: admin.id,
    action: isVerified ? ActivityAction.VERIFY : ActivityAction.REJECT,
    entityType: "Achievement",
    entityId: existing.id,
    description: "...",
    tx,
  });
  return updated;
});
```

### 4.3 Middleware RBAC & Proxy/Cloudflare Tunnel Safe Redirect (`src/middleware.ts`)
```ts
function getPublicOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  const isCfHttps = (request.headers.get("cf-visitor") ?? "").includes('"https"');
  const resolvedProto = forwardedProto === "http" || forwardedProto === "https"
    ? forwardedProto : isCfHttps ? "https" : null;
  if (forwardedHost) return `${resolvedProto ?? "https"}://${forwardedHost}`;
  const host = request.headers.get("host")?.trim();
  if (host) {
    const fallbackProto = host.endsWith(".trycloudflare.com") ? "https" : "http";
    return `${resolvedProto ?? fallbackProto}://${host}`;
  }
  return request.nextUrl.origin;
}
```

### 4.4 Ekspor Excel `.xlsx` (`src/app/api/admin/export/excel/route.ts`)
```ts
const worksheet = XLSX.utils.json_to_sheet(rows);
const workbook = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(workbook, worksheet, "Prestasi Mahasiswa");
const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;
```

### 4.5 QR Code Portofolio & Cetak CV PDF (`src/app/portfolio/[nim]/page.tsx`)
```ts
const dataUrl = await QRCode.toDataURL(window.location.href, {
  width: 280,
  margin: 2,
  color: { dark: "#1B365D", light: "#FFFFFF" },
});
// Cetak CV profesional menggunakan @media print:
window.print();
```

---

## 5. Daftar Lengkap Endpoint API

| Method | Endpoint | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Publik | Registrasi mahasiswa + otomatis buat `StudentProfile` |
| `POST` | `/api/auth/login` | Publik | Login + set JWT HTTP-Only cookie |
| `POST` | `/api/auth/logout` | Auth | Hapus sesi cookie |
| `GET` | `/api/auth/me` | Auth | Ambil data pengguna aktif |
| `GET` | `/api/study-programs` | Publik | Daftar 8 Prodi FST (ID & EN) |
| `GET`, `PATCH` | `/api/profile` | Auth | Kelola profil mahasiswa + upload foto profil |
| `GET`, `POST` | `/api/achievements` | Publik / Auth | Search, filter, pagination & tambah prestasi + upload file |
| `GET`, `PATCH`, `DELETE` | `/api/achievements/[id]` | Owner / Admin | Detail, ubah (reset PENDING jika mahasiswa), hapus + file |
| `GET`, `POST` | `/api/organizations` | Auth | Daftar & tambah pengalaman organisasi |
| `PATCH`, `DELETE` | `/api/organizations/[id]` | Owner / Admin | Ubah & hapus organisasi |
| `GET`, `POST` | `/api/trainings` | Auth | Daftar & tambah pelatihan + upload sertifikat |
| `PATCH`, `DELETE` | `/api/trainings/[id]` | Owner / Admin | Ubah & hapus pelatihan + file sertifikat |
| `GET` | `/api/files/[...path]` | Publik | Sajikan file lokal aman (`Content-Disposition: inline`) |
| `GET` | `/api/portfolios` | Publik | Direktori mahasiswa (search, filter prodi, pagination) |
| `GET` | `/api/portfolios/[nim]` | Publik | Detail portofolio CV publik (via NIM atau `portfolioSlug`) |
| `GET` | `/api/ranking` | Publik | Ranking mahasiswa berprestasi (filter prodi & tahun) |
| `GET`, `POST` | `/api/bookmarks` | Auth | Daftar & toggle bookmark portofolio |
| `GET`, `PATCH` | `/api/notifications` | Auth | Daftar notifikasi & tandai sudah dibaca |
| `GET` | `/api/stats` | Publik | KPI & agregasi grafik Recharts (kategori & tahunan) |
| `GET` | `/api/activity-logs` | Auth | Admin lihat semua, Mahasiswa lihat miliknya sendiri |
| `PATCH` | `/api/admin/achievements/[id]/verify` | **ADMIN** | Verifikasi/Tolak + otomatis Notification & ActivityLog |
| `GET` | `/api/admin/export/excel` | **ADMIN** | Unduh laporan prestasi format `.xlsx` |
| `GET` | `/api/admin/reports` | **ADMIN** | Laporan terstruktur per prodi & periode untuk cetak |
| `GET`, `PATCH`, `DELETE` | `/api/admin/users` | **ADMIN** | Kelola pengguna (proteksi anti hapus/demote diri sendiri) |

---

## 6. Panduan Backup Database (`mysqldump`)

Untuk membuat file dump SQL pengumpulan proyek ke `database/fst_portfolio.sql`:

```powershell
# Buat folder database jika belum ada
New-Item -ItemType Directory -Force -Path database

# Jalankan mysqldump (sesuaikan path XAMPP/Laragon bila perlu)
mysqldump -u root fst_portfolio > database/fst_portfolio.sql

# Contoh jika memakai XAMPP di Windows:
# C:\xampp\mysql\bin\mysqldump.exe -u root fst_portfolio > database\fst_portfolio.sql
```

Untuk mengimpor ulang di mesin lain:
```powershell
mysql -u root -e "CREATE DATABASE IF NOT EXISTS fst_portfolio;"
mysql -u root fst_portfolio < database/fst_portfolio.sql
```

---

## 7. Daftar Akun Demo

| Peran | Email | Password | NIM / Prodi |
| :--- | :--- | :--- | :--- |
| **Admin FST** | `admin@fst.ac.id` | `AdminFST123!` | — |
| **Mahasiswa 1** | `mahasiswa@fst.ac.id` | `UserFST123!` | `11220910000001` — Teknik Informatika (TI) |
| **Mahasiswa 2** | `nadia.putri@fst.ac.id` | `UserFST123!` | `11220930000012` — Sistem Informasi (SI) |
| **Mahasiswa 3** | `fajar.nugroho@fst.ac.id` | `UserFST123!` | `11220980000025` — Teknik Pertambangan (TP) |
