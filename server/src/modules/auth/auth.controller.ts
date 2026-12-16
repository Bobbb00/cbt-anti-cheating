import { Request, Response, NextFunction } from "express";
import { loginSchema } from "../../validation/auth.validation";
import { ApiResponse, LoginResponse } from "@cbt/shared";
import { AuthService } from "./auth.service";
export class AuthController {
    static async login(req: Request, res: Response, next: NextFunction) {
        try {
            const userLogin = loginSchema.parse(req.body);
            const user = await AuthService.login(userLogin);
            res.status(200).json({
                success: true,
                message: "Login Berhasil",
                data: user
            } satisfies ApiResponse<LoginResponse>);
        } catch (error) {
            next(error);
        }
    }
}