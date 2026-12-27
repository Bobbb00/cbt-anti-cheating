import { prisma } from "../config/database";
import type { TypedIO, TypedSocket } from "./socket.server";

export function registerExamHandlers(io: TypedIO, socket: TypedSocket) {
    socket.on("join_proctor_room", async ({ examId }) => {
        try {
            if (socket.data.user.role === "SISWA") return;

            if (socket.data.user.role === "GURU") {
                const exam = await prisma.exam.findUnique({
                    where: {id: examId},
                    select: {teacherId: true},
                });
                if (!exam || exam.teacherId !== socket.data.user.userId) {
                    return;
                }
            }
            
            await socket.join(`proctor_room:${examId}`);

        } catch (error) {
            console.error("Error join_proctor_room:", error);
        }
    });

    socket.on("join_student_session", async ({ sessionId, examId }) => {
        try {
            const session = await prisma.examSession.findUnique({
                where: { id: sessionId },
                include: { student: { select: { fullName: true } } },
            });

            if (!session || session.studentId !== socket.data.user.userId) {
                return;
            }

            socket.data.sessionId = sessionId;
            socket.data.examId = examId;
            await socket.join(`session_room:${sessionId}`);

            const status =
                session.status === "LOCKED"
                    ? "LOCKED"
                    : session.status === "FINISHED"
                      ? "FINISHED"
                      : "ONLINE";

            io.to(`proctor_room:${examId}`).emit("student_status_changed", {
                sessionId,
                studentName: session.student.fullName,
                status,
                violationCount: session.violationCount,
            });
        } catch (error) {
            console.error("Error join_student_session:", error);
        }
    });

    socket.on("report_violation", async ({ sessionId, type, description }) => {
        try {
            const session = await prisma.examSession.findUnique({
                where: { id: sessionId },
                include: {
                    exam: true,
                    student: { select: { fullName: true } },
                },
            });

            if (
                !session ||
                session.studentId !== socket.data.user.userId ||
                session.status !== "IN_PROGRESS"
            ) {
                return;
            }

            const { newCount, isLocked } = await prisma.$transaction(async(tx) => {
                await tx.violationLog.create({
                    data: {sessionId, type, description},
                });

                const updated = await tx.examSession.update({
                    where: {id: sessionId },
                    data: {violationCount: {increment: 1}},
                    select: {violationCount: true},
                })

                const shouldLock = updated.violationCount >= session.exam.maxViolations;

                if(shouldLock) {
                    await tx.examSession.update({
                        where: { id: sessionId },
                        data: { status: "LOCKED" }
                    })
                }

                return {
                    newCount: updated.violationCount,
                    isLocked: shouldLock
                }
            })

            io.to(`proctor_room:${session.examId}`).emit("violation_alert", {
                sessionId,
                studentName: session.student.fullName,
                type,
                description,
                violationCount: newCount,
                isLocked,
                timestamp: new Date().toISOString(),
            });

            if (isLocked) {
                io.to(`session_room:${sessionId}`).emit("session_locked", {
                    reason: "Melebihi batas maksimal pelanggaran",
                    violationCount: newCount,
                });

                io.to(`proctor_room:${session.examId}`).emit("student_status_changed", {
                    sessionId,
                    studentName: session.student.fullName,
                    status: "LOCKED",
                    violationCount: newCount,
                });
            }
        } catch (error) {
            console.error("Error report_violation:", error);
        }
    });

    socket.on("disconnect", async () => {
        try {
            const { sessionId, examId } = socket.data;
            if (!sessionId || !examId) return;

            const session = await prisma.examSession.findUnique({
                where: { id: sessionId },
                include: { student: { select: { fullName: true } } },
            });

            if (session && session.status === "IN_PROGRESS") {
                io.to(`proctor_room:${examId}`).emit("student_status_changed", {
                    sessionId,
                    studentName: session.student.fullName,
                    status: "OFFLINE",
                    violationCount: session.violationCount,
                });
            }
        } catch (error) {
            console.error("Error disconnect handler:", error);
        }
    });
}
