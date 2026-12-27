import axios from "axios";

const API_BASE_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";

export const api = axios.create({
    baseURL: API_BASE_URL,
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem("cbt_token");
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;
        const code = error.response?.data?.code;

        if (status === 401 && code === "SESSION_REPLACED") {
            localStorage.removeItem("cbt_token");
            localStorage.removeItem("cbt_user");
            if (window.location.pathname !== "/login") {
                window.location.href = "/login?reason=session_replaced";
            }
        }
        return Promise.reject(error);
    }
);
