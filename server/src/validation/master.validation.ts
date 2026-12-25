import z from "zod";

export const createClassSchema = z.object({
    name: z.string().trim().min(1, "Name kelas wajib diisi"),
    gradeLevel: z.string().trim().min(1, "Tingkat kelas wajib diisi")
})

export type CreateClassInput = z.infer<typeof createClassSchema>;

export const createSubjectSchema = z.object({
    code: z.string().trim().min(1, "Kode mapel wajib diisi").toUpperCase(),
    name: z.string().trim().min(1, "Nama mapel wajib diisi"),
})

export type CreateSubjectInput = z.infer<typeof createSubjectSchema>;

export const createUserSchema = z.object({
    username: z.string().trim().min(3, "Username minimal 3 karakter"),
    password: z.string().min(6, "Password minimal 6 karakter"),
    fullName: z.string().trim().min(1, "Nama lengkap wajib diisi"),
    role: z.enum(["ADMIN", "GURU", "SISWA"]),
    classId: z.string().uuid("Format classId tidak valid").optional(),
})

export type CreateUserInput = z.infer<typeof createUserSchema>;

export const bulkCreateClassSchema = z.object({
    classes: z.array(createClassSchema).min(1, "Minimal 1 kelas untuk diimport"),
});

export const bulkCreateSubjectSchema = z.object({
    subjects: z.array(createSubjectSchema).min(1, "Minimal 1 mapel untuk diimport"),
});

export const bulkCreateUserSchema = z.object({
    users: z
        .array(
            z.object({
                username: z.string().trim().min(3, "Username minimal 3 karakter"),
                password: z.string().min(6, "Password minimal 6 karakter"),
                fullName: z.string().trim().min(1, "Nama lengkap wajib diisi"),
                role: z.enum(["ADMIN", "GURU", "SISWA"]),
                className: z.string().trim().optional(),
            })
        )
        .min(1, "Minimal 1 pengguna untuk diimport"),
});

export type BulkCreateClassInput = z.infer<typeof bulkCreateClassSchema>;
export type BulkCreateSubjectInput = z.infer<typeof bulkCreateSubjectSchema>;
export type BulkCreateUserInput = z.infer<typeof bulkCreateUserSchema>;