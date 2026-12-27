import { Response, Request, NextFunction } from "express";
import { AppError } from "../../middlewares/error.middleware";
import { bulkCreateQuestionsSchema, createExamSchema, createQuestionSchema, uuidSchema } from "../../validation/exam.validation";
import { ExamsService } from "./exams.service";
import { channel } from "diagnostics_channel";

export class ExamController {
    static async getSubjects(_req: Request, res: Response, next: NextFunction) {
        try {
            const data = await ExamsService.getSubjects();
            res.status(200).json({
                success: true,
                message: "Daftar mata pelajaran berhasil diambil",
                data,
            });
        } catch (error) {
            next(error);
        }
    }

    static async getClasses(_req: Request, res: Response, next: NextFunction) {
        try {
            const data = await ExamsService.getClasses();
            res.status(200).json({
                success: true,
                message: "Daftar kelas berhasil diambil",
                data,
            });
        } catch (error) {
            next(error);
        }
    }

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
        const data = await ExamsService.getExams(req.user.role, req.user.userId);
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
            if(!req.user) {
                throw new AppError("Unauthorized", 401);
            }
            const examId = uuidSchema.parse(req.params.examId);
            const payload = createQuestionSchema.parse(req.body);
            const data = await ExamsService.addQuestion(examId, req.user.userId, req.user.role, payload);
            res.status(201).json({
                success: true,
                message: "Soal Berhasil ditambahkan",
                data
            })
        } catch(error) {
            next(error);
        }
    }

    static async addQuestionsBulk(req: Request, res: Response, next: NextFunction) {
        try {
            if(!req.user) {
                throw new AppError("Unauthorized", 401);
            }
            const examId = uuidSchema.parse(req.params.examId);
            const payload = bulkCreateQuestionsSchema.parse(req.body);
            const data = await ExamsService.addQuestionsBulk(examId, req.user.userId, req.user.role, payload.questions);
            res.status(201).json({
                success: true,
                message: `${data.count} soal berhasil diimport`,
                data,
            });
        } catch (error) {
            next(error);
        }
    }

    static async getExamQuestion(req: Request, res: Response, next: NextFunction) {
        try {
            if(!req.user) {
                throw new AppError("Unauthorized", 401);
            }
            const examId = uuidSchema.parse(req.params.examId);
        const data = await ExamsService.getExamQuestions(examId, req.user.userId, req.user.role);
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
            if(!req.user) {
                throw new AppError("Unauthorized", 401);
            }
            const examId = uuidSchema.parse(req.params.examId);
            const data = await ExamsService.refreshToken(examId, req.user.userId, req.user.role);
            res.status(200).json({
                success: true,
                message: "Token ujian berhasil diperbarui",
                data
            })
        } catch(error) {
            next(error);
        }
        
    }

    static async deleteExam(req: Request, res: Response, next: NextFunction) {
        try {
            if(!req.user) {
                throw new AppError("Unauthorized", 401);
            }
            const examId = uuidSchema.parse(req.params.examId);
            const data = await ExamsService.deleteExam(examId, req.user.userId, req.user.role);
            res.status(200).json({
                success: true,
                message: "Ujian berhasil dihapus",
                data,
            });
        } catch (error) {
            next(error);
        }
    }

    static async deleteQuestion(req: Request, res: Response, next: NextFunction) {
        try {
            if(!req.user) {
                throw new AppError("Unauthorized", 401);
            }
            const examId = uuidSchema.parse(req.params.examId);
            const questionId = uuidSchema.parse(req.params.questionId);
            const data = await ExamsService.deleteQuestion(examId, questionId, req.user.userId, req.user.role);
            res.status(200).json({
                success: true,
                message: "Soal berhasil dihapus",
                data,
            });
        } catch (error) {
            next(error);
        }
    }
    
}