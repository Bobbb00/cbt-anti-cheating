import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
    const class1 = await prisma.classRoom.upsert({
        where: {name: "XII RPL 1"},
        update: {},
        create: {
            name: "XII RPL 1",
            gradeLevel: "XII"
        }
    })

    const subject1 = await prisma.subject.upsert({
        where: {code: "PWEB"},
        update: {},
        create: {
            code: "PWEB",
            name: "Pemrograman Web",
        }
    })

    const passwordHash = await bcrypt.hash("password123", 10);

    await prisma.user.upsert({
        where: {username: "admin1"},
        update: {},
        create: {
            username: "admin1",
            passwordHash,
            fullName: "Administrator CBT",
            role: "ADMIN"
            
        }
    })

    const guru = await prisma.user.upsert({
        where: {username: "guru1"},
        update: {},
        create: {
            username: "guru1",
            passwordHash,
            fullName: "GURU CBT",
            role: "GURU"
        }
    })

    await prisma.user.upsert({
        where: {username: "20241071054"},
        update: {},
        create: {
            username: "20241071054",
            passwordHash,
            fullName: "SISWA CBT",
            classId: class1.id,
            role: "SISWA"
        }
    })

    const existingExam = await prisma.exam.findFirst({
        where: { title: "UAS Pemrograman Web XII RPL (Demo)" },
    });

    if (!existingExam) {
        const now = new Date();
        const exam = await prisma.exam.create({
            data: {
                title: "UAS Pemrograman Web XII RPL (Demo)",
                subjectId: subject1.id,
                teacherId: guru.id,
                durationMinutes: 90,
                token: "PWEB01",
                maxViolations: 3,
                isRandomized: true,
                startTime: new Date(now.getTime() - 10 * 60_000),
                endTime: new Date(now.getTime() + 24 * 60 * 60_000),
            },
        });

        await prisma.question.createMany({
            data: [
                {
                    examId: exam.id,
                    questionText: "Protokol standar untuk komunikasi full-duplex real-time di web adalah...",
                    options: { A: "HTTP/1.1", B: "WebSocket", C: "FTP", D: "SMTP", E: "ICMP" },
                    correctAnswer: "B",
                },
                {
                    examId: exam.id,
                    questionText: "Status HTTP yang menandakan pengguna belum terautentikasi (Unauthorized) adalah...",
                    options: { A: "200", B: "201", C: "401", D: "404", E: "500" },
                    correctAnswer: "C",
                },
                {
                    examId: exam.id,
                    questionText: "Status HTTP yang digunakan saat role pengguna tidak memiliki hak akses (Forbidden) adalah...",
                    options: { A: "400", B: "401", C: "403", D: "409", E: "502" },
                    correctAnswer: "C",
                },
                {
                    examId: exam.id,
                    questionText: "Algoritma yang digunakan untuk mengacak array secara adil tanpa bias adalah...",
                    options: { A: "Binary Search", B: "Fisher-Yates", C: "Dijkstra", D: "QuickSort", E: "BFS" },
                    correctAnswer: "B",
                },
                {
                    examId: exam.id,
                    questionText: "Fungsi utama JWT (JSON Web Token) dalam arsitektur REST API adalah...",
                    options: {
                        A: "Mengompres ukuran gambar",
                        B: "Menyimpan file CSS",
                        C: "Autentikasi stateless antar client dan server",
                        D: "Menggantikan fungsi database SQL",
                        E: "Mempercepat rendering HTML",
                    },
                    correctAnswer: "C",
                },
                {
                    examId: exam.id,
                    questionText: "Operasi database yang aman dijalankan berulang kali dengan hasil sama (idempotent) disebut...",
                    options: { A: "Upsert", B: "Truncate", C: "Drop", D: "Cascade", E: "Rollback" },
                    correctAnswer: "A",
                },
                {
                    examId: exam.id,
                    questionText: "Di React, hook yang digunakan untuk menjalankan efek samping (seperti fetch API atau listener) adalah...",
                    options: { A: "useState", B: "useMemo", C: "useEffect", D: "useRef", E: "useContext" },
                    correctAnswer: "C",
                },
                {
                    examId: exam.id,
                    questionText: "Library hashing password yang menggunakan salt adaptif untuk keamanan di Node.js adalah...",
                    options: { A: "MD5", B: "SHA-1", C: "Base64", D: "bcrypt", E: "ROT13" },
                    correctAnswer: "D",
                },
                {
                    examId: exam.id,
                    questionText: "Event DOM yang aktif ketika siswa berpindah ke tab browser lain adalah...",
                    options: { A: "onclick", B: "visibilitychange", C: "onsubmit", D: "onload", E: "onscroll" },
                    correctAnswer: "B",
                },
                {
                    examId: exam.id,
                    questionText: "Tipe data PostgreSQL yang efisien untuk menyimpan objek JSON terindeks seperti opsi soal adalah...",
                    options: { A: "VARCHAR", B: "TEXT", C: "BOOLEAN", D: "JSONB", E: "INTEGER" },
                    correctAnswer: "D",
                },
            ],
        });
    }
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });