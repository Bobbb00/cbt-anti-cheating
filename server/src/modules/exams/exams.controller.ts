import { Response, Request, NextFunction } from "express";
import { AppError } from "../../middlewares/error.middleware";
import { createExamSchema, createQuestionSchema } from "../../validation/exam.validation";
import { ExamsService } from "./exams.service";
import { channel } from "diagnostics_channel";

export class ExamController {
    static async createExam (req: Request, res: Response, next: NextFunction) {
        try {
             if(!req.user) {
            throw new AppError("Unauthorized", 401);
        }
        const payload = createExamSchema.parse(req.body);
        const data = await ExamsService.createExam(req.user.userId, payload);
        res.status(201).json({
            status: true,
            message: "Exam created successfully",
            data
        });
        } catch (error) {
            next(error);
        }
    }

    static async getExams(req: Request, res: Response, next: NextFunction) {
        try {
            if(!req.user) {
            throw new AppError("Unauthorized", 401);
        }
        const data = await ExamsService.getExams(req.user.role);
        res.status(200).json({
            success: true,
            message: "Daftar ujian berhasil diambil",
            data
        })
        } catch(error) {
            next(error);
        }        
    }

    static async addQuestion (req: Request, res: Response, next: NextFunction) {
        try {
             const examId = String(req.params.examId);
        const payload = createQuestionSchema.parse(req.body);
        const data = await ExamsService.addQuestion(examId, payload);
        res.status(201).json({
            success: true,
            message: "Soal Berhasil ditambahkan",
            data
        })
        } catch(error) {
            next(error);
        }
    }

    static async getExamQuestion(req: Request, res: Response, next: NextFunction) {
        try {
            const examId = String(req.params.examId);
        const data = await ExamsService.getExamQuestions(examId);
        res.status(200).json({
            success: true,
            message: "Soal berhasil diambil",
            data
        })    
        } catch(error){
            next(error);
        }
        
    }
    
    static async refreshToken (req: Request, res: Response, next: NextFunction) {
        try {
            const examId = String(req.params.examId);
        const data = await ExamsService.refreshToken(examId);
        res.status(200).json({
            success: true,
            message: "Token ujian berhasil diperbarui",
            data
        })
        } catch(error) {
            next(error);
        }
        
    }
    
}