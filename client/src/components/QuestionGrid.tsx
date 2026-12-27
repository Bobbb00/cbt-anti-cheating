import type { StudentQuestionDTO } from "@cbt/shared";
import type { LocalAnswerState } from "../hooks/useHybridSave";

interface QuestionGridProps {
    questions: StudentQuestionDTO[];
    currentIndex: number;
    answers: Record<string, LocalAnswerState>;
    onSelect: (index: number) => void;
}

export function QuestionGrid({
    questions,
    currentIndex,
    answers,
    onSelect,
}: QuestionGridProps) {
    return (
        <div className="bg-white border-2 border-slate-300 rounded-xl p-4 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-3">
                Daftar Nomor Soal
            </h2>

            <div className="grid grid-cols-5 gap-2 mb-4">
                {questions.map((q, idx) => {
                    const ans = answers[q.id];
                    const isCurrent = idx === currentIndex;
                    const isDoubtful = ans?.isDoubtful ?? false;
                    const isAnswered = Boolean(ans?.selectedOption);

                    let colorClass =
                        "bg-white text-slate-800 border-slate-300 hover:bg-slate-100";
                    if (isDoubtful) {
                        colorClass =
                            "bg-amber-400 text-slate-950 border-amber-600 hover:bg-amber-500";
                    } else if (isAnswered) {
                        colorClass =
                            "bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-700";
                    }

                    const activeRing = isCurrent
                        ? "ring-4 ring-blue-500 ring-offset-1"
                        : "";

                    return (
                        <button
                            key={q.id}
                            type="button"
                            onClick={() => onSelect(idx)}
                            className={`h-11 rounded-lg border-2 font-bold text-base transition cursor-pointer ${colorClass} ${activeRing}`}
                        >
                            {idx + 1}
                        </button>
                    );
                })}
            </div>

            <div className="space-y-1.5 text-sm text-slate-700 border-t border-slate-200 pt-3">
                <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded bg-emerald-600 inline-block" />
                    <span>Sudah Dijawab</span>
                </div>
                <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded bg-amber-400 inline-block" />
                    <span>Ragu-ragu</span>
                </div>
                <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded bg-white border-2 border-slate-300 inline-block" />
                    <span>Belum Dijawab</span>
                </div>
            </div>
        </div>
    );
}
