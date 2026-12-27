import type { Request, Response, NextFunction } from "express";
import { ProctorService } from "./proctor.service";
import { AppError } from "../../middlewares/error.middleware";
import { uuidSchema } from "../../validation/exam.validation";

export class ProctorController {
    static async getMonitoring(req: Request, res: Response, next: NextFunction) {
        try {
            if(!req.user) {
                throw new AppError("Unauthorized", 401);
            }
            const examId = uuidSchema.parse(req.params.examId);
            const data = await ProctorService.getMonitoring(examId, req.user?.userId, req.user?.role);
            res.status(200).json({
                success: true,
                message: "Data monitoring berhasil diambil",
                data,
            });
        } catch (error) {
            next(error);
        }
    }

    static async unlockSession(req: Request, res: Response, next: NextFunction) {
        try {
            if(!req.user) {
                throw new AppError("Unauthorized", 401);
            }
            const sessionId = uuidSchema.parse(req.params.sessionId);
            const data = await ProctorService.unlockSession(sessionId, req.user.userId, req.user.role);
            res.status(200).json({
                success: true,
                message: "Sesi ujian berhasil dibuka kembali",
                data,
            });
        } catch (error) {
            next(error);
        }
    }

    static async resetLogin(req: Request, res: Response, next: NextFunction) {
        try {
            if(!req.user) {
                throw new AppError("Unauthorized", 401);
            }
            const sessionId = uuidSchema.parse(req.params.sessionId);
            const data = await ProctorService.resetLogin(sessionId, req.user.userId, req.user.role);
            res.status(200).json({
                success: true,
                message: "Login siswa berhasil direset",
                data,
            });
        } catch (error) {
            next(error);
        }
    }

    static async forceSubmit(req: Request, res: Response, next: NextFunction) {
        try {
            if(!req.user) {
                throw new AppError("Unauthorized", 401);
            }
            const sessionId = uuidSchema.parse(req.params.sessionId);
            const data = await ProctorService.forceSubmit(sessionId, req.user.userId, req.user.role);
            res.status(200).json({
                success: true,
                message: "Ujian siswa berhasil dihentikan paksa",
                data,
            });
        } catch (error) {
            next(error);
        }
    }
}
