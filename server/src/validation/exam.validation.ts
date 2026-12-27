import z from "zod";

export const uuidSchema = z.string().uuid("Format ID tidak valid");

export const createExamSchema = z.object ({
    title: z.string().trim().min(1),
    subjectId: z.string().uuid(),
    classId: z.string().uuid().optional().nullable(),
    durationMinutes: z.number().int().positive(),
    maxViolations: z.number().int().min(1).default(3),
    isRandomized: z.boolean().default(true),
    startTime: z.string().datetime(),
    endTime: z.string().datetime(),
}).refine((d) => new Date(d.endTime) > new Date(d.startTime), {message: "endTime harus setelah startTime", path: ["endTime"]
})

export type CreateExamInput = z.infer<typeof createExamSchema>;

export const createQuestionSchema = z.object({
    questionText: z.string().trim().min(1),
    imageUrl: z.string().url().refine((u) => u.startsWith("https://") || (u.startsWith("http://")), "URL harus http/https").optional(),
    options: z.object ({
        A: z.string().min(1),
        B: z.string().min(1),
        C: z.string().min(1),
        D: z.string().min(1),
        E: z.string().min(1),
    }),
    correctAnswer: z.enum([
        "A","B","C","D","E"
    ]),
})

export type CreateQuestionInput = z.infer<typeof createQuestionSchema>;

export const bulkCreateQuestionsSchema = z.object({
    questions: z.array(createQuestionSchema).min(1, "Minimal 1 soal untuk diimport"),
});

export type BulkCreateQuestionsInput = z.infer<typeof bulkCreateQuestionsSchema>;