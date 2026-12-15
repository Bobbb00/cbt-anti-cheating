// TODO: Definisikan struktur Soal, Sesi, Jawaban, dan ViolationType
export type OptionKey = "A" | "B" | "C" | "D" | "E";

export type QuestionOptions = Record<OptionKey, string>;

export type SessionStatus = "IN_PROGRESS" | "LOCKED" | "FINISHED";

export type ViolationType = "TAB_SWITCH" | "WINDOW_BLUR" | "EXIT_FULLSCREEN" | "DEVTOOLS_ATTEMPT" | "RESTRICTED_KEY";

// DTO

export interface CreateExamRequestDTO {
    title: string,
    subjectId: string,
    durationMinutes: number,
    maxViolations: number,
    isRandomized: boolean,
    startTime: string,
    endTime: string
}

export interface CreateQuestionRequestDTO {
    questionText: string,
    imageUrl?: string,
    options: QuestionOptions,
    correctAnswer: OptionKey
}

export interface StudentQuestionDTO {
    id: string,
    questionText: string,
    imageUrl?: string,
    options: QuestionOptions,
    savedAnswer: OptionKey | null,
    isDoubtful: boolean
}

export interface StartSessionRequestDTO {
    examId: string,
    token: string
}

export interface StartSessionResponseDTO {
    sessionId: string,
    status: SessionStatus,
    violationCount: number,
    maxViolations: number,
    serverTime: string,
    endTime: string,
    questions: StudentQuestionDTO[]
}

export interface SaveAnswerRequestDTO {
    questionId: string,
    selectedOption: OptionKey | null,
    isDoubtful: boolean
}