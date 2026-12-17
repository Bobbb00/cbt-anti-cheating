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

    await prisma.user.upsert({
        where: {username: "199912001"},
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
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });