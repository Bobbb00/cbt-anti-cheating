// TODO: Definisikan interface ClientToServerEvents & ServerToClientEvents untuk Socket.io
import type { ViolationType } from "./exam.types";

export type StatusServer = "ONLINE" | "OFFLINE" | "LOCKED" | "FINISHED"

export interface ClientToServerEvents {
    join_proctor_room: (payload: {examId: string}) => void;
    join_student_session: (payload: {sessionId: string, examId: string}) => void;
    report_violation: (payload: {sessionId: string, type: ViolationType, description: string}) => void
}

export interface ServerToClientEvents {
    student_status_changed: (payload: { sessionId: string, studentName: string, status: StatusServer, violationCount: number}) => void;
    violation_alert: (payload: {sessionId: string, studentName: string, type: ViolationType, description: string, violationCount: number, isLocked: boolean, timestamp: string}) => void;
    session_locked: (payload: {reason: string, violationCount: number} ) => void;
    session_unlocked: (payload: {message: string}) => void;
    force_submitted: (payload: {message: string}) => void;
}