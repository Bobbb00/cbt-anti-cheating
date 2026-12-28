# School CBT & Real-Time Anti-Cheating System

Sistem **Computer Based Test (CBT)** berbasis monorepo (`shared`, `server`, `client`) untuk evaluasi akademik sekolah dengan pengawasan *real-time* (**Anti-Cheating & Proctoring System**).

---

## Fitur Utama

- **Zero-Leakage Assessment:** Kunci jawaban (`correctAnswer`) dan token ujian tidak pernah terekspos ke client siswa selama ujian berlangsung.
- **Single Active Session (Anti-Joki):** Setiap login siswa memperbarui `activeTokenId` di database; login dari perangkat lain otomatis membatalkan sesi lama (`401 SESSION_REPLACED`).
- **Pengacakan Soal & Opsi (Fisher-Yates):** Urutan soal dan opsi A–E diacak per sesi siswa dan disimpan konsisten di PostgreSQL (`JSONB`).
- **Server-Side Timer & Hybrid Auto-Save:** Sisa waktu mengacu pada jadwal server (`Math.min(endTime, startTime + durationMinutes)`). Jawaban disimpan instan ke `localStorage` dan disinkronkan secara *idempotent* ke server.
- **Real-Time Proctoring (Socket.io):**
  - Deteksi `EXIT_FULLSCREEN`, `TAB_SWITCH`, `WINDOW_BLUR` (debounce 500ms), serta blokir klik kanan, copy/paste, dan DevTools.
  - Pencatatan `ViolationLog` atomik & *auto-lock* otomatis ketika melewati batas pelanggaran.
  - Dashboard pengawas live dengan aksi **Buka Kunci**, **Reset Login**, **Hentikan Paksa**, dan **Auto-acak Token (5 menit)**.
- **Import & Export Excel (`.xlsx` / `.csv`):**
  - Admin: Import massal Data Kelas, Mata Pelajaran, dan Akun Pengguna + template Excel.
  - Guru: Import massal Bank Soal + Export Rekap Nilai siswa ke Excel.
- **Keamanan Berlapis:** RBAC (`ADMIN`, `GURU`, `SISWA`), Anti-IDOR kepemilikan ujian per guru, `helmet`, `express-rate-limit` pada login & mulai ujian, serta validasi input `zod`.

---

## Tech Stack

| Layer | Teknologi |
| :--- | :--- |
| **Language** | TypeScript (Strict Mode) |
| **Backend** | Node.js, Express.js, Socket.io, Zod, Helmet |
| **Database & ORM** | PostgreSQL, Prisma ORM |
| **Auth** | JWT (`jsonwebtoken`) + `bcryptjs` |
| **Frontend** | React 19, Vite, Tailwind CSS v4, React Router, Axios, Socket.io Client, SheetJS (`xlsx`) |

---

## Struktur Monorepo

```text
cbt-anti-cheating/
├── shared/     # Kontrak tipe TypeScript (@cbt/shared) untuk REST API & Socket.io
├── server/     # Backend Express + Prisma + Socket.io (@cbt/server)
├── client/     # Frontend React + Vite + Tailwind (@cbt/client)
└── docker-compose.yml
```

---

## Menjalankan di Lokal

### 1. Install Dependencies
```powershell
npm install
```
*(Jika menggunakan npm v12 yang memblokir postinstall script, jalankan `npm install-scripts approve prisma @prisma/client @prisma/engines esbuild` lalu `npm rebuild`.)*

### 2. Konfigurasi Environment
1. Buat file `.env` di root proyek untuk Docker Compose:
   ```env
   POSTGRES_USER=postgres
   POSTGRES_PASSWORD=password_kamu
   POSTGRES_DB=cbt_db
   ```
2. Salin `server/.env.example` menjadi `server/.env` dan sesuaikan `DATABASE_URL` (port `5433`) serta `JWT_SECRET` (minimal 16 karakter).

### 3. Nyalakan PostgreSQL, Migrasi, & Seeder
```powershell
docker compose up -d
cd server
npx prisma migrate dev
npm run prisma:seed
```

### 4. Jalankan Development Server
Dari root proyek, buka 2 terminal:
```powershell
# Terminal 1 — Backend (http://localhost:5000)
npm run dev:server

# Terminal 2 — Frontend (http://localhost:5173)
npm run dev:client
```

### Akun Demo (Hasil Seeder)
- **Admin:** `admin1` / `password123`
- **Guru:** `guru1` / `password123`
- **Siswa:** `20241071054` / `password123` (Ujian Demo Token: `PWEB01`)

---

## Script Penting

```powershell
# Cek TypeScript di seluruh workspace (shared, server, client)
npm run typecheck

# Build production frontend
npm run build --workspace=client
```
