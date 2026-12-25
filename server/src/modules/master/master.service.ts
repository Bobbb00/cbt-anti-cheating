import { prisma } from "../../config/database";
import { AppError } from "../../middlewares/error.middleware";
import {
    BulkCreateClassInput,
    BulkCreateSubjectInput,
    BulkCreateUserInput,
    CreateClassInput,
    CreateSubjectInput,
    CreateUserInput,
} from "../../validation/master.validation";
import bcrypt from "bcryptjs";

export class MasterService {
    static async createClass(data: CreateClassInput) {
        const validate = await prisma.classRoom.findUnique({
            where: {
                name: data.name
            }
        });
        if(validate) {
            throw new AppError("Nama kelas sudah terdaftar", 409);
        }
        return await prisma.classRoom.create({data});
    }

    static async getClasses() {
        return await prisma.classRoom.findMany({ orderBy: {name: "asc"}});
    }

    static async createSubject(data: CreateSubjectInput) {
        const validate = await prisma.subject.findUnique({where: {code: data.code}});
        if(validate) {
            throw new AppError("Kode mata pelajaran sudah terdaftar", 409);
        }
        return await prisma.subject.create({data});
    }

    static async getSubjects() {
        return await prisma.subject.findMany({orderBy: {name: "asc"}});
    }

    static async createUser(data: CreateUserInput) {
        const validate = await prisma.user.findUnique({ where: {username: data.username}});
        if(validate) {
            throw new AppError("Username sudah digunakan", 409);
        }

        if(data.classId) {
            const validateClass = await prisma.classRoom.findUnique({where: {id: data.classId}});
            if(!validateClass) {
                throw new AppError("Kelas tidak ditemukan", 404);
            }
        }

        const passwordHash = await bcrypt.hash(data.password, 10);
        const user = await prisma.user.create({
            data: {
                username: data.username,
                passwordHash,
                fullName: data.fullName,
                role: data.role,
                classId: data.classId,
            }, 
            select: {
                id: true,
                username: true,
                fullName: true,
                role: true,
                classId: true,
                createdAt: true
            }
        });
        return user;
    }

    static async getUser() {
        return await prisma.user.findMany({
            select: {
                id: true,
                username: true,
                fullName: true,
                role: true,
                classId: true,
                class: {
                    select: {
                        id: true,
                        name: true
                    }
                },
                createdAt: true,
            },
            orderBy: { createdAt: "desc"}
        })
    }

    static async bulkCreateClasses(data: BulkCreateClassInput) {
        const result = await prisma.classRoom.createMany({
            data: data.classes,
            skipDuplicates: true,
        });
        return { count: result.count };
    }

    static async bulkCreateSubjects(data: BulkCreateSubjectInput) {
        const result = await prisma.subject.createMany({
            data: data.subjects,
            skipDuplicates: true,
        });
        return { count: result.count };
    }

    static async bulkCreateUsers(data: BulkCreateUserInput) {
        const allClasses = await prisma.classRoom.findMany({
            select: { id: true, name: true },
        });
        const classByName = new Map(
            allClasses.map((c) => [c.name.trim().toLowerCase(), c.id])
        );

        const records = await Promise.all(
            data.users.map(async (u) => {
                const passwordHash = await bcrypt.hash(u.password, 10);
                const resolvedClassId =
                    u.role === "SISWA" && u.className
                        ? classByName.get(u.className.trim().toLowerCase())
                        : undefined;

                return {
                    username: u.username,
                    passwordHash,
                    fullName: u.fullName,
                    role: u.role,
                    classId: resolvedClassId ?? null,
                };
            })
        );

        const result = await prisma.user.createMany({
            data: records,
            skipDuplicates: true,
        });

        return { count: result.count };
    }
}