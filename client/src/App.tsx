import type { ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import type { ROLE } from "@cbt/shared";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { SocketProvider } from "./context/SocketContext";
import { LoginPage } from "./pages/auth/LoginPage";
import { AdminDashboardPage } from "./pages/admin/AdminDashboardPage";
import { TeacherDashboardPage } from "./pages/teacher/TeacherDashboardPage";
import { StudentExamPage } from "./pages/student/StudentExamPage";
import {
    AppErrorBoundary,
    ForbiddenPage,
    NotFoundPage,
    ServerErrorPage,
} from "./pages/errors/ErrorPages";

function RoleHomeRedirect() {
    const { user } = useAuth();
    if (!user) return <Navigate to="/login" replace />;
    if (user.role === "ADMIN") return <Navigate to="/admin" replace />;
    if (user.role === "GURU") return <Navigate to="/teacher" replace />;
    return <Navigate to="/student" replace />;
}

function ProtectedRoute({
    allowedRoles,
    children,
}: {
    allowedRoles: ROLE[];
    children: ReactNode;
}) {
    const { user } = useAuth();
    if (!user) return <Navigate to="/login" replace />;
    if (!allowedRoles.includes(user.role)) {
        return <Navigate to="/forbidden" replace />;
    }
    return <>{children}</>;
}

export function App() {
    return (
        <AppErrorBoundary>
            <AuthProvider>
                <SocketProvider>
                    <BrowserRouter>
                        <Routes>
                            <Route path="/" element={<RoleHomeRedirect />} />
                            <Route path="/login" element={<LoginPage />} />
                            <Route
                                path="/admin"
                                element={
                                    <ProtectedRoute allowedRoles={["ADMIN"]}>
                                        <AdminDashboardPage />
                                    </ProtectedRoute>
                                }
                            />
                            <Route
                                path="/teacher"
                                element={
                                    <ProtectedRoute
                                        allowedRoles={["ADMIN", "GURU"]}
                                    >
                                        <TeacherDashboardPage />
                                    </ProtectedRoute>
                                }
                            />
                            <Route
                                path="/student"
                                element={
                                    <ProtectedRoute allowedRoles={["SISWA"]}>
                                        <StudentExamPage />
                                    </ProtectedRoute>
                                }
                            />
                            <Route
                                path="/forbidden"
                                element={<ForbiddenPage />}
                            />
                            <Route
                                path="/server-error"
                                element={<ServerErrorPage />}
                            />
                            <Route path="*" element={<NotFoundPage />} />
                        </Routes>
                    </BrowserRouter>
                </SocketProvider>
            </AuthProvider>
        </AppErrorBoundary>
    );
}

export default App;
