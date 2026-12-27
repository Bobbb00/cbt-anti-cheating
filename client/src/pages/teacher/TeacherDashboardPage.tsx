import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import * as XLSX from "xlsx";
import type {
    ApiResponse,
    OptionKey,
    QuestionOptions,
    SessionStatus,
    ViolationType,
} from "@cbt/shared";
import { api } from "../../api/axios";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";

interface ExamItem {
    id: string;
    title: string;
    token?: string;
    durationMinutes: number;
    maxViolations: number;
    isRandomized: boolean;
    startTime: string;
    endTime: string;
    subject: { id: string; code?: string; name: string };
    class?: { id: string; name: string } | null;
    _count: { questions: number };
}

interface ClassOption {
    id: string;
    name: string;
    gradeLevel: string;
}

interface QuestionItem {
    id: string;
    questionText: string;
    options: QuestionOptions;
    correctAnswer: OptionKey;
}

interface MonitoringSession {
    id: string;
    status: SessionStatus;
    violationCount: number;
    score: number | null;
    student: {
        id: string;
        username: string;
        fullName: string;
        class?: { name: string } | null;
    };
    violationLogs: Array<{
        id: string;
        type: ViolationType;
        description: string;
        createdAt: string;
    }>;
    liveStatus?: "ONLINE" | "OFFLINE" | "LOCKED" | "FINISHED";
}

interface AlertBanner {
    id: string;
    studentName: string;
    type: ViolationType;
    description: string;
    isLocked: boolean;
    timestamp: string;
}

interface SubjectOption {
    id: string;
    code: string;
    name: string;
}

type TeacherTab = "EXAMS" | "QUESTIONS" | "PROCTOR";

function toLocalDateTimeInput(date: Date): string {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 16);
}

function addMinutesToLocalInput(startValue: string, minutes: number): string {
    const parsed = new Date(startValue);
    if (Number.isNaN(parsed.getTime())) return startValue;
    return toLocalDateTimeInput(new Date(parsed.getTime() + minutes * 60_000));
}

export function TeacherDashboardPage() {
    const { user, logout } = useAuth();
    const { socket, isConnected } = useSocket();

    const [activeTab, setActiveTab] = useState<TeacherTab>("EXAMS");
    const [exams, setExams] = useState<ExamItem[]>([]);
    const [isLoadingExams, setIsLoadingExams] = useState(true);
    const [examSearch, setExamSearch] = useState("");
    const [subjects, setSubjects] = useState<SubjectOption[]>([]);
    const [classes, setClasses] = useState<ClassOption[]>([]);
    const [selectedExamId, setSelectedExamId] = useState<string>("");
    const [questions, setQuestions] = useState<QuestionItem[]>([]);
    const [sessions, setSessions] = useState<MonitoringSession[]>([]);
    const [alerts, setAlerts] = useState<AlertBanner[]>([]);
    const [feedback, setFeedback] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [autoRefreshToken, setAutoRefreshToken] = useState(true);
    const [tokenCountdown, setTokenCountdown] = useState(300);

    // Create exam form
    const [title, setTitle] = useState("");
    const [subjectId, setSubjectId] = useState("");
    const [targetClassId, setTargetClassId] = useState("");
    const [durationMinutes, setDurationMinutes] = useState(90);
    const [maxViolations, setMaxViolations] = useState(3);
    const [isRandomized, setIsRandomized] = useState(true);
    const [startTime, setStartTime] = useState(() =>
        toLocalDateTimeInput(new Date())
    );
    const [endTime, setEndTime] = useState(() =>
        toLocalDateTimeInput(new Date(Date.now() + 90 * 60_000))
    );

    // Create question form
    const [questionText, setQuestionText] = useState("");
    const [optA, setOptA] = useState("");
    const [optB, setOptB] = useState("");
    const [optC, setOptC] = useState("");
    const [optD, setOptD] = useState("");
    const [optE, setOptE] = useState("");
    const [correctAnswer, setCorrectAnswer] = useState<OptionKey>("A");

    const loadExams = async () => {
        setIsLoadingExams(true);
        try {
            const [examRes, subjRes, classRes] = await Promise.all([
                api.get<ApiResponse<ExamItem[]>>("/exams"),
                api.get<ApiResponse<SubjectOption[]>>("/exams/subjects"),
                api.get<ApiResponse<ClassOption[]>>("/exams/classes"),
            ]);
            const list = examRes.data.data ?? [];
            const subjList = subjRes.data.data ?? [];
            const classList = classRes.data.data ?? [];
            setExams(list);
            setSubjects(subjList);
            setClasses(classList);
            if (!selectedExamId && list[0]) {
                setSelectedExamId(list[0].id);
            }
            if (!subjectId && subjList[0]) {
                setSubjectId(subjList[0].id);
            }
        } catch {
            setErrorMsg("Gagal memuat daftar ujian.");
        } finally {
            setIsLoadingExams(false);
        }
    };

    const loadQuestions = async (examId: string) => {
        if (!examId) return;
        try {
            const res = await api.get<ApiResponse<QuestionItem[]>>(
                `/exams/${examId}/questions`
            );
            setQuestions(res.data.data ?? []);
        } catch {
            setQuestions([]);
        }
    };

    const loadMonitoring = async (examId: string) => {
        if (!examId) return;
        try {
            const res = await api.get<
                ApiResponse<{ exam: ExamItem; sessions: MonitoringSession[] }>
            >(`/proctor/exams/${examId}/monitoring`);
            setSessions(res.data.data?.sessions ?? []);
        } catch {
            setSessions([]);
        }
    };

    useEffect(() => {
        void loadExams();
    }, []);

    useEffect(() => {
        if (!selectedExamId) return;
        if (activeTab === "QUESTIONS") {
            void loadQuestions(selectedExamId);
        } else if (activeTab === "PROCTOR") {
            void loadMonitoring(selectedExamId);
        }
    }, [selectedExamId, activeTab]);

    // Real-time Socket.io untuk Pengawas
    useEffect(() => {
        if (!socket || activeTab !== "PROCTOR" || !selectedExamId) return;

        socket.emit("join_proctor_room", { examId: selectedExamId });

        const handleStatusChanged = (payload: {
            sessionId: string;
            studentName: string;
            status: "ONLINE" | "OFFLINE" | "LOCKED" | "FINISHED";
            violationCount: number;
        }) => {
            setSessions((prev) => {
                const exists = prev.some((s) => s.id === payload.sessionId);
                if (!exists) {
                    void loadMonitoring(selectedExamId);
                    return prev;
                }
                return prev.map((s) =>
                    s.id === payload.sessionId
                        ? {
                              ...s,
                              liveStatus: payload.status,
                              status:
                                  payload.status === "LOCKED"
                                      ? "LOCKED"
                                      : payload.status === "FINISHED"
                                        ? "FINISHED"
                                        : "IN_PROGRESS",
                              violationCount: payload.violationCount,
                          }
                        : s
                );
            });
        };

        const handleViolationAlert = (payload: {
            sessionId: string;
            studentName: string;
            type: ViolationType;
            description: string;
            violationCount: number;
            isLocked: boolean;
            timestamp: string;
        }) => {
            setAlerts((prev) => [
                {
                    id: `${payload.sessionId}-${payload.timestamp}`,
                    studentName: payload.studentName,
                    type: payload.type,
                    description: payload.description,
                    isLocked: payload.isLocked,
                    timestamp: payload.timestamp,
                },
                ...prev.slice(0, 4),
            ]);

            setSessions((prev) =>
                prev.map((s) =>
                    s.id === payload.sessionId
                        ? {
                              ...s,
                              violationCount: payload.violationCount,
                              status: payload.isLocked ? "LOCKED" : s.status,
                              liveStatus: payload.isLocked ? "LOCKED" : s.liveStatus,
                          }
                        : s
                )
            );
        };

        socket.on("student_status_changed", handleStatusChanged);
        socket.on("violation_alert", handleViolationAlert);

        return () => {
            socket.off("student_status_changed", handleStatusChanged);
            socket.off("violation_alert", handleViolationAlert);
        };
    }, [socket, activeTab, selectedExamId]);

    const handleCreateExam = async (e: FormEvent) => {
        e.preventDefault();
        setErrorMsg(null);
        setFeedback(null);
        try {
            const res = await api.post<ApiResponse<ExamItem>>("/exams", {
                title,
                subjectId,
                ...(targetClassId ? { classId: targetClassId } : {}),
                durationMinutes: Number(durationMinutes),
                maxViolations: Number(maxViolations),
                isRandomized,
                startTime: new Date(startTime).toISOString(),
                endTime: new Date(endTime).toISOString(),
            });
            setTitle("");
            setFeedback(
                `Ujian dibuat! Token Ujian: ${res.data.data?.token ?? "-"}`
            );
            await loadExams();
        } catch (err: unknown) {
            const msg =
                (err as { response?: { data?: { message?: string } } })?.response
                    ?.data?.message || "Gagal membuat ujian";
            setErrorMsg(msg);
        }
    };

    const handleAddQuestion = async (e: FormEvent) => {
        e.preventDefault();
        if (!selectedExamId) return;
        setErrorMsg(null);
        setFeedback(null);
        try {
            await api.post(`/exams/${selectedExamId}/questions`, {
                questionText,
                options: { A: optA, B: optB, C: optC, D: optD, E: optE },
                correctAnswer,
            });
            setQuestionText("");
            setOptA("");
            setOptB("");
            setOptC("");
            setOptD("");
            setOptE("");
            setFeedback("Soal berhasil ditambahkan ke bank soal.");
            await loadQuestions(selectedExamId);
            await loadExams();
        } catch (err: unknown) {
            const msg =
                (err as { response?: { data?: { message?: string } } })?.response
                    ?.data?.message || "Gagal menambah soal";
            setErrorMsg(msg);
        }
    };

    const handleRefreshToken = async (examId: string) => {
        try {
            const res = await api.patch<ApiResponse<{ token: string }>>(
                `/exams/${examId}/refresh-token`
            );
            setFeedback(`Token baru berhasil dibuat: ${res.data.data?.token}`);
            setTokenCountdown(300);
            await loadExams();
        } catch {
            setErrorMsg("Gagal memperbarui token ujian.");
        }
    };

    useEffect(() => {
        if (!autoRefreshToken || !selectedExamId) return;

        const timer = window.setInterval(() => {
            setTokenCountdown((prev) => {
                if (prev <= 1) {
                    void handleRefreshToken(selectedExamId);
                    return 300;
                }
                return prev - 1;
            });
        }, 1000);

        return () => window.clearInterval(timer);
    }, [autoRefreshToken, selectedExamId]);

    const handleDeleteExam = async (examId: string, examTitle: string) => {
        if (
            !window.confirm(
                `Yakin ingin menghapus ujian "${examTitle}" beserta seluruh soal dan sesinya?`
            )
        ) {
            return;
        }
        setErrorMsg(null);
        setFeedback(null);
        try {
            await api.delete(`/exams/${examId}`);
            if (selectedExamId === examId) {
                setSelectedExamId("");
            }
            setFeedback(`Ujian "${examTitle}" berhasil dihapus.`);
            await loadExams();
        } catch {
            setErrorMsg("Gagal menghapus ujian.");
        }
    };

    const handleDeleteQuestion = async (questionId: string) => {
        if (!selectedExamId) return;
        if (!window.confirm("Yakin ingin menghapus soal ini?")) return;
        setErrorMsg(null);
        setFeedback(null);
        try {
            await api.delete(
                `/exams/${selectedExamId}/questions/${questionId}`
            );
            setFeedback("Soal berhasil dihapus.");
            await loadQuestions(selectedExamId);
            await loadExams();
        } catch {
            setErrorMsg("Gagal menghapus soal.");
        }
    };

    const handleDownloadTemplate = () => {
        const sampleRows = [
            {
                Pertanyaan: "Protokol standar untuk komunikasi full-duplex real-time di web adalah...",
                A: "HTTP/1.1",
                B: "WebSocket",
                C: "FTP",
                D: "SMTP",
                E: "ICMP",
                Kunci: "B",
            },
        ];
        const worksheet = XLSX.utils.json_to_sheet(sampleRows);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Template Soal");
        XLSX.writeFile(workbook, "template_soal_cbt.xlsx");
    };

    const handleImportExcel = async (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file || !selectedExamId) return;

        setErrorMsg(null);
        setFeedback(null);

        try {
            const buffer = await file.arrayBuffer();
            const workbook = XLSX.read(buffer, { type: "array" });
            const firstSheetName = workbook.SheetNames[0];
            if (!firstSheetName) {
                setErrorMsg("File Excel kosong.");
                return;
            }
            const sheet = workbook.Sheets[firstSheetName];
            if (!sheet) {
                setErrorMsg("Sheet pertama tidak terbaca.");
                return;
            }

            const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
            if (rows.length === 0) {
                setErrorMsg("Tidak ada baris soal di dalam file Excel.");
                return;
            }

            const validKeys: OptionKey[] = ["A", "B", "C", "D", "E"];
            const parsedQuestions = rows.map((row, index) => {
                const rowNum = index + 2;
                const questionText = String(row["Pertanyaan"] ?? "").trim();
                const a = String(row["A"] ?? "").trim();
                const b = String(row["B"] ?? "").trim();
                const c = String(row["C"] ?? "").trim();
                const d = String(row["D"] ?? "").trim();
                const eOpt = String(row["E"] ?? "").trim();
                const kunci = String(row["Kunci"] ?? "")
                    .trim()
                    .toUpperCase() as OptionKey;

                if (!questionText || !a || !b || !c || !d || !eOpt) {
                    throw new Error(
                        `Baris ${rowNum}: Kolom Pertanyaan dan opsi A–E wajib diisi.`
                    );
                }
                if (!validKeys.includes(kunci)) {
                    throw new Error(
                        `Baris ${rowNum}: Kolom Kunci harus berisi A, B, C, D, atau E.`
                    );
                }

                return {
                    questionText,
                    options: { A: a, B: b, C: c, D: d, E: eOpt },
                    correctAnswer: kunci,
                };
            });

            await api.post(`/exams/${selectedExamId}/questions/bulk`, {
                questions: parsedQuestions,
            });
            setFeedback(
                `${parsedQuestions.length} soal berhasil diimport dari Excel!`
            );
            await loadQuestions(selectedExamId);
            await loadExams();
        } catch (err: unknown) {
            const msg =
                (err as { response?: { data?: { message?: string } } })?.response
                    ?.data?.message ||
                (err instanceof Error ? err.message : "Gagal mengimport file Excel.");
            setErrorMsg(msg);
        }
    };

    const handleProctorAction = async (
        action: "unlock" | "reset-login" | "force-submit",
        sessionId: string
    ) => {
        try {
            if (action === "unlock") {
                await api.patch(`/proctor/sessions/${sessionId}/unlock`);
                setFeedback("Kunci ujian siswa berhasil dibuka.");
            } else if (action === "reset-login") {
                await api.patch(`/proctor/sessions/${sessionId}/reset-login`);
                setFeedback("Login siswa berhasil direset. Siswa bisa login di PC lain.");
            } else {
                await api.post(`/proctor/sessions/${sessionId}/force-submit`);
                setFeedback("Ujian siswa berhasil dihentikan paksa dan dinilai.");
            }
            await loadMonitoring(selectedExamId);
        } catch (err: unknown) {
            const msg =
                (err as { response?: { data?: { message?: string } } })?.response
                    ?.data?.message || "Aksi pengawas gagal dijalankan";
            setErrorMsg(msg);
        }
    };

    const handleExportScores = () => {
        if (sessions.length === 0) {
            setErrorMsg("Belum ada data peserta untuk diexport.");
            return;
        }
        const rows = sessions.map((s, idx) => ({
            No: idx + 1,
            NIS: s.student.username,
            NamaSiswa: s.student.fullName,
            Kelas: s.student.class?.name ?? "-",
            Status: s.liveStatus ?? s.status,
            Pelanggaran: s.violationCount,
            Nilai: s.score !== null ? s.score : "-",
        }));
        const ws = XLSX.utils.json_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Rekap Nilai");
        const safeTitle = (selectedExam?.title ?? "ujian")
            .replace(/[^a-zA-Z0-9_-]+/g, "_")
            .slice(0, 40);
        XLSX.writeFile(wb, `rekap_nilai_${safeTitle}.xlsx`);
    };

    const selectedExam = exams.find((e) => e.id === selectedExamId);

    return (
        <div className="min-h-screen bg-slate-100">
            <header className="bg-white border-b-2 border-slate-300 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold text-slate-900">
                        Panel Guru & Pengawas Ujian
                    </h1>
                    <p className="text-sm text-slate-600">
                        Masuk sebagai: <strong>{user?.fullName}</strong> • Koneksi Live:{" "}
                        <strong className={isConnected ? "text-emerald-700" : "text-red-600"}>
                            {isConnected ? "Terhubung" : "Terputus"}
                        </strong>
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

            <main className="max-w-6xl mx-auto p-6">
                <div className="flex flex-wrap gap-3 mb-6">
                    {(
                        [
                            { id: "EXAMS", label: "1. Daftar & Buat Ujian" },
                            { id: "QUESTIONS", label: "2. Bank Soal" },
                            { id: "PROCTOR", label: "3. Pengawasan Live & Token" },
                        ] as const
                    ).map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={`px-5 py-3 rounded-xl text-base font-bold border-2 transition cursor-pointer ${
                                activeTab === tab.id
                                    ? "bg-blue-700 text-white border-blue-800"
                                    : "bg-white text-slate-800 border-slate-300 hover:bg-slate-50"
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {feedback && (
                    <div className="mb-5 p-4 bg-emerald-100 border-2 border-emerald-400 text-emerald-950 rounded-xl font-semibold">
                        {feedback}
                    </div>
                )}
                {errorMsg && (
                    <div className="mb-5 p-4 bg-red-100 border-2 border-red-400 text-red-900 rounded-xl font-semibold">
                        {errorMsg}
                    </div>
                )}

                {activeTab === "EXAMS" && (
                    <div className="grid lg:grid-cols-2 gap-6">
                        <form
                            onSubmit={handleCreateExam}
                            className="bg-white border-2 border-slate-300 rounded-2xl p-6 space-y-4 h-fit"
                        >
                            <h2 className="text-xl font-bold text-slate-900">
                                Buat Jadwal Ujian Baru
                            </h2>
                            <div>
                                <label className="block font-bold text-slate-800 mb-1">
                                    Judul Ujian
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    placeholder="Contoh: UAS Pemrograman Web XII RPL"
                                    className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-xl"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-slate-800 mb-1">
                                    Mata Pelajaran
                                </label>
                                <select
                                    required
                                    value={subjectId}
                                    onChange={(e) => setSubjectId(e.target.value)}
                                    className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-xl bg-white font-semibold"
                                >
                                    {subjects.length === 0 ? (
                                        <option value="">
                                            Belum ada mata pelajaran (hubungi Admin)
                                        </option>
                                    ) : (
                                        subjects.map((s) => (
                                            <option key={s.id} value={s.id}>
                                                {s.code} — {s.name}
                                            </option>
                                        ))
                                    )}
                                </select>
                            </div>
                            <div>
                                <label className="block font-bold text-slate-800 mb-1">
                                    Target Kelas
                                </label>
                                <select
                                    value={targetClassId}
                                    onChange={(e) => setTargetClassId(e.target.value)}
                                    className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-xl bg-white font-semibold"
                                >
                                    <option value="">Semua Kelas</option>
                                    {classes.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name} (Tingkat {c.gradeLevel})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block font-bold text-slate-800 mb-1">
                                        Durasi (Menit)
                                    </label>
                                    <input
                                        type="number"
                                        min={1}
                                        required
                                        value={durationMinutes}
                                        onChange={(e) => {
                                            const mins = Math.max(
                                                1,
                                                Number(e.target.value) || 0
                                            );
                                            setDurationMinutes(mins);
                                            setEndTime(
                                                addMinutesToLocalInput(
                                                    startTime,
                                                    mins
                                                )
                                            );
                                        }}
                                        className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-xl"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-slate-800 mb-1">
                                        Batas Pelanggaran
                                    </label>
                                    <input
                                        type="number"
                                        min={1}
                                        required
                                        value={maxViolations}
                                        onChange={(e) =>
                                            setMaxViolations(Number(e.target.value))
                                        }
                                        className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-xl"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block font-bold text-slate-800 mb-1">
                                    Target Kelas
                                </label>
                                <select
                                    value={targetClassId}
                                    onChange={(e) => setTargetClassId(e.target.value)}
                                    className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-xl bg-white font-semibold"
                                >
                                    <option value="">Semua Kelas</option>
                                    {classes.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name} (Tingkat {c.gradeLevel})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block font-bold text-slate-800 mb-1">
                                        Waktu Mulai
                                    </label>
                                    <input
                                        type="datetime-local"
                                        required
                                        value={startTime}
                                        onChange={(e) => {
                                            const nextStart = e.target.value;
                                            setStartTime(nextStart);
                                            setEndTime(
                                                addMinutesToLocalInput(
                                                    nextStart,
                                                    durationMinutes
                                                )
                                            );
                                        }}
                                        className="w-full px-3 py-2.5 border-2 border-slate-300 rounded-xl text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-slate-800 mb-1">
                                        Waktu Selesai
                                    </label>
                                    <input
                                        type="datetime-local"
                                        required
                                        value={endTime}
                                        onChange={(e) => setEndTime(e.target.value)}
                                        className="w-full px-3 py-2.5 border-2 border-slate-300 rounded-xl text-sm"
                                    />
                                </div>
                            </div>
                            <label className="flex items-center gap-3 font-semibold text-slate-800 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={isRandomized}
                                    onChange={(e) => setIsRandomized(e.target.checked)}
                                    className="w-5 h-5"
                                />
                                Acak Urutan Soal & Opsi A–E
                            </label>
                            <button
                                type="submit"
                                className="w-full py-3 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-xl cursor-pointer"
                            >
                                Simpan Jadwal Ujian
                            </button>
                        </form>

                        <div className="bg-white border-2 border-slate-300 rounded-2xl p-6 space-y-3">
                            <h2 className="text-xl font-bold text-slate-900">
                                Daftar Paket Ujian ({exams.length})
                            </h2>
                            <input
                                type="search"
                                value={examSearch}
                                onChange={(e) => setExamSearch(e.target.value)}
                                placeholder="Cari judul ujian atau mata pelajaran..."
                                className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-xl"
                            />
                            {isLoadingExams ? (
                                <p className="text-slate-500 font-semibold py-4">
                                    Sedang memuat daftar ujian...
                                </p>
                            ) : exams
                                .filter((ex) => {
                                    const q = examSearch.trim().toLowerCase();
                                    if (!q) return true;
                                    return (
                                        ex.title.toLowerCase().includes(q) ||
                                        ex.subject.name.toLowerCase().includes(q) ||
                                        (ex.class?.name.toLowerCase().includes(q) ?? false)
                                    );
                                })
                                .map((ex) => (
                                <div
                                    key={ex.id}
                                    className="p-4 border-2 border-slate-200 rounded-xl flex flex-wrap justify-between items-center gap-3"
                                >
                                    <div>
                                        <div className="font-bold text-lg text-slate-900">
                                            {ex.title}
                                        </div>
                                        <div className="text-sm text-slate-600">
                                            {ex.subject.name} •{" "}
                                            {ex.class ? ex.class.name : "Semua Kelas"}{" "}
                                            • {ex.durationMinutes} menit •{" "}
                                            {ex._count.questions} soal
                                        </div>
                                        <div className="mt-1 text-sm font-bold text-blue-800">
                                            Token Lab:{" "}
                                            <span className="font-mono bg-blue-100 px-2 py-0.5 rounded">
                                                {ex.token}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSelectedExamId(ex.id);
                                                setActiveTab("QUESTIONS");
                                            }}
                                            className="px-3 py-2 bg-slate-200 hover:bg-slate-300 font-bold rounded-lg text-sm cursor-pointer"
                                        >
                                            Kelola Soal
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSelectedExamId(ex.id);
                                                setActiveTab("PROCTOR");
                                            }}
                                            className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-sm cursor-pointer"
                                        >
                                            Pantau Live
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                void handleDeleteExam(
                                                    ex.id,
                                                    ex.title
                                                )
                                            }
                                            className="px-3 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg text-sm cursor-pointer"
                                        >
                                            Hapus
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {activeTab === "QUESTIONS" && (
                    <div className="space-y-6">
                        <div className="bg-white border-2 border-slate-300 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <label className="font-bold text-slate-900">
                                    Pilih Ujian:
                                </label>
                                <select
                                    value={selectedExamId}
                                    onChange={(e) => setSelectedExamId(e.target.value)}
                                    className="px-4 py-2 border-2 border-slate-300 rounded-xl bg-white font-semibold"
                                >
                                    {exams.map((ex) => (
                                        <option key={ex.id} value={ex.id}>
                                            {ex.title}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="bg-white border-2 border-slate-300 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                            <div>
                                <h3 className="text-lg font-extrabold text-slate-900">
                                    Import Soal Sekaligus dari Excel (.xlsx / .csv)
                                </h3>
                                <p className="text-sm text-slate-600">
                                    Kolom wajib: <strong>Pertanyaan</strong>,{" "}
                                    <strong>A</strong>, <strong>B</strong>,{" "}
                                    <strong>C</strong>, <strong>D</strong>,{" "}
                                    <strong>E</strong>, dan <strong>Kunci</strong> (A–E).
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-3">
                                <button
                                    type="button"
                                    onClick={handleDownloadTemplate}
                                    className="px-4 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold rounded-xl cursor-pointer"
                                >
                                    Download Template Excel
                                </button>
                                <label className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl cursor-pointer">
                                    Pilih File Excel
                                    <input
                                        type="file"
                                        accept=".xlsx,.xls,.csv"
                                        onChange={(e) => void handleImportExcel(e)}
                                        className="hidden"
                                    />
                                </label>
                            </div>
                        </div>

                        <div className="grid lg:grid-cols-2 gap-6">
                            <form
                                onSubmit={handleAddQuestion}
                                className="bg-white border-2 border-slate-300 rounded-2xl p-6 space-y-3"
                            >
                                <h2 className="text-xl font-bold text-slate-900">
                                    Tambah Soal Pilihan Ganda
                                </h2>
                                <textarea
                                    required
                                    rows={3}
                                    value={questionText}
                                    onChange={(e) => setQuestionText(e.target.value)}
                                    placeholder="Tulis pertanyaan soal di sini..."
                                    className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-xl"
                                />
                                {(
                                    [
                                        ["A", optA, setOptA],
                                        ["B", optB, setOptB],
                                        ["C", optC, setOptC],
                                        ["D", optD, setOptD],
                                        ["E", optE, setOptE],
                                    ] as const
                                ).map(([label, val, setter]) => (
                                    <div key={label} className="flex items-center gap-2">
                                        <span className="w-8 font-extrabold text-slate-800">
                                            {label}.
                                        </span>
                                        <input
                                            type="text"
                                            required
                                            value={val}
                                            onChange={(e) => setter(e.target.value)}
                                            placeholder={`Jawaban opsi ${label}`}
                                            className="flex-1 px-3 py-2 border-2 border-slate-300 rounded-xl"
                                        />
                                    </div>
                                ))}
                                <div>
                                    <label className="block font-bold text-slate-800 mb-1">
                                        Kunci Jawaban Benar
                                    </label>
                                    <select
                                        value={correctAnswer}
                                        onChange={(e) =>
                                            setCorrectAnswer(e.target.value as OptionKey)
                                        }
                                        className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-xl bg-white font-bold"
                                    >
                                        {(["A", "B", "C", "D", "E"] as const).map((k) => (
                                            <option key={k} value={k}>
                                                Opsi {k}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <button
                                    type="submit"
                                    className="w-full py-3 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-xl cursor-pointer"
                                >
                                    Tambahkan Soal
                                </button>
                            </form>

                            <div className="bg-white border-2 border-slate-300 rounded-2xl p-6 space-y-4 max-h-[600px] overflow-y-auto">
                                <h2 className="text-xl font-bold text-slate-900">
                                    Daftar Soal ({questions.length})
                                </h2>
                                {questions.map((q, idx) => (
                                    <div
                                        key={q.id}
                                        className="p-4 border-2 border-slate-200 rounded-xl"
                                    >
                                        <div className="flex justify-between items-start gap-2 mb-2">
                                            <p className="font-bold text-slate-900">
                                                {idx + 1}. {q.questionText}
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    void handleDeleteQuestion(
                                                        q.id
                                                    )
                                                }
                                                className="px-2.5 py-1 bg-red-100 hover:bg-red-200 text-red-700 font-bold rounded-lg text-xs shrink-0 cursor-pointer"
                                            >
                                                Hapus
                                            </button>
                                        </div>
                                        <div className="text-sm text-slate-700 space-y-1">
                                            {(["A", "B", "C", "D", "E"] as const).map(
                                                (k) => (
                                                    <div
                                                        key={k}
                                                        className={
                                                            q.correctAnswer === k
                                                                ? "font-bold text-emerald-700"
                                                                : ""
                                                        }
                                                    >
                                                        {k}. {q.options[k]}{" "}
                                                        {q.correctAnswer === k ? "(Kunci)" : ""}
                                                    </div>
                                                )
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === "PROCTOR" && (
                    <div className="space-y-6">
                        <div className="bg-white border-2 border-slate-300 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <label className="font-bold text-slate-900">
                                    Ujian Dipantau:
                                </label>
                                <select
                                    value={selectedExamId}
                                    onChange={(e) => setSelectedExamId(e.target.value)}
                                    className="px-4 py-2 border-2 border-slate-300 rounded-xl bg-white font-semibold"
                                >
                                    {exams.map((ex) => (
                                        <option key={ex.id} value={ex.id}>
                                            {ex.title}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="flex flex-wrap gap-3">
                                <button
                                    type="button"
                                    onClick={handleExportScores}
                                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl cursor-pointer"
                                >
                                    Download Rekap Nilai (.xlsx)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => void loadMonitoring(selectedExamId)}
                                    className="px-4 py-2 bg-slate-200 hover:bg-slate-300 font-bold rounded-xl cursor-pointer"
                                >
                                    Refresh Data
                                </button>
                            </div>
                        </div>

                        {selectedExam && (
                            <div className="bg-blue-50 border-2 border-blue-300 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                                <div className="flex flex-wrap items-center gap-4">
                                    <span className="text-lg font-extrabold text-slate-900">
                                        Token Ujian:
                                    </span>
                                    <span className="font-mono text-3xl font-extrabold tracking-widest bg-white border-2 border-blue-500 text-blue-900 px-5 py-2 rounded-xl">
                                        {selectedExam.token}
                                    </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-3">
                                    <button
                                        type="button"
                                        onClick={() => handleRefreshToken(selectedExam.id)}
                                        className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl cursor-pointer"
                                    >
                                        Acak Ulang Token
                                    </button>
                                    <label className="flex items-center gap-2 text-sm font-bold text-slate-800 bg-white px-4 py-2.5 rounded-xl border-2 border-slate-300 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={autoRefreshToken}
                                            onChange={(e) => {
                                                setAutoRefreshToken(e.target.checked);
                                                setTokenCountdown(300);
                                            }}
                                            className="w-4 h-4"
                                        />
                                        <span>
                                            Auto-acak (
                                            {String(Math.floor(tokenCountdown / 60)).padStart(2, "0")}
                                            :
                                            {String(tokenCountdown % 60).padStart(2, "0")}
                                            )
                                        </span>
                                    </label>
                                </div>
                            </div>
                        )}

                        {alerts.length > 0 && (
                            <div className="bg-red-50 border-2 border-red-400 rounded-2xl p-4 space-y-2">
                                <h3 className="font-extrabold text-red-800">
                                    Peringatan Pelanggaran Terbaru (Real-Time)
                                </h3>
                                {alerts.map((a) => (
                                    <div
                                        key={a.id}
                                        className="text-sm font-semibold text-red-900 bg-white border border-red-200 rounded-lg px-3 py-2"
                                    >
                                        <strong>{a.studentName}</strong> — {a.type}:{" "}
                                        {a.description}{" "}
                                        {a.isLocked ? " [OTOMATIS DIKUNCI]" : ""}
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="bg-white border-2 border-slate-300 rounded-2xl overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead className="bg-slate-200 text-slate-900">
                                    <tr>
                                        <th className="p-4 font-bold">Nama Siswa</th>
                                        <th className="p-4 font-bold">Status</th>
                                        <th className="p-4 font-bold">Pelanggaran</th>
                                        <th className="p-4 font-bold">Nilai</th>
                                        <th className="p-4 font-bold">Aksi Pengawas</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {sessions.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={5}
                                                className="p-6 text-center text-slate-500 font-semibold"
                                            >
                                                Belum ada siswa yang memulai ujian ini.
                                            </td>
                                        </tr>
                                    ) : (
                                        sessions.map((s) => {
                                            const displayStatus =
                                                s.liveStatus ?? s.status;
                                            return (
                                                <tr key={s.id}>
                                                    <td className="p-4">
                                                        <div className="font-bold text-slate-900">
                                                            {s.student.fullName}
                                                        </div>
                                                        <div className="text-xs text-slate-600">
                                                            {s.student.username}
                                                            {s.student.class
                                                                ? ` • ${s.student.class.name}`
                                                                : ""}
                                                        </div>
                                                    </td>
                                                    <td className="p-4">
                                                        <span
                                                            className={`px-3 py-1 rounded-lg text-xs font-extrabold ${
                                                                displayStatus === "LOCKED"
                                                                    ? "bg-red-600 text-white"
                                                                    : displayStatus === "FINISHED"
                                                                      ? "bg-blue-700 text-white"
                                                                      : displayStatus === "OFFLINE"
                                                                        ? "bg-slate-400 text-white"
                                                                        : "bg-emerald-600 text-white"
                                                            }`}
                                                        >
                                                            {displayStatus}
                                                        </span>
                                                    </td>
                                                    <td className="p-4 font-bold">
                                                        {s.violationCount}x
                                                    </td>
                                                    <td className="p-4 font-bold">
                                                        {s.score !== null ? s.score : "-"}
                                                    </td>
                                                    <td className="p-4">
                                                        <div className="flex flex-wrap gap-2">
                                                            {s.status === "LOCKED" && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        handleProctorAction(
                                                                            "unlock",
                                                                            s.id
                                                                        )
                                                                    }
                                                                    className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-lg text-sm cursor-pointer"
                                                                >
                                                                    Buka Kunci
                                                                </button>
                                                            )}
                                                            {s.status !== "FINISHED" && (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            handleProctorAction(
                                                                                "reset-login",
                                                                                s.id
                                                                            )
                                                                        }
                                                                        className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold rounded-lg text-sm cursor-pointer"
                                                                    >
                                                                        Reset Login
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            handleProctorAction(
                                                                                "force-submit",
                                                                                s.id
                                                                            )
                                                                        }
                                                                        className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg text-sm cursor-pointer"
                                                                    >
                                                                        Hentikan Paksa
                                                                    </button>
                                                                </>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
