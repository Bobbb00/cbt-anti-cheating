import type { OptionKey, ROLE } from "@cbt/shared";
import { prisma } from "../../config/database";
import { AppError } from "../../middlewares/error.middleware";
import { getIO } from "../../sockets/socket.server";

const DISPLAY_KEYS: OptionKey[] = ["A", "B", "C", "D", "E"];

export class ProctorService {
    static async getMonitoring(examId: string, userId: string, role: ROLE) {

        const exam = await prisma.exam.findUnique({
            where: { id: examId },
            select: {
                id: true,
                title: true,
                token: true,
                maxViolations: true,
                teacherId: true,
            },
        });

        if (!exam) {
            throw new AppError("Ujian tidak ditemukan", 404);
        }

         if(role === "GURU" && exam?.teacherId !== userId) {
            throw new AppError("Anda tidak memiliki akses ke ujian milik guru lain", 403);
        }


        const sessions = await prisma.examSession.findMany({
            where: { examId },
            include: {
                student: {
                    select: {
                        id: true,
                        username: true,
                        fullName: true,
                        class: { select: { name: true } },
                    },
                },
                violationLogs: {
                    orderBy: { createdAt: "desc" },
                    take: 5,
                },
            },
            orderBy: { startedAt: "desc" },
        });

        return { exam, sessions };
    }

    static async unlockSession(sessionId: string, userId: string, role: ROLE) {
        const session = await prisma.examSession.findUnique({
            where: { id: sessionId },
            include: {
                student: { select: { fullName: true }, },
                exam: { select: {teacherId: true }, },
            },
        });

        if (!session) {
            throw new AppError("Sesi ujian tidak ditemukan", 404);
        }

        if (role === "GURU" && session.exam.teacherId !== userId) {
            throw new AppError("Anda tidak memiliki akses ke ujian milik guru lain", 403);
        }

        if (session.status !== "LOCKED") {
            throw new AppError("Sesi tidak dalam status terkunci", 400);
        }

        await prisma.examSession.update({
            where: { id: sessionId },
            data: { status: "IN_PROGRESS", violationCount: 0 },
        });

        const io = getIO();
        io.to(`session_room:${sessionId}`).emit("session_unlocked", {
            message: "Sesi dibuka oleh pengawas, silakan lanjutkan ujian",
        });
        io.to(`proctor_room:${session.examId}`).emit("student_status_changed", {
            sessionId,
            studentName: session.student.fullName,
            status: "ONLINE",
            violationCount: 0,
        });

        return { sessionId, status: "IN_PROGRESS" as const };
    }

    static async resetLogin(sessionId: string, userId: string, role: ROLE) {
        const session = await prisma.examSession.findUnique({
            where: { id: sessionId },
            select: { id: true, studentId: true, exam: {select: {teacherId: true}}},
        });

        if (!session) {
            throw new AppError("Sesi ujian tidak ditemukan", 404);
        }

        if(role === "GURU" && session.exam.teacherId !== userId) {
            throw new AppError("Anda tidak memliki akses ke ujian milik guru lain", 403);
        }

        await prisma.user.update({
            where: { id: session.studentId },
            data: { activeTokenId: null },
        });

        return { sessionId, studentId: session.studentId };
    }

    static async forceSubmit(sessionId: string, userId: string, role: ROLE) {
        const session = await prisma.examSession.findUnique({
            where: { id: sessionId },
            include: {
                exam: { include: { questions: true } },
                studentAnswers: true,
                student: { select: { fullName: true } },
            },
        });

        if (!session) {
            throw new AppError("Sesi ujian tidak ditemukan", 404);
        }

        if(role === "GURU" && session.exam.teacherId !== userId) {
            throw new AppError("Anda tidak memiliki akses ke ujian milik guru lain", 403);
        }

        if (session.status === "FINISHED") {
            throw new AppError("Ujian sudah selesai", 400);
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

        const io = getIO();
        io.to(`session_room:${sessionId}`).emit("force_submitted", {
            message: "Ujian dihentikan paksa oleh pengawas",
        });
        io.to(`proctor_room:${session.examId}`).emit("student_status_changed", {
            sessionId,
            studentName: session.student.fullName,
            status: "FINISHED",
            violationCount: session.violationCount,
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
