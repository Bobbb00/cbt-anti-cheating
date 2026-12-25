import type { Server as HttpServer } from "node:http";
import { Server, type Socket } from "socket.io";
import type {
    ClientToServerEvents,
    JwtPayload,
    ServerToClientEvents,
} from "@cbt/shared";
import { env } from "../config/env";
import { prisma } from "../config/database";
import { verifyToken } from "../utils/jwt.util";
import { registerExamHandlers } from "./exam.handler";

export interface SocketData {
    user: JwtPayload;
    sessionId?: string;
    examId?: string;
}

export type TypedIO = Server<
    ClientToServerEvents,
    ServerToClientEvents,
    Record<string, never>,
    SocketData
>;

export type TypedSocket = Socket<
    ClientToServerEvents,
    ServerToClientEvents,
    Record<string, never>,
    SocketData
>;

let io: TypedIO | null = null;

export function initSocketServer(httpServer: HttpServer): TypedIO {
    const server = new Server<
        ClientToServerEvents,
        ServerToClientEvents,
        Record<string, never>,
        SocketData
    >(httpServer, {
        cors: { origin: env.clientUrl, credentials: true },
    });

    server.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth.token as string | undefined;
            if (!token) {
                return next(new Error("Unauthorized: Token tidak ditemukan"));
            }

            const decoded = verifyToken(token);
            const user = await prisma.user.findUnique({
                where: { id: decoded.userId },
                select: { id: true, role: true, activeTokenId: true },
            });

            if (!user) {
                return next(new Error("Unauthorized: User tidak ditemukan"));
            }

            if (
                user.role === "SISWA" &&
                (!user.activeTokenId || user.activeTokenId !== decoded.activeTokenId)
            ) {
                return next(new Error("SESSION_REPLACED"));
            }

            socket.data.user = decoded;
            next();
        } catch {
            next(new Error("Unauthorized: Token tidak valid"));
        }
    });

    server.on("connection", (socket) => {
        registerExamHandlers(server, socket);
    });

    io = server;
    return server;
}

export function getIO(): TypedIO {
    if (!io) {
        throw new Error("Socket.io belum diinisialisasi");
    }
    return io;
}
