import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import * as XLSX from "xlsx";
import type { ApiResponse, ROLE } from "@cbt/shared";
import { api } from "../../api/axios";
import { useAuth } from "../../context/AuthContext";

interface ClassItem {
    id: string;
    name: string;
    gradeLevel: string;
}

interface SubjectItem {
    id: string;
    code: string;
    name: string;
}

interface UserItem {
    id: string;
    username: string;
    fullName: string;
    role: ROLE;
    class?: { id: string; name: string } | null;
}

type AdminTab = "CLASSES" | "SUBJECTS" | "USERS";

export function AdminDashboardPage() {
    const { user, logout } = useAuth();
    const [activeTab, setActiveTab] = useState<AdminTab>("CLASSES");

    const [classes, setClasses] = useState<ClassItem[]>([]);
    const [subjects, setSubjects] = useState<SubjectItem[]>([]);
    const [users, setUsers] = useState<UserItem[]>([]);
    const [feedback, setFeedback] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    // Form states
    const [className, setClassName] = useState("");
    const [gradeLevel, setGradeLevel] = useState("");

    const [subjectCode, setSubjectCode] = useState("");
    const [subjectName, setSubjectName] = useState("");

    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [fullName, setFullName] = useState("");
    const [role, setRole] = useState<ROLE>("SISWA");
    const [classId, setClassId] = useState("");

    const loadAll = async () => {
        try {
            const [cRes, sRes, uRes] = await Promise.all([
                api.get<ApiResponse<ClassItem[]>>("/master/class"),
                api.get<ApiResponse<SubjectItem[]>>("/master/subject"),
                api.get<ApiResponse<UserItem[]>>("/master/user"),
            ]);
            setClasses(cRes.data.data ?? []);
            setSubjects(sRes.data.data ?? []);
            setUsers(uRes.data.data ?? []);
        } catch {
            setErrorMsg("Gagal memuat data master.");
        }
    };

    useEffect(() => {
        void loadAll();
    }, []);

    const showSuccess = (msg: string) => {
        setErrorMsg(null);
        setFeedback(msg);
    };

    const showError = (err: unknown, fallback: string) => {
        setFeedback(null);
        const msg =
            (err as { response?: { data?: { message?: string } } })?.response?.data
                ?.message || fallback;
        setErrorMsg(msg);
    };

    const handleCreateClass = async (e: FormEvent) => {
        e.preventDefault();
        try {
            await api.post("/master/class", { name: className, gradeLevel });
            setClassName("");
            setGradeLevel("");
            showSuccess("Kelas baru berhasil ditambahkan.");
            await loadAll();
        } catch (err) {
            showError(err, "Gagal menambah kelas.");
        }
    };

    const handleCreateSubject = async (e: FormEvent) => {
        e.preventDefault();
        try {
            await api.post("/master/subject", {
                code: subjectCode,
                name: subjectName,
            });
            setSubjectCode("");
            setSubjectName("");
            showSuccess("Mata pelajaran baru berhasil ditambahkan.");
            await loadAll();
        } catch (err) {
            showError(err, "Gagal menambah mata pelajaran.");
        }
    };

    const handleCreateUser = async (e: FormEvent) => {
        e.preventDefault();
        try {
            await api.post("/master/user", {
                username,
                password,
                fullName,
                role,
                ...(role === "SISWA" && classId ? { classId } : {}),
            });
            setUsername("");
            setPassword("");
            setFullName("");
            setClassId("");
            showSuccess("Akun pengguna berhasil dibuat.");
            await loadAll();
        } catch (err) {
            showError(err, "Gagal membuat akun pengguna.");
        }
    };

    const downloadExcelTemplate = (
        rows: Record<string, string>[],
        sheetName: string,
        fileName: string
    ) => {
        const ws = XLSX.utils.json_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, sheetName);
        XLSX.writeFile(wb, fileName);
    };

    const parseExcelRows = async (file: File) => {
        const buffer = await file.arrayBuffer();
        const wb = XLSX.read(buffer, { type: "array" });
        const sheetName = wb.SheetNames[0];
        if (!sheetName || !wb.Sheets[sheetName]) {
            throw new Error("File Excel kosong atau tidak terbaca.");
        }
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
            wb.Sheets[sheetName]
        );
        if (rows.length === 0) {
            throw new Error("Tidak ada baris data di dalam file Excel.");
        }
        return rows;
    };

    const handleImportClasses = async (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        try {
            const rows = await parseExcelRows(file);
            const classesPayload = rows.map((r, idx) => {
                const name = String(r["NamaKelas"] ?? "").trim();
                const gradeLevel = String(r["Tingkat"] ?? "").trim();
                if (!name || !gradeLevel) {
                    throw new Error(
                        `Baris ${idx + 2}: Kolom NamaKelas dan Tingkat wajib diisi.`
                    );
                }
                return { name, gradeLevel };
            });
            const res = await api.post<ApiResponse<{ count: number }>>(
                "/master/class/bulk",
                { classes: classesPayload }
            );
            showSuccess(
                res.data.message || "Data kelas berhasil diimport dari Excel."
            );
            await loadAll();
        } catch (err) {
            showError(
                err,
                err instanceof Error ? err.message : "Gagal import kelas."
            );
        }
    };

    const handleImportSubjects = async (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        try {
            const rows = await parseExcelRows(file);
            const subjectsPayload = rows.map((r, idx) => {
                const code = String(r["Kode"] ?? "").trim().toUpperCase();
                const name = String(r["NamaMapel"] ?? "").trim();
                if (!code || !name) {
                    throw new Error(
                        `Baris ${idx + 2}: Kolom Kode dan NamaMapel wajib diisi.`
                    );
                }
                return { code, name };
            });
            const res = await api.post<ApiResponse<{ count: number }>>(
                "/master/subject/bulk",
                { subjects: subjectsPayload }
            );
            showSuccess(
                res.data.message || "Mata pelajaran berhasil diimport dari Excel."
            );
            await loadAll();
        } catch (err) {
            showError(
                err,
                err instanceof Error ? err.message : "Gagal import mapel."
            );
        }
    };

    const handleImportUsers = async (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        try {
            const rows = await parseExcelRows(file);
            const validRoles: ROLE[] = ["ADMIN", "GURU", "SISWA"];
            const usersPayload = rows.map((r, idx) => {
                const rowNum = idx + 2;
                const usernameVal = String(r["Username"] ?? "").trim();
                const passwordVal = String(r["Password"] ?? "").trim();
                const fullNameVal = String(r["NamaLengkap"] ?? "").trim();
                const roleVal = String(r["Role"] ?? "SISWA")
                    .trim()
                    .toUpperCase() as ROLE;
                const classNameVal = String(r["Kelas"] ?? "").trim();

                if (!usernameVal || usernameVal.length < 3) {
                    throw new Error(
                        `Baris ${rowNum}: Username minimal 3 karakter.`
                    );
                }
                if (!passwordVal || passwordVal.length < 6) {
                    throw new Error(
                        `Baris ${rowNum}: Password minimal 6 karakter.`
                    );
                }
                if (!fullNameVal) {
                    throw new Error(
                        `Baris ${rowNum}: Kolom NamaLengkap wajib diisi.`
                    );
                }
                if (!validRoles.includes(roleVal)) {
                    throw new Error(
                        `Baris ${rowNum}: Kolom Role harus ADMIN, GURU, atau SISWA.`
                    );
                }
                return {
                    username: usernameVal,
                    password: passwordVal,
                    fullName: fullNameVal,
                    role: roleVal,
                    ...(classNameVal ? { className: classNameVal } : {}),
                };
            });
            const res = await api.post<ApiResponse<{ count: number }>>(
                "/master/user/bulk",
                { users: usersPayload }
            );
            showSuccess(
                res.data.message || "Akun pengguna berhasil diimport dari Excel."
            );
            await loadAll();
        } catch (err) {
            showError(
                err,
                err instanceof Error ? err.message : "Gagal import pengguna."
            );
        }
    };

    return (
        <div className="min-h-screen bg-slate-100">
            <header className="bg-white border-b-2 border-slate-300 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold text-slate-900">
                        Panel Admin Sekolah
                    </h1>
                    <p className="text-sm text-slate-600">
                        Masuk sebagai: <strong>{user?.fullName}</strong> ({user?.role})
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

            <main className="max-w-5xl mx-auto p-6">
                <div className="flex flex-wrap gap-3 mb-6">
                    {(
                        [
                            { id: "CLASSES", label: "1. Data Kelas" },
                            { id: "SUBJECTS", label: "2. Mata Pelajaran" },
                            { id: "USERS", label: "3. Akun Pengguna" },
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

                {activeTab === "CLASSES" && (
                    <div className="space-y-6">
                        <div className="bg-white border-2 border-slate-300 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                            <div>
                                <h3 className="text-lg font-extrabold text-slate-900">
                                    Import Data Kelas dari Excel
                                </h3>
                                <p className="text-sm text-slate-600">
                                    Kolom wajib: <strong>NamaKelas</strong> dan{" "}
                                    <strong>Tingkat</strong>.
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-3">
                                <button
                                    type="button"
                                    onClick={() =>
                                        downloadExcelTemplate(
                                            [{ NamaKelas: "XII RPL 2", Tingkat: "XII" }],
                                            "Template Kelas",
                                            "template_kelas_cbt.xlsx"
                                        )
                                    }
                                    className="px-4 py-2.5 bg-slate-200 hover:bg-slate-300 font-bold rounded-xl cursor-pointer"
                                >
                                    Download Template
                                </button>
                                <label className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl cursor-pointer">
                                    Import Excel
                                    <input
                                        type="file"
                                        accept=".xlsx,.xls,.csv"
                                        onChange={(e) => void handleImportClasses(e)}
                                        className="hidden"
                                    />
                                </label>
                            </div>
                        </div>

                        <div className="grid md:grid-cols-2 gap-6">
                        <form
                            onSubmit={handleCreateClass}
                            className="bg-white border-2 border-slate-300 rounded-2xl p-6 space-y-4 h-fit"
                        >
                            <h2 className="text-xl font-bold text-slate-900">
                                Tambah Kelas Baru
                            </h2>
                            <div>
                                <label className="block font-bold text-slate-800 mb-1">
                                    Nama Kelas
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={className}
                                    onChange={(e) => setClassName(e.target.value)}
                                    placeholder="Contoh: XII RPL 1"
                                    className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-xl"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-slate-800 mb-1">
                                    Tingkat
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={gradeLevel}
                                    onChange={(e) => setGradeLevel(e.target.value)}
                                    placeholder="Contoh: XII"
                                    className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-xl"
                                />
                            </div>
                            <button
                                type="submit"
                                className="w-full py-3 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-xl cursor-pointer"
                            >
                                Simpan Kelas
                            </button>
                        </form>

                        <div className="bg-white border-2 border-slate-300 rounded-2xl p-6">
                            <h2 className="text-xl font-bold text-slate-900 mb-4">
                                Daftar Kelas ({classes.length})
                            </h2>
                            <ul className="divide-y divide-slate-200">
                                {classes.map((c) => (
                                    <li
                                        key={c.id}
                                        className="py-3 flex justify-between items-center text-base"
                                    >
                                        <span className="font-bold text-slate-900">
                                            {c.name}
                                        </span>
                                        <span className="px-3 py-1 bg-slate-200 rounded-lg text-sm font-semibold">
                                            Tingkat {c.gradeLevel}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                        </div>
                    </div>
                )}

                {activeTab === "SUBJECTS" && (
                    <div className="space-y-6">
                        <div className="bg-white border-2 border-slate-300 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                            <div>
                                <h3 className="text-lg font-extrabold text-slate-900">
                                    Import Mata Pelajaran dari Excel
                                </h3>
                                <p className="text-sm text-slate-600">
                                    Kolom wajib: <strong>Kode</strong> dan{" "}
                                    <strong>NamaMapel</strong>.
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-3">
                                <button
                                    type="button"
                                    onClick={() =>
                                        downloadExcelTemplate(
                                            [{ Kode: "BDATA", NamaMapel: "Basis Data" }],
                                            "Template Mapel",
                                            "template_mapel_cbt.xlsx"
                                        )
                                    }
                                    className="px-4 py-2.5 bg-slate-200 hover:bg-slate-300 font-bold rounded-xl cursor-pointer"
                                >
                                    Download Template
                                </button>
                                <label className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl cursor-pointer">
                                    Import Excel
                                    <input
                                        type="file"
                                        accept=".xlsx,.xls,.csv"
                                        onChange={(e) => void handleImportSubjects(e)}
                                        className="hidden"
                                    />
                                </label>
                            </div>
                        </div>

                        <div className="grid md:grid-cols-2 gap-6">
                        <form
                            onSubmit={handleCreateSubject}
                            className="bg-white border-2 border-slate-300 rounded-2xl p-6 space-y-4 h-fit"
                        >
                            <h2 className="text-xl font-bold text-slate-900">
                                Tambah Mata Pelajaran
                            </h2>
                            <div>
                                <label className="block font-bold text-slate-800 mb-1">
                                    Kode Mapel
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={subjectCode}
                                    onChange={(e) => setSubjectCode(e.target.value)}
                                    placeholder="Contoh: PWEB"
                                    className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-xl"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-slate-800 mb-1">
                                    Nama Mapel
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={subjectName}
                                    onChange={(e) => setSubjectName(e.target.value)}
                                    placeholder="Contoh: Pemrograman Web"
                                    className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-xl"
                                />
                            </div>
                            <button
                                type="submit"
                                className="w-full py-3 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-xl cursor-pointer"
                            >
                                Simpan Mata Pelajaran
                            </button>
                        </form>

                        <div className="bg-white border-2 border-slate-300 rounded-2xl p-6">
                            <h2 className="text-xl font-bold text-slate-900 mb-4">
                                Daftar Mata Pelajaran ({subjects.length})
                            </h2>
                            <ul className="divide-y divide-slate-200">
                                {subjects.map((s) => (
                                    <li key={s.id} className="py-3">
                                        <div className="font-bold text-slate-900">
                                            {s.code} — {s.name}
                                        </div>
                                        <div className="text-xs text-slate-500 font-mono mt-0.5">
                                            ID: {s.id}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </div>
                        </div>
                    </div>
                )}

                {activeTab === "USERS" && (
                    <div className="space-y-6">
                        <div className="bg-white border-2 border-slate-300 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                            <div>
                                <h3 className="text-lg font-extrabold text-slate-900">
                                    Import Akun Pengguna dari Excel
                                </h3>
                                <p className="text-sm text-slate-600">
                                    Kolom wajib: <strong>Username</strong>,{" "}
                                    <strong>Password</strong>,{" "}
                                    <strong>NamaLengkap</strong>,{" "}
                                    <strong>Role</strong> (SISWA/GURU/ADMIN),{" "}
                                    <strong>Kelas</strong> (opsional, cocokkan nama kelas).
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-3">
                                <button
                                    type="button"
                                    onClick={() =>
                                        downloadExcelTemplate(
                                            [
                                                {
                                                    Username: "20241071055",
                                                    Password: "password123",
                                                    NamaLengkap: "Budi Santoso",
                                                    Role: "SISWA",
                                                    Kelas: "XII RPL 1",
                                                },
                                            ],
                                            "Template Pengguna",
                                            "template_pengguna_cbt.xlsx"
                                        )
                                    }
                                    className="px-4 py-2.5 bg-slate-200 hover:bg-slate-300 font-bold rounded-xl cursor-pointer"
                                >
                                    Download Template
                                </button>
                                <label className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl cursor-pointer">
                                    Import Excel
                                    <input
                                        type="file"
                                        accept=".xlsx,.xls,.csv"
                                        onChange={(e) => void handleImportUsers(e)}
                                        className="hidden"
                                    />
                                </label>
                            </div>
                        </div>

                        <div className="grid md:grid-cols-2 gap-6">
                        <form
                            onSubmit={handleCreateUser}
                            className="bg-white border-2 border-slate-300 rounded-2xl p-6 space-y-4 h-fit"
                        >
                            <h2 className="text-xl font-bold text-slate-900">
                                Tambah Akun Pengguna
                            </h2>
                            <div>
                                <label className="block font-bold text-slate-800 mb-1">
                                    Username (NIS / NIP)
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-xl"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-slate-800 mb-1">
                                    Password Awal (min. 6 karakter)
                                </label>
                                <input
                                    type="password"
                                    required
                                    minLength={6}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-xl"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-slate-800 mb-1">
                                    Nama Lengkap
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={fullName}
                                    onChange={(e) => setFullName(e.target.value)}
                                    className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-xl"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-slate-800 mb-1">
                                    Peran (Role)
                                </label>
                                <select
                                    value={role}
                                    onChange={(e) => setRole(e.target.value as ROLE)}
                                    className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-xl bg-white"
                                >
                                    <option value="SISWA">SISWA</option>
                                    <option value="GURU">GURU</option>
                                    <option value="ADMIN">ADMIN</option>
                                </select>
                            </div>
                            {role === "SISWA" && (
                                <div>
                                    <label className="block font-bold text-slate-800 mb-1">
                                        Pilih Kelas
                                    </label>
                                    <select
                                        value={classId}
                                        onChange={(e) => setClassId(e.target.value)}
                                        className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-xl bg-white"
                                    >
                                        <option value="">-- Tanpa Kelas --</option>
                                        {classes.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                            <button
                                type="submit"
                                className="w-full py-3 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-xl cursor-pointer"
                            >
                                Buat Akun
                            </button>
                        </form>

                        <div className="bg-white border-2 border-slate-300 rounded-2xl p-6">
                            <h2 className="text-xl font-bold text-slate-900 mb-4">
                                Daftar Pengguna ({users.length})
                            </h2>
                            <ul className="divide-y divide-slate-200 max-h-[500px] overflow-y-auto">
                                {users.map((u) => (
                                    <li
                                        key={u.id}
                                        className="py-3 flex justify-between items-center gap-2"
                                    >
                                        <div>
                                            <div className="font-bold text-slate-900">
                                                {u.fullName}
                                            </div>
                                            <div className="text-sm text-slate-600">
                                                {u.username}
                                                {u.class ? ` • ${u.class.name}` : ""}
                                            </div>
                                        </div>
                                        <span className="px-3 py-1 bg-slate-200 rounded-lg text-xs font-bold">
                                            {u.role}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
