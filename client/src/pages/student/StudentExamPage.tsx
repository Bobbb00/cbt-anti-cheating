import { useCallback, useEffect, useState, type FormEvent } from "react";
import type {
    ApiResponse,
    OptionKey,
    StartSessionResponseDTO,
    ViolationType,
} from "@cbt/shared";
import { api } from "../../api/axios";
import { ExamTimer } from "../../components/ExamTimer";
import { QuestionGrid } from "../../components/QuestionGrid";
import { ViolationModal } from "../../components/ViolationModal";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import { useAntiCheat } from "../../hooks/useAntiCheat";
import { useHybridSave } from "../../hooks/useHybridSave";

interface StudentExamItem {
    id: string;
    title: string;
    durationMinutes: number;
    maxViolations: number;
    startTime: string;
    endTime: string;
    subject: { id: string; name: string };
    class?: { id: string; name: string } | null;
    teacher: { id: string; fullName: string };
    _count: { questions: number };
    mySession?: { status: "IN_PROGRESS" | "LOCKED" | "FINISHED"; score: number | null } | null;
}

interface FinishedResult {
    score: number;
    totalQuestions: number;
    correctCount: number;
    message?: string;
}

const OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D", "E"];

export function StudentExamPage() {
    const { user, logout } = useAuth();
    const { socket } = useSocket();

    const [exams, setExams] = useState<StudentExamItem[]>([]);
    const [isLoadingExams, setIsLoadingExams] = useState(true);
    const [examSearch, setExamSearch] = useState("");
    const [selectedExam, setSelectedExam] = useState<StudentExamItem | null>(
        null
    );
    const [tokenInput, setTokenInput] = useState("");
    const [lobbyError, setLobbyError] = useState<string | null>(null);

    const [sessionData, setSessionData] =
        useState<StartSessionResponseDTO | null>(null);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isLocked, setIsLocked] = useState(false);
    const [lockReason, setLockReason] = useState("");
    const [violationCount, setViolationCount] = useState(0);
    const [warningBanner, setWarningBanner] = useState<string | null>(null);
    const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [finishedResult, setFinishedResult] = useState<FinishedResult | null>(
        null
    );

    const fetchExams = useCallback(async () => {
        setIsLoadingExams(true);
        try {
            const res = await api.get<ApiResponse<StudentExamItem[]>>("/exams");
            setExams(res.data.data ?? []);
        } catch {
            setLobbyError("Gagal memuat daftar ujian.");
        } finally {
            setIsLoadingExams(false);
        }
    }, []);

    useEffect(() => {
        void fetchExams();
    }, [fetchExams]);

    const { answers, syncStatus, saveAnswer, clearLocalCache } = useHybridSave(
        sessionData?.sessionId ?? null,
        sessionData?.questions ?? []
    );

    const handleViolation = useCallback(
        (type: ViolationType, description: string) => {
            if (!socket || !sessionData || isLocked || finishedResult) return;
            socket.emit("report_violation", {
                sessionId: sessionData.sessionId,
                type,
                description,
            });
            setWarningBanner(
                `Peringatan Pelanggaran (${type}): ${description}`
            );
        },
        [socket, sessionData, isLocked, finishedResult]
    );

    const { isFullscreen, enterFullscreen } = useAntiCheat({
        enabled:
            Boolean(sessionData) &&
            !isLocked &&
            !finishedResult &&
            !isSubmitting,
        onViolation: handleViolation,
    });

    // Socket.io room & listener untuk siswa
    useEffect(() => {
        if (!socket || !sessionData || !selectedExam) return;

        socket.emit("join_student_session", {
            sessionId: sessionData.sessionId,
            examId: selectedExam.id,
        });

        const onLocked = (payload: { reason: string; violationCount: number }) => {
            setIsLocked(true);
            setLockReason(payload.reason);
            setViolationCount(payload.violationCount);
        };

        const onUnlocked = () => {
            setIsLocked(false);
            setLockReason("");
            setViolationCount(0);
            setWarningBanner("Kunci ujian telah dibuka oleh Pengawas.");
        };

        const onForceSubmitted = (payload: { message: string }) => {
            clearLocalCache();
            setFinishedResult({
                score: 0,
                totalQuestions: sessionData.questions.length,
                correctCount: 0,
                message: payload.message,
            });
        };

        socket.on("session_locked", onLocked);
        socket.on("session_unlocked", onUnlocked);
        socket.on("force_submitted", onForceSubmitted);

        return () => {
            socket.off("session_locked", onLocked);
            socket.off("session_unlocked", onUnlocked);
            socket.off("force_submitted", onForceSubmitted);
        };
    }, [socket, sessionData, selectedExam, clearLocalCache]);

    const handleStartExam = async (e: FormEvent) => {
        e.preventDefault();
        if (!selectedExam) return;
        setLobbyError(null);

        try {
            await enterFullscreen();
            const res = await api.post<ApiResponse<StartSessionResponseDTO>>(
                "/sessions/start",
                {
                    examId: selectedExam.id,
                    token: tokenInput.trim().toUpperCase(),
                }
            );
            const data = res.data.data;
            if (!data) throw new Error("Gagal memulai sesi");

            setSessionData(data);
            setCurrentIndex(0);
            setViolationCount(data.violationCount);
            setIsLocked(data.status === "LOCKED");
            if (data.status === "LOCKED") {
                setLockReason("Sesi ujian Anda dalam status terkunci.");
            }
        } catch (err: unknown) {
            const msg =
                (err as { response?: { data?: { message?: string } } })?.response
                    ?.data?.message || "Token salah atau ujian tidak tersedia.";
            setLobbyError(msg);
        }
    };

    const handleSubmitExam = useCallback(async () => {
        if (!sessionData || isSubmitting) return;
        setIsSubmitting(true);
        setShowSubmitConfirm(false);
        try {
            const res = await api.post<
                ApiResponse<{
                    score: number;
                    totalQuestions: number;
                    correctCount: number;
                }>
            >(`/sessions/${sessionData.sessionId}/submit`);
            clearLocalCache();
            setFinishedResult({
                score: res.data.data?.score ?? 0,
                totalQuestions:
                    res.data.data?.totalQuestions ?? sessionData.questions.length,
                correctCount: res.data.data?.correctCount ?? 0,
            });
            if (document.fullscreenElement) {
                await document.exitFullscreen().catch(() => {});
            }
        } catch (err: unknown) {
            const msg =
                (err as { response?: { data?: { message?: string } } })?.response
                    ?.data?.message || "Gagal mengumpulkan ujian.";
            setWarningBanner(msg);
        } finally {
            setIsSubmitting(false);
        }
    }, [sessionData, isSubmitting, clearLocalCache]);

    // 1. Halaman Selesai
    if (finishedResult) {
        return (
            <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
                <div className="bg-white border-2 border-slate-300 rounded-2xl max-w-md w-full p-8 text-center shadow-lg">
                    <h1 className="text-2xl font-extrabold text-emerald-700 mb-2">
                        Ujian Selesai!
                    </h1>
                    <p className="text-base text-slate-600 mb-6">
                        {finishedResult.message ||
                            "Jawaban Anda telah berhasil dikumpulkan ke server."}
                    </p>
                    {!finishedResult.message && (
                        <div className="bg-slate-100 border-2 border-slate-200 rounded-xl p-5 mb-6">
                            <div className="text-sm font-bold text-slate-600">
                                Nilai Akhir Anda
                            </div>
                            <div className="text-4xl font-extrabold text-slate-900 mt-1">
                                {finishedResult.score}
                            </div>
                            <div className="text-sm text-slate-600 mt-2">
                                Benar {finishedResult.correctCount} dari{" "}
                                {finishedResult.totalQuestions} soal
                            </div>
                        </div>
                    )}
                    <button
                        type="button"
                        onClick={() => {
                            setSessionData(null);
                            setSelectedExam(null);
                            setFinishedResult(null);
                            setTokenInput("");
                            void fetchExams();
                        }}
                        className="w-full py-3 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-xl cursor-pointer"
                    >
                        Kembali ke Daftar Ujian
                    </button>
                </div>
            </div>
        );
    }

    // 2. Halaman Pengerjaan Ujian
    if (sessionData) {
        const currentQuestion = sessionData.questions[currentIndex];
        const currentAnswer = currentQuestion
            ? answers[currentQuestion.id]
            : undefined;

        return (
            <div className="min-h-screen bg-slate-100 select-none">
                <ViolationModal
                    isOpen={isLocked}
                    reason={lockReason}
                    violationCount={violationCount}
                    maxViolations={sessionData.maxViolations}
                />

                {showSubmitConfirm && (() => {
                    const total = sessionData.questions.length;
                    const answeredCount = sessionData.questions.filter((q) =>
                        Boolean(answers[q.id]?.selectedOption)
                    ).length;
                    const doubtfulCount = sessionData.questions.filter(
                        (q) => answers[q.id]?.isDoubtful
                    ).length;
                    const unansweredCount = total - answeredCount;

                    return (
                        <div className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-6">
                            <div className="bg-white border-2 border-slate-300 rounded-2xl max-w-md w-full p-7 text-center shadow-2xl">
                                <h2 className="text-xl font-extrabold text-slate-900 mb-2">
                                    Kumpulkan Ujian Sekarang?
                                </h2>
                                <p className="text-sm text-slate-600 mb-4">
                                    Setelah dikumpulkan, jawaban tidak dapat
                                    diubah lagi.
                                </p>
                                <div className="bg-slate-100 border border-slate-300 rounded-xl p-4 mb-5 text-sm font-bold text-slate-800 space-y-1">
                                    <div>
                                        Sudah Dijawab: {answeredCount} dari{" "}
                                        {total} soal
                                    </div>
                                    <div>Ragu-ragu: {doubtfulCount} soal</div>
                                    <div
                                        className={
                                            unansweredCount > 0
                                                ? "text-red-600"
                                                : "text-emerald-700"
                                        }
                                    >
                                        Belum Dijawab: {unansweredCount} soal
                                    </div>
                                </div>
                                <div className="flex gap-3">
                                    <button
                                        type="button"
                                        disabled={isSubmitting}
                                        onClick={() =>
                                            setShowSubmitConfirm(false)
                                        }
                                        className="flex-1 py-3 bg-slate-200 hover:bg-slate-300 font-bold rounded-xl cursor-pointer"
                                    >
                                        Cek Lagi
                                    </button>
                                    <button
                                        type="button"
                                        disabled={isSubmitting}
                                        onClick={() => void handleSubmitExam()}
                                        className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-bold rounded-xl cursor-pointer"
                                    >
                                        {isSubmitting
                                            ? "Mengumpulkan..."
                                            : "Ya, Kumpulkan"}
                                    </button>
                                </div>
                            </div>
                        </div>
                    );
                })()}

                {!isFullscreen && !isLocked && (
                    <div className="fixed inset-0 z-40 bg-slate-950/90 flex items-center justify-center p-6">
                        <div className="bg-white rounded-2xl max-w-md w-full p-8 text-center">
                            <h2 className="text-xl font-extrabold text-slate-900 mb-3">
                                Mode Layar Penuh Wajib Aktif
                            </h2>
                            <p className="text-slate-600 mb-6">
                                Untuk menjaga kejujuran ujian, klik tombol di bawah ini
                                agar layar penuh aktif kembali.
                            </p>
                            <button
                                type="button"
                                onClick={() => void enterFullscreen()}
                                className="w-full py-3.5 bg-blue-700 hover:bg-blue-800 text-white font-bold text-lg rounded-xl cursor-pointer"
                            >
                                Aktifkan Layar Penuh
                            </button>
                        </div>
                    </div>
                )}

                <header className="bg-white border-b-2 border-slate-300 px-6 py-3 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-lg font-extrabold text-slate-900">
                            {selectedExam?.title}
                        </h1>
                        <p className="text-sm text-slate-600">
                            Peserta: <strong>{user?.fullName}</strong> •{" "}
                            <span
                                className={
                                    syncStatus === "SAVED"
                                        ? "text-emerald-700 font-bold"
                                        : syncStatus === "SAVING"
                                          ? "text-blue-700 font-bold"
                                          : "text-amber-700 font-bold"
                                }
                            >
                                {syncStatus === "SAVED"
                                    ? "Semua jawaban tersimpan"
                                    : syncStatus === "SAVING"
                                      ? "Menyimpan..."
                                      : "Tersimpan di browser (offline)"}
                            </span>
                        </p>
                    </div>
                    <ExamTimer
                        serverTime={sessionData.serverTime}
                        endTime={sessionData.endTime}
                        onTimeUp={() => void handleSubmitExam()}
                    />
                </header>

                {warningBanner && (
                    <div className="max-w-6xl mx-auto px-6 pt-4">
                        <div className="p-3 bg-amber-100 border-2 border-amber-400 text-amber-950 rounded-xl font-bold text-sm">
                            {warningBanner}
                        </div>
                    </div>
                )}

                <main className="max-w-6xl mx-auto p-6 grid lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 bg-white border-2 border-slate-300 rounded-2xl p-6 flex flex-col justify-between">
                        {currentQuestion && (
                            <div>
                                <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
                                    <span className="text-lg font-extrabold text-blue-800">
                                        Soal Nomor {currentIndex + 1} dari{" "}
                                        {sessionData.questions.length}
                                    </span>
                                </div>

                                <p className="text-lg text-slate-900 leading-relaxed mb-6 font-medium">
                                    {currentQuestion.questionText}
                                </p>

                                <div className="space-y-3">
                                    {OPTION_KEYS.map((key) => {
                                        const isSelected =
                                            currentAnswer?.selectedOption === key;
                                        return (
                                            <button
                                                key={key}
                                                type="button"
                                                onClick={() =>
                                                    saveAnswer(currentQuestion.id, {
                                                        selectedOption: key,
                                                        isDoubtful:
                                                            currentAnswer?.isDoubtful ??
                                                            false,
                                                    })
                                                }
                                                className={`w-full text-left p-4 rounded-xl border-2 flex items-start gap-3 transition cursor-pointer ${
                                                    isSelected
                                                        ? "bg-blue-50 border-blue-700 text-blue-950"
                                                        : "bg-white border-slate-300 hover:bg-slate-50 text-slate-900"
                                                }`}
                                            >
                                                <span
                                                    className={`w-8 h-8 shrink-0 rounded-lg flex items-center justify-center font-extrabold ${
                                                        isSelected
                                                            ? "bg-blue-700 text-white"
                                                            : "bg-slate-200 text-slate-800"
                                                    }`}
                                                >
                                                    {key}
                                                </span>
                                                <span className="text-base pt-0.5">
                                                    {currentQuestion.options[key]}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        <div className="mt-8 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                            <button
                                type="button"
                                disabled={currentIndex === 0}
                                onClick={() => setCurrentIndex((i) => i - 1)}
                                className="px-5 py-3 bg-slate-200 hover:bg-slate-300 disabled:opacity-40 font-bold rounded-xl cursor-pointer"
                            >
                                Soal Sebelumnya
                            </button>

                            {currentQuestion && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        saveAnswer(currentQuestion.id, {
                                            selectedOption:
                                                currentAnswer?.selectedOption ?? null,
                                            isDoubtful: !(
                                                currentAnswer?.isDoubtful ?? false
                                            ),
                                        })
                                    }
                                    className={`px-5 py-3 rounded-xl font-bold border-2 cursor-pointer ${
                                        currentAnswer?.isDoubtful
                                            ? "bg-amber-400 border-amber-600 text-slate-950"
                                            : "bg-white border-amber-500 text-amber-800"
                                    }`}
                                >
                                    {currentAnswer?.isDoubtful
                                        ? "✓ Ditandai Ragu-ragu"
                                        : "Tandai Ragu-ragu"}
                                </button>
                            )}

                            {currentIndex < sessionData.questions.length - 1 ? (
                                <button
                                    type="button"
                                    onClick={() => setCurrentIndex((i) => i + 1)}
                                    className="px-5 py-3 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-xl cursor-pointer"
                                >
                                    Soal Berikutnya
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => setShowSubmitConfirm(true)}
                                    className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl cursor-pointer"
                                >
                                    Selesai & Kumpulkan
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="space-y-4">
                        <QuestionGrid
                            questions={sessionData.questions}
                            currentIndex={currentIndex}
                            answers={answers}
                            onSelect={setCurrentIndex}
                        />
                        <button
                            type="button"
                            onClick={() => setShowSubmitConfirm(true)}
                            className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white text-lg font-bold rounded-xl cursor-pointer"
                        >
                            Kumpulkan Ujian
                        </button>
                    </div>
                </main>
            </div>
        );
    }

    // 3. Ruang Tunggu & Input Token
    return (
        <div className="min-h-screen bg-slate-100">
            <header className="bg-white border-b-2 border-slate-300 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold text-slate-900">
                        Ruang Ujian Siswa
                    </h1>
                    <p className="text-sm text-slate-600">
                        Selamat datang, <strong>{user?.fullName}</strong> (
                        {user?.username})
                    </p>
                </div>
                <button
                    type="button"
                    onClick={logout}
                    className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl cursor-pointer"
                >
                    Keluar (Logout)
                </button>
            </header>

            <main className="max-w-4xl mx-auto p-6 space-y-6">
                {lobbyError && (
                    <div className="p-4 bg-red-100 border-2 border-red-400 text-red-900 rounded-xl font-semibold">
                        {lobbyError}
                    </div>
                )}

                {selectedExam ? (
                    <form
                        onSubmit={handleStartExam}
                        className="bg-white border-2 border-slate-300 rounded-2xl p-8 max-w-lg mx-auto space-y-5"
                    >
                        <h2 className="text-xl font-extrabold text-slate-900">
                            Konfirmasi Mulai Ujian
                        </h2>
                        <div className="bg-slate-100 rounded-xl p-4 space-y-1 text-slate-800">
                            <div className="font-bold text-lg">
                                {selectedExam.title}
                            </div>
                            <div>Mapel: {selectedExam.subject.name}</div>
                            <div>Durasi: {selectedExam.durationMinutes} menit</div>
                            <div>Jumlah Soal: {selectedExam._count.questions}</div>
                        </div>
                        <div>
                            <label className="block font-bold text-slate-800 mb-1.5">
                                Masukkan Token Ujian (6 Karakter dari Pengawas)
                            </label>
                            <input
                                type="text"
                                required
                                maxLength={6}
                                value={tokenInput}
                                onChange={(e) =>
                                    setTokenInput(e.target.value.toUpperCase())
                                }
                                placeholder="Contoh: X9K2LP"
                                className="w-full px-4 py-3 text-center font-mono text-2xl font-extrabold tracking-widest border-2 border-slate-300 rounded-xl uppercase"
                            />
                        </div>
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedExam(null);
                                    setTokenInput("");
                                    setLobbyError(null);
                                }}
                                className="flex-1 py-3 bg-slate-200 hover:bg-slate-300 font-bold rounded-xl cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                className="flex-1 py-3 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-xl cursor-pointer"
                            >
                                Mulai Kerjakan
                            </button>
                        </div>
                    </form>
                ) : (
                    <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2 className="text-xl font-bold text-slate-900">
                                Daftar Ujian Tersedia ({exams.length})
                            </h2>
                            <input
                                type="search"
                                value={examSearch}
                                onChange={(e) => setExamSearch(e.target.value)}
                                placeholder="Cari nama ujian atau mata pelajaran..."
                                className="w-full sm:w-80 px-4 py-2.5 border-2 border-slate-300 rounded-xl bg-white"
                            />
                        </div>
                        {isLoadingExams ? (
                            <div className="bg-white border-2 border-slate-300 rounded-2xl p-8 text-center text-slate-600 font-semibold">
                                Sedang memuat daftar ujian...
                            </div>
                        ) : exams.length === 0 ? (
                            <div className="bg-white border-2 border-slate-300 rounded-2xl p-8 text-center text-slate-600 font-semibold">
                                Belum ada jadwal ujian untuk kelas Anda saat ini.
                            </div>
                        ) : (
                            exams
                                .filter((ex) => {
                                    const q = examSearch.trim().toLowerCase();
                                    if (!q) return true;
                                    return (
                                        ex.title.toLowerCase().includes(q) ||
                                        ex.subject.name.toLowerCase().includes(q)
                                    );
                                })
                                .map((ex) => {
                                const isFinished =
                                    ex.mySession?.status === "FINISHED";
                                const isExpired =
                                    Date.now() > new Date(ex.endTime).getTime();

                                return (
                                    <div
                                        key={ex.id}
                                        className="bg-white border-2 border-slate-300 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4"
                                    >
                                        <div>
                                            <h3 className="text-xl font-extrabold text-slate-900">
                                                {ex.title}
                                            </h3>
                                            <p className="text-slate-600 mt-1">
                                                {ex.subject.name} •{" "}
                                                {ex.class
                                                    ? `Kelas ${ex.class.name}`
                                                    : "Semua Kelas"}{" "}
                                                • Guru: {ex.teacher.fullName} •{" "}
                                                {ex.durationMinutes} menit •{" "}
                                                {ex._count.questions} soal
                                            </p>
                                        </div>

                                        {isFinished ? (
                                            <div className="px-5 py-2.5 bg-emerald-100 border-2 border-emerald-400 text-emerald-900 font-bold rounded-xl">
                                                Sudah Selesai • Nilai:{" "}
                                                {ex.mySession?.score ?? 0}
                                            </div>
                                        ) : isExpired ? (
                                            <div className="px-5 py-2.5 bg-slate-200 text-slate-700 font-bold rounded-xl">
                                                Waktu Ujian Berakhir
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => setSelectedExam(ex)}
                                                className="px-6 py-3 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-xl cursor-pointer"
                                            >
                                                {ex.mySession
                                                    ? "Lanjutkan Ujian"
                                                    : "Kerjakan Ujian"}
                                            </button>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                )}
            </main>
        </div>
    );
}
