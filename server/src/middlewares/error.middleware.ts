// TODO: Global error handler terstandarisasi sesuai format response envelope
import type { Request, Response, NextFunction } from  "express";
import {ZodError} from "zod";

export class AppError extends Error {
    constructor(message: string, public statusCode: number, public code?: string) {
        super(message)
        this.name = "AppError"
    }
}

export const errorHandler = (
    err: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction
) => {
    if(err instanceof AppError) {
        return res.status(err.statusCode).json({
            success: false,
            message: err.message,
            code: err.code
        })
    }
    if(err instanceof ZodError) {
        return res.status(400).json({
            success: false,
            message: err.issues[0]?.message ?? "Validasi Gagal",
            code: "INVALID_INPUT"
        })
    } else {
        console.error("Unhandled Error:", err)
        return res.status(500).json({
            success: false,
            message: "Terjadi Kesalahan Tak Terduga",
            code: "INTERNAL_ERROR"
        })
    }
}