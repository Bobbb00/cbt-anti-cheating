import { Request, Response, NextFunction } from "express";
import { JwtPayload } from "@cbt/shared";
import { AppError } from "./error.middleware";
import jwt from "jsonwebtoken";
import { verifyToken } from "../utils/jwt.util";
import { prisma } from "../config/database";
import { rateLimit } from "express-rate-limit";

// TODO: Verifikasi JWT & Single Active Session check (validasi activeTokenId untuk SISWA)
declare global {
    namespace Express {
        interface Request {
            user?: JwtPayload
        }
    }
}

export const authenticate = async (req: Request, _res: Response, next: NextFunction) => {
 try {
    const authHeader = req.headers.authorization;
    const [scheme, token] = authHeader?.split(" ")??[];
    if(scheme !== "Bearer" || !token) {
        throw new AppError("Akses ditolak, token tidak valid atau tidak ditemukan", 401);
    }
    const decoded = verifyToken(token);
    const user = await prisma.user.findUnique({
        where: {id: decoded.userId},
        select: {id: true, role: true, activeTokenId: true},
    })

    if(!user) {
        throw new AppError("User tidak ditemukan", 401);
    }

    if(user.role === "SISWA" && (!user.activeTokenId || user.activeTokenId !== decoded.activeTokenId)) {
        throw new AppError("Sesi Anda telah digantikan oleh login diperangkat lain", 401, "SESSION_REPLACED");
    }

    req.user = decoded;
    next();
 } catch(error) {
    if (error instanceof jwt.TokenExpiredError) {
        return next(new AppError("Akses ditolak, Token kadaluwarsa", 401));
    } else if(error instanceof jwt.JsonWebTokenError) {
        return next(new AppError("Akses ditolak, Token tidak valid", 401));
    } else {
        next(error)
    }
 }
}

export const apiLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: {
        success: false,
        message: "Terlalu banyak percobaan login, coba lagi nanti"
    }
})