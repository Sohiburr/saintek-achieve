# SaintekAchieve — Student Achievement & Portfolio System FST

**SaintekAchieve** adalah aplikasi web sistem manajemen prestasi dan portofolio digital mahasiswa **Fakultas Sains dan Teknologi (FST)** yang dibangun dengan **Next.js 15 (App Router, TypeScript)**, **Tailwind CSS v4**, **Prisma ORM v6 (MySQL)**, dan **Recharts**.

---

## Fitur Utama & Bonus

- **Autentikasi & RBAC**: Login/Register dengan JWT HTTP-Only Cookie (`jose` + `bcryptjs`), proteksi middleware untuk `/dashboard/*`, `/admin/*`, dan `/api/admin/*`, serta tombol **Klik Cepat Akun Demo**.
- **Direktori & Portofolio Publik (`/`, `/portfolio/[nim]`)**: Pencarian dengan debounce 300ms, filter 8 Prodi FST / Kategori / Tahun, pagination, tampilan CV digital terstruktur, pratinjau sertifikat PDF/gambar, galeri foto dokumentasi, **QR Code** (unduh PNG), **Cetak PDF** (`@media print`), **Bookmark**, dan **Ranking Mahasiswa Berprestasi**.
- **Dashboard Mahasiswa (`/dashboard`)**: 7 tab lengkap — Profil Saya (+ upload foto), Prestasi Saya (CRUD + upload sertifikat & foto + catatan admin), Organisasi, Pelatihan/Seminar, Bookmark Favorit, Notifikasi, dan Riwayat Aktivitas.
- **Panel Administrator (`/admin`)**: KPI Cards & 2 grafik **Recharts** responsif (per Kategori & tren per Tahun), antrean Verifikasi Prestasi (Setujui/Tolak dengan notifikasi & activity log otomatis), Laporan & **Ekspor Excel (`.xlsx`)**, Cetak Laporan PDF, Log Aktivitas Sistem, dan Kelola Pengguna (Mobile Card View di layar HP).
- **Dwibahasa (ID / EN)**: Toggle `[ID | EN]` di Navbar dengan persistensi cookie server hydration.

---

## Prasyarat

- Node.js `>= 20`
- MySQL Server lokal (XAMPP / Laragon / MySQL Community) dengan database `fst_portfolio`

---

## Instalasi & Menjalankan Proyek

1. **Instal dependensi**:
   ```bash
   npm install
   ```
2. **Konfigurasi environment**:
   Salin `.env.example` menjadi `.env` lalu sesuaikan `DATABASE_URL` dan `JWT_SECRET`:
   ```env
   DATABASE_URL="mysql://root:@localhost:3306/fst_portfolio"
   JWT_SECRET="ganti-dengan-secret-minimal-32-karakter"
   NEXT_PUBLIC_APP_URL="http://localhost:3000"
   ```
3. **Sinkronkan skema database & isi data sampel**:
   ```bash
   npm run db:push
   npm run db:seed
   ```
4. **Jalankan server pengembangan**:
   ```bash
   npm run dev
   ```
   Buka [http://localhost:3000](http://localhost:3000).

---

## Skrip Tersedia

| Perintah | Keterangan |
| :--- | :--- |
| `npm run dev` | Menjalankan server pengembangan Next.js |
| `npm run build` | Membangun aplikasi untuk produksi |
| `npm run start` | Menjalankan hasil build produksi |
| `npm run lint` | Menjalankan pemeriksaan ESLint |
| `npm run db:generate` | Generate Prisma Client |
| `npm run db:push` | Sinkronisasi skema Prisma ke MySQL |
| `npm run db:seed` | Menjalankan seeder idempoten |
| `npm run db:studio` | Membuka Prisma Studio |

---

## Akses Web Di sini
https://saintek-achieve.vercel.app/
## Akun Demo

- **Admin FST**: `admin@fst.ac.id` / `AdminFST123!`
- **Mahasiswa**: `mahasiswa@fst.ac.id` / `UserFST123!` (NIM `11220910000001`)

---

## Akses via Cloudflare Tunnel (Opsional)

Middleware redirect dan flag `Secure` cookie telah mendukung header reverse proxy (`x-forwarded-host`, `x-forwarded-proto`, `cf-visitor`), sehingga aman diakses melalui Cloudflare Tunnel:

```bash
cloudflared tunnel --url http://localhost:3000
```
