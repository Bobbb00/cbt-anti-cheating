// TODO: Definisikan Payload & Response DTO untuk Autentikasi (Role, LoginRequest, LoginResponse, JwtPayload, dll.)
export type ROLE = "ADMIN" | "GURU" | "SISWA";

export interface ApiResponse<T = undefined> {
    success: boolean,
    message: string,
    data?: T
}

export interface LoginRequest {
    username: string,
    password: string
}

export interface UserSummary {
    id: string,
    username: string,
    fullName: string,
    role: ROLE
}

export interface LoginResponse {
    token: string,
    user: UserSummary
}

export interface JwtPayload {
    userId: string,
    username: string,
    role: ROLE,
    activeTokenId?: string
}