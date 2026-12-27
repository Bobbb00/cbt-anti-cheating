import { Component, type ErrorInfo, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

function useHomeRoute() {
    const { user } = useAuth();
    if (!user) return "/login";
    if (user.role === "ADMIN") return "/admin";
    if (user.role === "GURU") return "/teacher";
    return "/student";
}

export function ForbiddenPage() {
    const navigate = useNavigate();
    const homeRoute = useHomeRoute();

    return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
            <div className="bg-white border-2 border-red-300 rounded-2xl max-w-md w-full p-8 text-center shadow-lg">
                <div className="text-5xl font-extrabold text-red-600 mb-3">
                    403
                </div>
                <h1 className="text-2xl font-extrabold text-slate-900 mb-2">
                    Akses Ditolak
                </h1>
                <p className="text-base text-slate-600 mb-6">
                    Maaf, akun Anda tidak memiliki izin untuk membuka halaman
                    ini.
                </p>
                <button
                    type="button"
                    onClick={() => navigate(homeRoute, { replace: true })}
                    className="w-full py-3 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-xl cursor-pointer"
                >
                    Kembali ke Halaman Saya
                </button>
            </div>
        </div>
    );
}

export function NotFoundPage() {
    const navigate = useNavigate();
    const homeRoute = useHomeRoute();

    return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
            <div className="bg-white border-2 border-slate-300 rounded-2xl max-w-md w-full p-8 text-center shadow-lg">
                <div className="text-5xl font-extrabold text-slate-800 mb-3">
                    404
                </div>
                <h1 className="text-2xl font-extrabold text-slate-900 mb-2">
                    Halaman Tidak Ditemukan
                </h1>
                <p className="text-base text-slate-600 mb-6">
                    Alamat halaman yang Anda buka tidak tersedia atau sudah
                    dipindahkan.
                </p>
                <button
                    type="button"
                    onClick={() => navigate(homeRoute, { replace: true })}
                    className="w-full py-3 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-xl cursor-pointer"
                >
                    Kembali ke Beranda
                </button>
            </div>
        </div>
    );
}

export function ServerErrorPage() {
    return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
            <div className="bg-white border-2 border-amber-400 rounded-2xl max-w-md w-full p-8 text-center shadow-lg">
                <div className="text-5xl font-extrabold text-amber-600 mb-3">
                    500
                </div>
                <h1 className="text-2xl font-extrabold text-slate-900 mb-2">
                    Terjadi Gangguan Sistem
                </h1>
                <p className="text-base text-slate-600 mb-6">
                    Jangan khawatir, jawaban ujian yang sudah Anda pilih tetap
                    tersimpan aman di browser. Silakan muat ulang halaman ini.
                </p>
                <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="w-full py-3 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-xl cursor-pointer"
                >
                    Muat Ulang Halaman
                </button>
            </div>
        </div>
    );
}

interface ErrorBoundaryState {
    hasError: boolean;
}

export class AppErrorBoundary extends Component<
    { children: ReactNode },
    ErrorBoundaryState
> {
    state: ErrorBoundaryState = { hasError: false };

    static getDerivedStateFromError(): ErrorBoundaryState {
        return { hasError: true };
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error("Unhandled UI Error:", error, info);
    }

    render() {
        if (this.state.hasError) {
            return <ServerErrorPage />;
        }
        return this.props.children;
    }
}
