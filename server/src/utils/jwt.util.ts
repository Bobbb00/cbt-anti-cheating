// TODO: Helper generate & verify JWT token
import { env } from "../config/env";
import jwt from "jsonwebtoken";
import type { JwtPayload } from "@cbt/shared";

export function signToken(payload: JwtPayload): string {
    return jwt.sign(payload, env.jwtSecret, { expiresIn: env.jwtExpiresIn as jwt.SignOptions["expiresIn"]})
}

export function verifyToken(token: string): JwtPayload {
    return jwt.verify(token, env.jwtSecret) as JwtPayload;
}


