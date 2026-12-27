import {
    createContext,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from "react";
import { io, type Socket } from "socket.io-client";
import type { ClientToServerEvents, ServerToClientEvents } from "@cbt/shared";
import { useAuth } from "./AuthContext";

export type TypedClientSocket = Socket<
    ServerToClientEvents,
    ClientToServerEvents
>;

interface SocketContextValue {
    socket: TypedClientSocket | null;
    isConnected: boolean;
}

const SocketContext = createContext<SocketContextValue | null>(null);

const SOCKET_URL =
    import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";

export function SocketProvider({ children }: { children: ReactNode }) {
    const { token, logout } = useAuth();
    const [socket, setSocket] = useState<TypedClientSocket | null>(null);
    const [isConnected, setIsConnected] = useState(false);

    useEffect(() => {
        if (!token) {
            setSocket(null);
            setIsConnected(false);
            return;
        }

        const instance: TypedClientSocket = io(SOCKET_URL, {
            auth: { token },
        });

        instance.on("connect", () => setIsConnected(true));
        instance.on("disconnect", () => setIsConnected(false));
        instance.on("connect_error", (err) => {
            if (err.message === "SESSION_REPLACED") {
                logout();
                window.location.href = "/login?reason=session_replaced";
            }
        });

        setSocket(instance);

        return () => {
            instance.disconnect();
        };
    }, [token]);

    return (
        <SocketContext.Provider value={{ socket, isConnected }}>
            {children}
        </SocketContext.Provider>
    );
}

export function useSocket(): SocketContextValue {
    const ctx = useContext(SocketContext);
    if (!ctx) {
        throw new Error("useSocket harus dipakai di dalam SocketProvider");
    }
    return ctx;
}
