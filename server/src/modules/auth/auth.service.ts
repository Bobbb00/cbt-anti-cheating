import { LoginRequest, LoginResponse } from "@cbt/shared";
import { prisma } from "../../config/database";
import { AppError } from "../../middlewares/error.middleware";
import bcrypt from "bcryptjs";
import { signToken } from "../../utils/jwt.util";

// TODO: Auth service (validasi password, update activeTokenId untuk SISWA, generate JWT)
export class AuthService {
    static async login(payload: LoginRequest): Promise<LoginResponse> {
        const user = await prisma.user.findUnique({where: {username: payload.username}})
        if(!user || !await bcrypt.compare(payload.password, user.passwordHash)) {
            throw new AppError("Username atau Password salah", 401);
        }
        let activeTokenId: string | undefined;
        if(user.role === "SISWA") {
            activeTokenId = crypto.randomUUID();

            await prisma.user.update({
                where: {id: user.id},
                data: {activeTokenId}
            })
        }
        const token = signToken({userId: user.id, username: user.username, role: user.role, ...(activeTokenId ? {activeTokenId}: {})})
        return {
            token,
            user: {
                id: user.id,
                username: user.username,
                fullName: user.fullName,
                role: user.role
            }
        }
    }
}