import { ROLE } from "@cbt/shared";
import { prisma } from "../../config/database";
import { AppError } from "../../middlewares/error.middleware";
import { generateExamToken } from "../../utils/randomizer";
import { CreateExamInput, CreateQuestionInput } from "../../validation/exam.validation";
import { Role } from "@prisma/client";

export class ExamsService {
    static async createExam(teacherId: string, data: CreateExamInput) {
        const subject = await prisma.subject.findUnique({
            where: {id: data.subjectId, }
        });

        if(!subject) {
            throw new AppError("Subject not found", 404);
        }

        const token = generateExamToken();
        const newExam = await prisma.exam.create({
            data: {
                ...data,
                startTime: new Date(data.startTime),
                endTime: new Date(data.endTime),
                token: token,
                teacherId: teacherId,
            }
        })
        return newExam;
    }

    static async getExams(role: ROLE) {
        if(role === Role.SISWA) {
            return await prisma.exam.findMany({
                select: {
                    id: true,
                    title: true,
                    durationMinutes: true,
                    maxViolations: true,
                    isRandomized: true,
                    startTime: true,
                    endTime: true,
                    subject: {select: {id: true, name: true}},
                    teacher: {select: {id: true, fullName: true}},
                    _count: {select: {questions: true}}
                },
                orderBy: {startTime: "desc"}
            })
        }

        if(role === Role.GURU || role === Role.ADMIN) {
            return await prisma.exam.findMany({
                include: {
                    subject: true,
                    teacher: {select: {id: true, fullName: true}},
                    _count: {select: {
                        questions: true,
                    }}
                },
                orderBy: {startTime: "desc"},
            })
        }
    }

    static async addQuestion(examId: string, data: CreateQuestionInput) {
        const exam = await prisma.exam.findUnique({
            where: {id: examId},
        })
        if(!exam) {
            throw new AppError("Exam not found", 404);
        }

        const newQuestion = await prisma.question.create({
            data: {
                ...data,
                examId: examId
            }
        })
        return newQuestion;
    }

    static async getExamQuestions(examId: string) {
        const exam = await prisma.exam.findUnique({
            where: {id: examId},
        })
        if(!exam) {
            throw new AppError("Ujian tidak ditemukan", 404);
        }

        return await prisma.question.findMany({
            where: {examId: examId},
            orderBy: {createdAt: "asc"}
        })
        
    }

    static async refreshToken(examId: string) {
        const exam = await prisma.exam.findUnique({
            where: {id: examId},
        })

        if(!exam) {
            throw new AppError("Exam not found", 404);
        }
        const newToken = generateExamToken();
        await prisma.exam.update({
            where: {id: examId},
            data: {token: newToken}
        })

        return {token: newToken};
    }
}