import z from "zod";

export const startSessionSchema = z.object({
    examId: z.string().uuid("Format examId tidak valid"),
    token: z.string().trim().length(6, "Token ujian harus 6 karakter").toUpperCase(),
})
export type StartSessionInput = z.infer<typeof startSessionSchema>;

export const saveAnswerSchema = z.object({
    questionId: z.string().uuid("Format questionId tidak valid"),
    selectedOption: z.enum(["A", "B", "C", "D", "E"]).nullable(),
    isDoubtful: z.boolean().default(false)
})

export type SaveAnswerInput = z.infer<typeof saveAnswerSchema>;