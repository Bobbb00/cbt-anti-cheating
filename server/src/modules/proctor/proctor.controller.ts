import type { Request, Response, NextFunction } from "express";
import { ProctorService } from "./proctor.service";

export class ProctorController {
    static async getMonitoring(req: Request, res: Response, next: NextFunction) {
        try {
            const examId = String(req.params.examId);
            const data = await ProctorService.getMonitoring(examId);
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
            const sessionId = String(req.params.sessionId);
            const data = await ProctorService.unlockSession(sessionId);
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
            const sessionId = String(req.params.sessionId);
            const data = await ProctorService.resetLogin(sessionId);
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
            const sessionId = String(req.params.sessionId);
            const data = await ProctorService.forceSubmit(sessionId);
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
