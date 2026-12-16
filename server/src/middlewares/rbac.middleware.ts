import { ROLE } from "@cbt/shared";
import { Request, Response, NextFunction } from "express";
import { AppError } from "./error.middleware";

// TODO: Pembatasan akses berdasarkan Role (ADMIN / GURU / SISWA)
export const requireRole = (...allowedRoles: ROLE[]) => (
    req: Request, _res: Response, next: NextFunction
) => {
    if(!req.user) {
        return next(new AppError("Unauthorized", 401))
    }
    if(!allowedRoles.includes(req.user.role)) {
        return next(new AppError("Akses ditolak", 403));
    }
    next();
}