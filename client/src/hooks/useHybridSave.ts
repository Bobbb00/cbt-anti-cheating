import { useCallback, useEffect, useRef, useState } from "react";
import type { OptionKey, SaveAnswerRequestDTO, StudentQuestionDTO } from "@cbt/shared";
import { api } from "../api/axios";

export interface LocalAnswerState {
    selectedOption: OptionKey | null;
    isDoubtful: boolean;
}

export type SyncStatus = "SAVED" | "SAVING" | "OFFLINE_SAVED";

function buildInitialMap(
    sessionId: string,
    questions: StudentQuestionDTO[]
): Record<string, LocalAnswerState> {
    const map: Record<string, LocalAnswerState> = {};
    for (const q of questions) {
        map[q.id] = {
            selectedOption: q.savedAnswer,
            isDoubtful: q.isDoubtful,
        };
    }

    const storageKey = `cbt_answers_${sessionId}`;
    const raw = localStorage.getItem(storageKey);
    if (raw) {
        try {
            const cached = JSON.parse(raw) as Record<string, LocalAnswerState>;
            for (const [qId, val] of Object.entries(cached)) {
                if (map[qId]) {
                    map[qId] = val;
                }
            }
        } catch {
            // Abaikan cache rusak
        }
    }

    return map;
}

export function useHybridSave(
    sessionId: string | null,
    initialQuestions: StudentQuestionDTO[]
) {
    const [answers, setAnswers] = useState<Record<string, LocalAnswerState>>({});
    const [syncStatus, setSyncStatus] = useState<SyncStatus>("SAVED");
    const timersRef = useRef<Record<string, number>>({});

    useEffect(() => {
        if (!sessionId || initialQuestions.length === 0) return;
        setAnswers(buildInitialMap(sessionId, initialQuestions));
    }, [sessionId, initialQuestions]);

    useEffect(() => {
        return () => {
            Object.values(timersRef.current).forEach((t) => window.clearTimeout(t));
        };
    }, []);

    const saveAnswer = useCallback(
        (questionId: string, nextState: LocalAnswerState) => {
            if (!sessionId) return;

            setAnswers((prev) => {
                const updated = { ...prev, [questionId]: nextState };
                localStorage.setItem(
                    `cbt_answers_${sessionId}`,
                    JSON.stringify(updated)
                );
                return updated;
            });

            setSyncStatus("SAVING");

            if (timersRef.current[questionId] !== undefined) {
                window.clearTimeout(timersRef.current[questionId]);
            }

            timersRef.current[questionId] = window.setTimeout(async () => {
                try {
                    const payload: SaveAnswerRequestDTO = {
                        questionId,
                        selectedOption: nextState.selectedOption,
                        isDoubtful: nextState.isDoubtful,
                    };
                    await api.put(`/sessions/${sessionId}/answers`, payload);
                    setSyncStatus("SAVED");
                } catch {
                    setSyncStatus("OFFLINE_SAVED");
                }
            }, 400);
        },
        [sessionId]
    );

    const clearLocalCache = useCallback(() => {
        if (sessionId) {
            localStorage.removeItem(`cbt_answers_${sessionId}`);
        }
    }, [sessionId]);

    return { answers, syncStatus, saveAnswer, clearLocalCache };
}
