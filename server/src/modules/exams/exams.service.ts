import { ROLE } from "@cbt/shared";
import { prisma } from "../../config/database";
import { AppError } from "../../middlewares/error.middleware";
import { generateExamToken } from "../../utils/randomizer";
import { CreateExamInput, CreateQuestionInput } from "../../validation/exam.validation";
import { Role } from "@prisma/client";

export class ExamsService {
    static async getSubjects() {
        return await prisma.subject.findMany({
            select: { id: true, code: true, name: true },
            orderBy: { name: "asc" },
        });
    }

    static async getClasses() {
        return await prisma.classRoom.findMany({
            select: { id: true, name: true, gradeLevel: true },
            orderBy: { name: "asc" },
        });
    }

    static async createExam(teacherId: string, data: CreateExamInput) {
        const subject = await prisma.subject.findUnique({
            where: {id: data.subjectId, }
        });

        if(!subject) {
            throw new AppError("Subject not found", 404);
        }

        if (data.classId) {
            const targetClass = await prisma.classRoom.findUnique({
                where: { id: data.classId },
            });
            if (!targetClass) {
                throw new AppError("Kelas tidak ditemukan", 404);
            }
        }

        const token = generateExamToken();
        const newExam = await prisma.exam.create({
            data: {
                ...data,
                classId: data.classId ?? null,
                startTime: new Date(data.startTime),
                endTime: new Date(data.endTime),
                token: token,
                teacherId: teacherId,
            }
        })
        return newExam;
    }

    static async getExams(role: ROLE, userId?: string) {
        if(role === Role.SISWA) {
            const student = userId
                ? await prisma.user.findUnique({
                      where: { id: userId },
                      select: { classId: true },
                  })
                : null;

            const exams = await prisma.exam.findMany({
                where: {
                    OR: [
                        { classId: null },
                        ...(student?.classId ? [{ classId: student.classId }] : []),
                    ],
                },
                select: {
                    id: true,
                    title: true,
                    durationMinutes: true,
                    maxViolations: true,
                    isRandomized: true,
                    startTime: true,
                    endTime: true,
                    subject: {select: {id: true, name: true}},
                    class: {select: {id: true, name: true}},
                    teacher: {select: {id: true, fullName: true}},
                    _count: {select: {questions: true}},
                    ...(userId
                        ? {
                              examSessions: {
                                  where: { studentId: userId },
                                  select: { status: true, score: true },
                              },
                          }
                        : {}),
                },
                orderBy: {startTime: "desc"}
            });

            return exams.map((ex) => {
                const { examSessions, ...rest } = ex as typeof ex & {
                    examSessions?: Array<{ status: string; score: number | null }>;
                };
                return {
                    ...rest,
                    mySession: examSessions?.[0] ?? null,
                };
            });
        }

        if(role === Role.GURU || role === Role.ADMIN) {
            return await prisma.exam.findMany({
                include: {
                    subject: true,
                    class: { select: { id: true, name: true } },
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

    static async addQuestionsBulk(examId: string, questions: CreateQuestionInput[]) {
        const exam = await prisma.exam.findUnique({
            where: { id: examId },
        });
        if (!exam) {
            throw new AppError("Ujian tidak ditemukan", 404);
        }

        const result = await prisma.question.createMany({
            data: questions.map((q) => ({
                ...q,
                examId,
            })),
        });

        return { count: result.count };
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

    static async deleteExam(examId: string) {
        const exam = await prisma.exam.findUnique({ where: { id: examId } });
        if (!exam) {
            throw new AppError("Ujian tidak ditemukan", 404);
        }
        await prisma.exam.delete({ where: { id: examId } });
        return { id: examId };
    }

    static async deleteQuestion(examId: string, questionId: string) {
        const question = await prisma.question.findFirst({
            where: { id: questionId, examId },
        });
        if (!question) {
            throw new AppError("Soal tidak ditemukan", 404);
        }
        await prisma.question.delete({ where: { id: questionId } });
        return { id: questionId };
    }
}