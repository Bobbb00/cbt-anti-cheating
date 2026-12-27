import { Request, Response, NextFunction } from "express";
import { AppError } from "../../middlewares/error.middleware";
import { saveAnswerSchema, startSessionSchema } from "../../validation/session.validation";
import { SessionService } from "./sessions.service";
import { uuidSchema } from "../../validation/exam.validation";

export class SessionController {
    static async startSession (req: Request, res: Response, next: NextFunction) {
        try {
            if(!req.user) {
                throw new AppError("Unauthorized", 401);
            }
            const payload = startSessionSchema.parse(req.body);
            const data = await SessionService.startSession(req.user.userId, payload);
            res.status(200).json({
                success: true,
                message: "Sesi ujian dimulai",
                data
            })
        } catch(error) {
            next(error);
        }
    }

    static async saveAnswer(req: Request, res: Response, next: NextFunction) {
        try {
            if(!req.user) {
                throw new AppError("Unauthorized", 401);
            }
            const sessionId = uuidSchema.parse(req.params.sessionId);
            const payload = saveAnswerSchema.parse(req.body);
            const data = await SessionService.saveAnswer(sessionId, req.user.userId, payload);
            res.status(200).json({
                success: true,
                message: "Jawaban berhasil tersimpan",
                data
            })
            
        } catch(error) {
            next(error);
        }
    }

    static async submitSession(req: Request, res: Response, next: NextFunction) {
        try {
            if(!req.user) {
                throw new AppError("Unauthorized", 401);
            }
            const sessionId = uuidSchema.parse(req.params.sessionId);
            const data = await SessionService.submitSession(sessionId, req.user.userId);
            res.status(200).json({
                success: true,
                message: "Sesi ujian berhasil disubmit",
                data
            })
        } catch(error) {
            next(error);
        }
    }
}