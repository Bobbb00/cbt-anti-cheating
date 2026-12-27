import { useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export function LoginPage() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const isSessionReplaced =
        searchParams.get("reason") === "session_replaced";

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setErrorMessage(null);
        setIsSubmitting(true);

        try {
            const loggedUser = await login({
                username: username.trim(),
                password,
            });

            if (loggedUser.role === "ADMIN") {
                navigate("/admin");
            } else if (loggedUser.role === "GURU") {
                navigate("/teacher");
            } else {
                navigate("/student");
            }
        } catch (err: unknown) {
            const msg =
                (err as { response?: { data?: { message?: string } } })?.response
                    ?.data?.message || "Username atau password salah";
            setErrorMessage(msg);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-white border-2 border-slate-300 rounded-2xl shadow-lg p-8">
                <div className="text-center mb-6">
                    <h1 className="text-2xl font-extrabold text-slate-900">
                        Sistem Ujian Sekolah (CBT)
                    </h1>
                    <p className="text-base text-slate-600 mt-1">
                        Silakan masuk menggunakan NIS / NIP dan password Anda
                    </p>
                </div>

                {isSessionReplaced && (
                    <div className="mb-5 p-4 rounded-xl bg-amber-100 border-2 border-amber-400 text-amber-950 text-sm font-semibold">
                        Sesi Anda keluar otomatis karena akun ini login di
                        komputer lain atau baru di-reset oleh Pengawas.
                    </div>
                )}

                {errorMessage && (
                    <div className="mb-5 p-4 rounded-xl bg-red-100 border-2 border-red-400 text-red-900 text-sm font-semibold">
                        {errorMessage}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                        <label
                            htmlFor="username"
                            className="block text-base font-bold text-slate-800 mb-1.5"
                        >
                            Username (NIS / NIP)
                        </label>
                        <input
                            id="username"
                            type="text"
                            required
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="Contoh: 20241071054"
                            className="w-full px-4 py-3 text-base border-2 border-slate-300 rounded-xl focus:outline-none focus:border-blue-600"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="password"
                            className="block text-base font-bold text-slate-800 mb-1.5"
                        >
                            Password
                        </label>
                        <div className="relative">
                            <input
                                id="password"
                                type={showPassword ? "text" : "password"}
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Masukkan password"
                                className="w-full px-4 py-3 pr-24 text-base border-2 border-slate-300 rounded-xl focus:outline-none focus:border-blue-600"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((prev) => !prev)}
                                className="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1.5 text-sm font-bold text-slate-700 bg-slate-200 rounded-lg hover:bg-slate-300 cursor-pointer"
                            >
                                {showPassword ? "Sembunyi" : "Lihat"}
                            </button>
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full py-3.5 px-6 bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white text-lg font-bold rounded-xl transition cursor-pointer"
                    >
                        {isSubmitting ? "Sedang Masuk..." : "Masuk ke Sistem"}
                    </button>
                </form>
            </div>
        </div>
    );
}
