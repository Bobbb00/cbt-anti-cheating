# System Architecture & Technical Specification: School CBT & Real-Time Anti-Cheating System

| Metadata | Detail |
| :--- | :--- |
| **Document Version** | 1.0.0 |
| **Target Environment** | School Computer Lab (Desktop Browser - LAN/WAN) |
| **Architecture Pattern** | Monorepo (Client-Server with Shared Type Contracts) |
| **Core Stack** | TypeScript, React, Express.js, Prisma ORM, PostgreSQL, Socket.io |

---

## 1. Executive Summary & System Overview
Sistem **Computer Based Test (CBT)** ini dirancang khusus untuk kebutuhan evaluasi akademik tingkat SMA/SMK berbasis laboratorium komputer. Sistem memisahkan tanggung jawab antara pengelolaan bank soal, mesin ujian siswa yang tahan terhadap gangguan jaringan (*offline-resilient*), serta mekanisme pengawasan *real-time* (**Anti-Cheating & Violation Alert System**) untuk mendeteksi dan mengunci sesi ujian siswa yang terindikasi melakukan pelanggaran.

### Core Objectives
1. **Zero-Leakage Assessment:** Kunci jawaban tidak pernah terekspos ke sisi *client* selama sesi ujian berlangsung.
2. **Real-Time Proctoring:** Pelanggaran sisi *browser* (pindah tab, keluar mode layar penuh, kehilangan fokus jendela) langsung dilaporkan melalui WebSocket ke *dashboard* pengawas dan memicu penguncian otomatis (*auto-lock*) jika melewati batas toleransi.
3. **High Reliability:** Mekanisme *hybrid auto-save* (`localStorage` + *debounced API sync*) dan sinkronisasi waktu berbasis server mencegah kehilangan data akibat ketidakstabilan jaringan lokal sekolah.

---

## 2. Technology Stack

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Language** | TypeScript (v5.x - Strict Mode) | Menjamin *end-to-end type safety* antara REST API, Database, dan *payload* Socket.io. |
| **Backend Runtime** | Node.js + Express.js | Ringan, non-blocking I/O, dan optimal untuk menangani konkurensi tinggi saat ujian dimulai serentak. |
| **Database** | PostgreSQL | Relasional yang kuat dengan dukungan tipe data `JSONB` untuk menyimpan urutan soal/opsi acak per sesi. |
| **ORM** | Prisma ORM | *Type-safe database client*, manajemen migrasi skema yang bersih, dan proteksi *SQL injection*. |
| **Real-Time Engine** | Socket.io | Komunikasi dua arah berlatensi rendah untuk *broadcast* sinyal pelanggaran dan kontrol pengawas (*Unlock/Force Submit*). |
| **Authentication** | JSON Web Token (JWT) + bcrypt | Autentikasi *stateless* dengan validasi *Single Active Session* di database untuk mencegah joki/login ganda. |
| **Frontend (Client)** | React + Vite + Tailwind CSS | Antarmuka ujian responsif dengan fokus pada kontras tinggi dan manajemen *browser event listeners*. |

---

## 3. Monorepo Directory Structure

```text
cbt-anti-cheating/
├── shared/                         # Shared TypeScript Contracts (Single Source of Truth)
│   └── types/
│       ├── auth.types.ts           # Payload & Response DTO untuk Autentikasi
│       ├── exam.types.ts           # Struktur Soal, Sesi, dan Jawaban
│       └── socket.types.ts         # Interface ClientToServerEvents & ServerToClientEvents
│
├── server/                         # Backend Application (Express + Prisma + Socket.io)
│   ├── prisma/
│   │   ├── schema.prisma           # Definisi model database, relasi, enum, dan indexing
│   │   └── seed.ts                 # Seeder akun Admin, Guru, Siswa, dan paket soal dummy
│   ├── src/
│   │   ├── config/
│   │   │   ├── database.ts         # Inisialisasi PrismaClient singleton
│   │   │   └── env.ts              # Validasi environment variables
│   │   ├── middlewares/
│   │   │   ├── auth.middleware.ts  # Verifikasi JWT & Single Active Session check
│   │   │   ├── rbac.middleware.ts  # Pembatasan akses berdasarkan Role (ADMIN/GURU/SISWA)
│   │   │   └── error.middleware.ts # Global error handler terstandarisasi
│   │   ├── modules/
│   │   │   ├── auth/               # Controller, Service, & Route Autentikasi
│   │   │   ├── master/             # Manajemen Kelas, Mapel, dan User
│   │   │   ├── exams/              # CRUD Ujian, Bank Soal, dan Generator Token
│   │   │   └── sessions/           # Start Exam, Auto-Save Answer, Submit, & Kontrol Pengawas
│   │   ├── sockets/
│   │   │   ├── socket.server.ts    # Konfigurasi instance Socket.io & JWT Socket Auth
│   │   │   └── exam.handler.ts     # Handler event pelanggaran & room pengawas
│   │   ├── utils/
│   │   │   ├── randomizer.ts       # Algoritma Fisher-Yates untuk acak soal & opsi A-E
│   │   │   └── jwt.util.ts         # Helper generate & verify token
│   │   ├── app.ts                  # Konfigurasi Express middlewares & routes
│   │   └── server.ts               # Entry point HTTP Server + Socket.io attachment
│   ├── package.json
│   └── tsconfig.json
│
├── client/                         # Frontend Application (React + Vite + Tailwind)
│   ├── src/
│   │   ├── api/                    # Axios instance & service pemanggil endpoint backend
│   │   ├── components/             # UI Components (ExamTimer, QuestionGrid, ViolationModal)
│   │   ├── context/                # AuthContext & SocketContext
│   │   ├── hooks/
│   │   │   ├── useAntiCheat.ts     # Custom hook deteksi Fullscreen, Tab Switch, Blur, & Keyblock
│   │   │   └── useHybridSave.ts    # Custom hook auto-save ke localStorage & backend API
│   │   ├── pages/
│   │   │   ├── auth/               # Login Page
│   │   │   ├── admin/              # Manajemen User, Kelas, & Mapel
│   │   │   ├── teacher/            # Bank Soal, Setup Ujian, & Live Monitoring Dashboard
│   │   │   └── student/            # Ruang Tunggu Token & Halaman Pengerjaan Ujian
│   │   └── App.tsx
│   ├── package.json
│   └── tsconfig.json
│
├── SPEC.md                         # Dokumen Spesifikasi Teknis ini
└── package.json                    # Root workspace configuration
```

---

## 4. Database Schema Design (Prisma Entity Overview)

### Enumerations
- **`Role`**: `ADMIN`, `GURU`, `SISWA`
- **`SessionStatus`**: `IN_PROGRESS`, `LOCKED`, `FINISHED`
- **`ViolationType`**: `TAB_SWITCH`, `WINDOW_BLUR`, `EXIT_FULLSCREEN`, `DEVTOOLS_ATTEMPT`, `RESTRICTED_KEY`

### Core Models & Relations
1. **`User`**: `id`, `username` (NIS/NIP), `passwordHash`, `fullName`, `role`, `classId` (nullable), `activeTokenId` (untuk validasi *single device session*).
2. **`ClassRoom`**: `id`, `name` (e.g., `"XII RPL 1"`), `gradeLevel`.
3. **`Subject`**: `id`, `code`, `name`.
4. **`Exam`**: `id`, `title`, `subjectId`, `teacherId`, `durationMinutes`, `token` (6-char uppercase), `maxViolations` (default: `3`), `isRandomized` (boolean), `startTime`, `endTime`.
5. **`Question`**: `id`, `examId`, `questionText`, `imageUrl` (nullable), `options` (`JSONB`: `{ A: string, B: string, C: string, D: string, E: string }`), `correctAnswer` (`"A" | "B" | "C" | "D" | "E"`).
6. **`ExamSession`**: `id`, `examId`, `studentId`, `status` (`SessionStatus`), `startedAt`, `finishedAt`, `violationCount` (default: `0`), `questionOrder` (`JSONB`: array of `questionId`), `optionOrder` (`JSONB`: map of `questionId` to shuffled option keys).
   - *Unique Constraint:* `@@unique([examId, studentId])`
7. **`StudentAnswer`**: `id`, `sessionId`, `questionId`, `selectedOption` (nullable), `isDoubtful` (boolean, default: `false`), `updatedAt`.
   - *Unique Constraint:* `@@unique([sessionId, questionId])`
8. **`ViolationLog`**: `id`, `sessionId`, `type` (`ViolationType`), `description`, `createdAt`.

### Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    ClassRoom ||--o{ User : "has"
    User ||--o{ Exam : "creates (teacher)"
    Subject ||--o{ Exam : "categorizes"
    Exam ||--o{ Question : "contains"
    Exam ||--o{ ExamSession : "has"
    User ||--o{ ExamSession : "takes (student)"
    ExamSession ||--o{ StudentAnswer : "records"
    Question ||--o{ StudentAnswer : "answered in"
    ExamSession ||--o{ ViolationLog : "logs"

    ClassRoom {
        string id PK
        string name UK
        string gradeLevel
    }

    User {
        string id PK
        string username UK
        string passwordHash
        string fullName
        Role role
        string classId FK
        string activeTokenId
    }

    Subject {
        string id PK
        string code UK
        string name
    }

    Exam {
        string id PK
        string title
        string subjectId FK
        string teacherId FK
        int durationMinutes
        string token
        int maxViolations
        boolean isRandomized
        datetime startTime
        datetime endTime
    }

    Question {
        string id PK
        string examId FK
        string questionText
        string imageUrl
        json options
        string correctAnswer
    }

    ExamSession {
        string id PK
        string examId FK
        string studentId FK
        SessionStatus status
        datetime startedAt
        datetime finishedAt
        float score
        int violationCount
        json questionOrder
        json optionOrder
    }

    StudentAnswer {
        string id PK
        string sessionId FK
        string questionId FK
        string selectedOption
        boolean isDoubtful
    }

    ViolationLog {
        string id PK
        string sessionId FK
        ViolationType type
        string description
        datetime createdAt
    }
```

---

## 5. REST API Documentation

**Base URL:** `/api/v1`  
**Standard Response Envelope:**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {}
}
```

### 5.1 Authentication (`/auth`)

#### `POST /auth/login`
Autentikasi pengguna dan menerbitkan JWT. Jika role `SISWA`, memperbarui `activeTokenId` untuk membatalkan sesi di perangkat lain.
- **Auth:** Public
- **Request Body:**
```json
{
  "username": "202410051",
  "password": "password123"
}
```
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Login berhasil",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "user": {
      "id": "uuid-user",
      "username": "202410051",
      "fullName": "Ahmad Fauzi",
      "role": "SISWA"
    }
  }
}
```

---

### 5.2 Exam & Question Management (`/exams`)

#### `POST /exams`
Membuat jadwal paket ujian baru.
- **Auth:** `Bearer Token` (`GURU` / `ADMIN`)
- **Request Body:**
```json
{
  "title": "UAS Pemrograman Web XII RPL",
  "subjectId": "uuid-subject",
  "durationMinutes": 90,
  "maxViolations": 3,
  "isRandomized": true,
  "startTime": "2026-12-10T08:00:00.000Z",
  "endTime": "2026-12-10T10:00:00.000Z"
}
```

#### `POST /exams/:examId/questions`
Menambahkan butir soal pilihan ganda ke dalam paket ujian.
- **Auth:** `Bearer Token` (`GURU` / `ADMIN`)
- **Request Body:**
```json
{
  "questionText": "Protokol standar untuk komunikasi full-duplex real-time di web adalah...",
  "options": {
    "A": "HTTP/1.1",
    "B": "WebSocket",
    "C": "FTP",
    "D": "SMTP",
    "E": "ICMP"
  },
  "correctAnswer": "B"
}
```

#### `PATCH /exams/:examId/refresh-token`
Mengacak ulang kode token ujian 6 karakter agar siswa di luar lab tidak bisa masuk.
- **Auth:** `Bearer Token` (`GURU` / `ADMIN`)
- **Response (`200 OK`):** `{ "success": true, "data": { "token": "X9K2LP" } }`

---

### 5.3 Student Exam Engine (`/sessions`)

#### `POST /sessions/start`
Memvalidasi token ujian, membuat `ExamSession` baru (atau melanjutkan sesi yang sudah ada jika belum `FINISHED`), mengacak urutan soal/opsi jika baru pertama kali mulai, dan mengembalikan soal **tanpa** `correctAnswer`.
- **Auth:** `Bearer Token` (`SISWA`)
- **Request Body:**
```json
{
  "examId": "uuid-exam",
  "token": "X9K2LP"
}
```
- **Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "sessionId": "uuid-session",
    "status": "IN_PROGRESS",
    "violationCount": 0,
    "maxViolations": 3,
    "serverTime": "2026-12-10T08:05:12.000Z",
    "endTime": "2026-12-10T09:35:12.000Z",
    "questions": [
      {
        "id": "uuid-q1",
        "questionText": "Protokol standar untuk komunikasi full-duplex...",
        "options": {
          "A": "FTP",
          "B": "WebSocket",
          "C": "HTTP/1.1",
          "D": "ICMP",
          "E": "SMTP"
        },
        "savedAnswer": null,
        "isDoubtful": false
      }
    ]
  }
}
```

#### `PUT /sessions/:sessionId/answers`
Menyimpan jawaban siswa secara *idempotent* (*upsert*). Wajib menolak request dengan status `403 Forbidden` jika `status === "LOCKED"` atau waktu server telah melewati `endTime`.
- **Auth:** `Bearer Token` (`SISWA`)
- **Request Body:**
```json
{
  "questionId": "uuid-q1",
  "selectedOption": "B",
  "isDoubtful": false
}
```

#### `POST /sessions/:sessionId/submit`
Mengakhiri ujian siswa, mengubah status sesi menjadi `FINISHED`, dan menghitung skor Pilihan Ganda secara otomatis di backend.
- **Auth:** `Bearer Token` (`SISWA`)

---

### 5.4 Proctor Monitoring & Intervention (`/proctor`)

#### `GET /proctor/exams/:examId/monitoring`
Mengambil daftar seluruh peserta ujian beserta status sesi dan riwayat log pelanggaran terkini untuk inisialisasi *dashboard* pengawas.
- **Auth:** `Bearer Token` (`GURU` / `ADMIN`)

#### `PATCH /proctor/sessions/:sessionId/unlock`
Membuka kunci sesi siswa yang berstatus `LOCKED` agar dapat melanjutkan ujian, serta mengirim sinyal pembukaan kunci via Socket.io ke browser siswa.
- **Auth:** `Bearer Token` (`GURU` / `ADMIN`)

#### `PATCH /proctor/sessions/:sessionId/reset-login`
Mereset `activeTokenId` milik siswa sehingga siswa dapat melakukan login ulang di komputer lab cadangan jika komputer sebelumnya mengalami gangguan teknis.
- **Auth:** `Bearer Token` (`GURU` / `ADMIN`)

#### `POST /proctor/sessions/:sessionId/force-submit`
Menghentikan paksa ujian siswa dan menghitung nilai berdasarkan jawaban terakhir yang tersimpan.
- **Auth:** `Bearer Token` (`GURU` / `ADMIN`)

---

## 6. Real-Time WebSocket Architecture (Socket.io)

### Room Topology
1. **Proctor Room (`proctor_room:{examId}`):** Diikuti oleh Guru/Pengawas saat membuka halaman *Live Monitoring* untuk ujian tertentu.
2. **Student Session Room (`session_room:{sessionId}`):** Diikuti oleh Siswa selama berada di halaman pengerjaan ujian untuk menerima perintah langsung dari pengawas (*Unlock* / *Force Submit*).

### Typed Event Contracts

#### Client-to-Server Events (`ClientToServerEvents`)
| Event Name | Payload Type | Trigger & Behavior |
| :--- | :--- | :--- |
| `join_proctor_room` | `{ examId: string }` | Pengawas bergabung ke room pantauan ujian. |
| `join_student_session` | `{ sessionId: string, examId: string }` | Siswa bergabung ke room sesi; backend mem-broadcast status `ONLINE` ke pengawas. |
| `report_violation` | `{ sessionId: string, type: ViolationType, description: string }` | Dikirim otomatis oleh hook `useAntiCheat` saat pelanggaran terdeteksi. Backend menyimpan log, menambah `violationCount`, dan mengunci sesi jika `violationCount >= maxViolations`. |

#### Server-to-Client Events (`ServerToClientEvents`)
| Event Name | Target Room | Payload Type | Behavior |
| :--- | :--- | :--- | :--- |
| `student_status_changed` | `proctor_room:{examId}` | `{ sessionId: string, studentName: string, status: "ONLINE" \| "OFFLINE" \| "LOCKED" \| "FINISHED", violationCount: number }` | Memperbarui baris status siswa secara *real-time* di tabel pengawas. |
| `violation_alert` | `proctor_room:{examId}` | `{ sessionId: string, studentName: string, type: ViolationType, description: string, violationCount: number, isLocked: boolean, timestamp: string }` | Memicu notifikasi *toast*/alarm merah di layar pengawas. |
| `session_locked` | `session_room:{sessionId}` | `{ reason: string, violationCount: number }` | Memaksa layar ujian siswa tertutup oleh *overlay* blokir. |
| `session_unlocked` | `session_room:{sessionId}` | `{ message: string }` | Menghilangkan *overlay* blokir dan mengizinkan siswa melanjutkan ujian. |
| `force_submitted` | `session_room:{sessionId}` | `{ message: string }` | Mengarahkan browser siswa keluar dari halaman ujian ke halaman selesai. |

---

## 7. Security & Anti-Cheating Enforcement Rules

1. **Frontend Defense Layers (`useAntiCheat` Hook):**
   - **Fullscreen Enforcement:** Memblokir tampilan soal hingga `document.documentElement.requestFullscreen()` aktif. Event `fullscreenchange` memicu `report_violation` (`EXIT_FULLSCREEN`).
   - **Focus & Visibility Tracking:** Event `visibilitychange` (`document.hidden === true`) memicu `TAB_SWITCH`; event `window.onblur` memicu `WINDOW_BLUR` (dengan *debounce* 500ms agar tidak memicu *double-count* bersamaan dengan `visibilitychange`).
   - **Input & Context Sanitization:** Mencegah `contextmenu` (klik kanan), `copy`, `cut`, `paste`, serta kombinasi tombol `F12`, `Ctrl+Shift+I`, `Ctrl+Shift+J`, `Ctrl+U`, dan `Alt+Tab`.
2. **Backend Defense Layers:**
   - **Server-Side Timer Authority:** Durasi sisa ujian selalu dihitung dari `endTime - serverTime`. Permintaan penyimpanan jawaban yang masuk melebihi `endTime` (dengan toleransi latensi jaringan maksimal 5 detik) otomatis ditolak.
   - **Single Active Session Middleware:** Setiap login siswa menghasilkan UUID baru pada kolom `activeTokenId` yang juga disematkan di *payload* JWT. Jika ada request menggunakan token lama dari komputer lain, middleware langsung menolak dengan `401 Unauthorized (SESSION_REPLACED)`.

---

## 8. Implementation Milestones (Backend-First Workflow)

- [ ] **Phase 1: Foundation & Contracts** — Setup monorepo, definisi `shared/types`, dan migrasi database via `schema.prisma`.
- [ ] **Phase 2: Auth & Master Data** — Implementasi JWT, RBAC middleware, *Single Active Session*, dan CRUD kelas/mapel/user.
- [ ] **Phase 3: Exam & Question Core** — Implementasi CRUD bank soal, generator token dinamis, dan algoritma pengacakan soal/opsi.
- [ ] **Phase 4: Session Engine & Auto-Save** — Implementasi endpoint mulai ujian, penyimpanan jawaban *idempotent*, dan kalkulasi skor otomatis.
- [ ] **Phase 5: Real-Time Proctoring & Socket.io** — Integrasi server Socket.io, pencatatan `ViolationLog`, *auto-lock*, serta endpoint intervensi pengawas.
- [ ] **Phase 6: Frontend Integration** — Pembangunan antarmuka React berdasarkan kontrak API & Socket.io yang telah teruji.