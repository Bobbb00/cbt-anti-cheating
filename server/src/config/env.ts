import dotenv from "dotenv";
import z from "zod";

dotenv.config();

const envSchema = z.object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    PORT: z.coerce.number().default(5000),
    DATABASE_URL: z.string().min(1, "DATABASE_URL wajib diisi"),
    JWT_SECRET: z.string().min(16, "JWT_SECRET minimal 16 karakter"),
    JWT_EXPIRES_IN: z.string().default("8h"),
    CLIENT_URL: z.string().url().default("http://localhost:5173"),
})

const parsed = envSchema.safeParse(process.env);

if(!parsed.success) {
    console.error("Invalid environment variables:", parsed.error.issues);
    throw new Error("Environment validation failed");
}

export const env = {
    nodeEnv: parsed.data.NODE_ENV,
    port: parsed.data.PORT,
    databaseUrl: parsed.data.DATABASE_URL,
    jwtSecret: parsed.data.JWT_SECRET,
    jwtExpiresIn: parsed.data.JWT_EXPIRES_IN,
    clientUrl: parsed.data.CLIENT_URL
} as const;