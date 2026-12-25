import { OptionKey, QuestionOptions, StartSessionResponseDTO, StudentQuestionDTO } from "@cbt/shared"
import { SaveAnswerInput, StartSessionInput } from "../../validation/session.validation";
import { prisma } from "../../config/database";
import { AppError } from "../../middlewares/error.middleware";
import { generateOptionOrder, shuffleArray } from "../../utils/randomizer";

const DISPLAY_KEYS: OptionKey[] = ["A", "B", "C", "D", "E"];

export class SessionService {
    static async startSession(studentId: string, data: StartSessionInput): Promise<StartSessionResponseDTO> {
        const exam = await prisma.exam.findUnique({
            where: {id: data.examId},
            include: {
                questions: true,
            }
        })
        if(!exam) {
            throw new AppError("Ujian tidak ditemukan",404);
        }

        const now = new Date()

        const effectiveEndTime = SessionService.getEffectiveEndTime(
            exam.startTime,
            exam.endTime,
            exam.durationMinutes
        );

        if(now < exam.startTime) {
            throw new AppError("Ujian belum dimulai", 403);
        }

        if(now > effectiveEndTime) {
            throw new AppError("Ujian sudah berakhir", 403);
        }

        if(exam.token !== data.token) {
            throw new AppError("Token ujian tidak valid", 403);
        }

        if (exam.classId) {
            const student = await prisma.user.findUnique({
                where: { id: studentId },
                select: { classId: true },
            });
            if (student?.classId !== exam.classId) {
                throw new AppError("Ujian ini bukan untuk kelas Anda", 403);
            }
        }

        let examSession = await prisma.examSession.findUnique({
            where: {examId_studentId: {examId: data.examId, studentId}},
            include: {
                studentAnswers: true
            }
        })
        if (examSession?.status === "FINISHED") {
            throw new AppError("Anda sudah menyelesaikan ujian ini", 403);
        }
        if(!examSession) {
            if(exam.questions.length === 0) {
                throw new AppError("Belum ada soal pada ujian ini", 400);
            }
            const rawQuestionIds = exam.questions.map((q) => q.id);
            const questionOrder = exam.isRandomized ? shuffleArray(rawQuestionIds) : rawQuestionIds;

            const optionOrder: Record<string, OptionKey[]> = {};
            for(const q of exam.questions) {
                optionOrder[q.id] = exam.isRandomized ? generateOptionOrder() : [...DISPLAY_KEYS];
            }

            examSession = await prisma.examSession.create({
                data: {
                    examId: exam.id,
                    studentId,
                    questionOrder,
                    optionOrder
                }, 
                include: {
                    studentAnswers: true,
                }
            })
        }

        const orderedIds = examSession.questionOrder as string[];
        const optionOrderMap = examSession.optionOrder as Record<string, OptionKey[]>;

        const questionMap = new Map(exam.questions.map((q) => [q.id, q]));
        const answerMap = new Map(examSession.studentAnswers.map((a) => [a.questionId, a]));

        const questions: StudentQuestionDTO[] = [];
        for(const qId of orderedIds) {
            const q = questionMap.get(qId);
            if(!q) continue;

            const originalOptions = q.options as QuestionOptions;
            const origKeys = optionOrderMap[qId] ?? DISPLAY_KEYS;

            const mappedOptions = {} as QuestionOptions;
            DISPLAY_KEYS.forEach((displayKey, idx) => {
                const origKey = origKeys[idx] ?? displayKey;
                mappedOptions[displayKey] = originalOptions[origKey];
            });
            
            const saved = answerMap.get(q.id);

            questions.push({
                id: q.id,
                questionText: q.questionText,
                ...(q.imageUrl ? { imageUrl: q.imageUrl } : {}),
                options: mappedOptions,
                savedAnswer: (saved?.selectedOption as OptionKey | null) ?? null,
                isDoubtful: saved?.isDoubtful ?? false,
            });
        }

        return {
            sessionId: examSession.id,
            status: examSession.status,
            violationCount: examSession.violationCount,
            maxViolations: exam.maxViolations,
            serverTime: new Date().toISOString(),
            endTime: effectiveEndTime.toISOString(),
            questions,
        };
    }

    private static getEffectiveEndTime(examStartTime: Date, examEndTime: Date, durationMinutes: number): Date {
        return new Date(Math.min(
            examEndTime.getTime(),
            examStartTime.getTime() + durationMinutes * 60_000
        ));
    }

    static async saveAnswer(sessionId: string, studentId: string, data: SaveAnswerInput) {
        const session = await prisma.examSession.findUnique({
            where: { id: sessionId },
            include: { exam: true },
        });

        if (!session) {
            throw new AppError("Sesi ujian tidak ditemukan", 404);
        }
        if (session.studentId !== studentId) {
            throw new AppError("Akses ditolak", 403);
        }
        if (session.status === "LOCKED") {
            throw new AppError("Sesi ujian sedang dikunci oleh pengawas", 403);
        }
        if (session.status === "FINISHED") {
            throw new AppError("Ujian sudah selesai", 403);
        }

        const effectiveEndTime = SessionService.getEffectiveEndTime(
            session.exam.startTime,
            session.exam.endTime,
            session.exam.durationMinutes
        );
        if (Date.now() > effectiveEndTime.getTime() + 5000) {
            throw new AppError("Waktu ujian telah habis", 403);
        }

        const question = await prisma.question.findFirst({
            where: { id: data.questionId, examId: session.examId },
        });
        if (!question) {
            throw new AppError("Soal tidak ditemukan dalam ujian ini", 404);
        }

        return await prisma.studentAnswer.upsert({
            where: {
                sessionId_questionId: { sessionId, questionId: data.questionId },
            },
            update: {
                selectedOption: data.selectedOption,
                isDoubtful: data.isDoubtful,
            },
            create: {
                sessionId,
                questionId: data.questionId,
                selectedOption: data.selectedOption,
                isDoubtful: data.isDoubtful,
            },
        });
    }

    static async submitSession(sessionId: string, studentId: string) {
        const session = await prisma.examSession.findUnique({
            where: { id: sessionId },
            include: {
                exam: { include: { questions: true } },
                studentAnswers: true,
            },
        });

        if (!session) {
            throw new AppError("Sesi ujian tidak ditemukan", 404);
        }
        if (session.studentId !== studentId) {
            throw new AppError("Akses ditolak", 403);
        }
        if (session.status === "FINISHED") {
            throw new AppError("Ujian sudah disubmit sebelumnya", 400);
        }
        if (session.status === "LOCKED") {
            throw new AppError("Sesi sedang dikunci oleh pengawas", 403);
        }

        const questionMap = new Map(session.exam.questions.map((q) => [q.id, q]));
        const optionOrderMap = session.optionOrder as Record<string, OptionKey[]>;

        let correctCount = 0;
        for (const ans of session.studentAnswers) {
            if (!ans.selectedOption) continue;

            const displayIdx = DISPLAY_KEYS.indexOf(ans.selectedOption as OptionKey);
            if (displayIdx === -1) continue;

            const origKey = optionOrderMap[ans.questionId]?.[displayIdx];
            const question = questionMap.get(ans.questionId);

            if (question && origKey === question.correctAnswer) {
                correctCount++;
            }
        }

        const totalQuestions = session.exam.questions.length;
        const score = totalQuestions > 0
            ? Number(((correctCount / totalQuestions) * 100).toFixed(2))
            : 0;

        await prisma.examSession.update({
            where: { id: sessionId },
            data: {
                status: "FINISHED",
                finishedAt: new Date(),
                score,
            },
        });

        return {
            sessionId,
            status: "FINISHED" as const,
            score,
            totalQuestions,
            correctCount,
        };
    }
}