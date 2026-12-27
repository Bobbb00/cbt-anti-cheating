import { createContext, useContext, useState, type ReactNode } from "react";
import type {
    ApiResponse,
    LoginRequest,
    LoginResponse,
    UserSummary,
} from "@cbt/shared";
import { api } from "../api/axios";

interface AuthContextValue {
    user: UserSummary | null;
    token: string | null;
    login: (payload: LoginRequest) => Promise<UserSummary>;
    logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredUser(): UserSummary | null {
    const raw = localStorage.getItem("cbt_user");
    if (!raw) return null;
    try {
        return JSON.parse(raw) as UserSummary;
    } catch {
        return null;
    }
}

export function AuthProvider({ children }: { children: ReactNode }) {
    const [token, setToken] = useState<string | null>(() =>
        localStorage.getItem("cbt_token")
    );
    const [user, setUser] = useState<UserSummary | null>(() => readStoredUser());

    const login = async (payload: LoginRequest): Promise<UserSummary> => {
        const res = await api.post<ApiResponse<LoginResponse>>(
            "/auth/login",
            payload
        );
        const data = res.data.data;
        if (!data) {
            throw new Error(res.data.message || "Login gagal");
        }

        localStorage.setItem("cbt_token", data.token);
        localStorage.setItem("cbt_user", JSON.stringify(data.user));
        setToken(data.token);
        setUser(data.user);
        return data.user;
    };

    const logout = () => {
        localStorage.removeItem("cbt_token");
        localStorage.removeItem("cbt_user");
        setToken(null);
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, token, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth(): AuthContextValue {
    const ctx = useContext(AuthContext);
    if (!ctx) {
        throw new Error("useAuth harus dipakai di dalam AuthProvider");
    }
    return ctx;
}
