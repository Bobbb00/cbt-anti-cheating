import { prisma } from "../../config/database";
import { AppError } from "../../middlewares/error.middleware";
import { CreateClassInput, CreateSubjectInput, CreateUserInput } from "../../validation/master.validation";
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
}