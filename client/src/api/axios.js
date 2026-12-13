import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_URL || "/api";

// Keep short-lived access token strictly in memory (never in localStorage)
let inMemoryAccessToken = null;
let refreshPromise = null;

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

export function getCsrfTokenFromCookie() {
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith("qless_csrf="));
  return match ? decodeURIComponent(match.split("=")[1]) : "";
}

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  if (inMemoryAccessToken) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }

  const method = (config.method || "get").toLowerCase();
  if (["post", "put", "patch", "delete"].includes(method)) {
    const csrfToken = getCsrfTokenFromCookie();
    if (csrfToken) {
      config.headers["x-csrf-token"] = csrfToken;
    }
  }

  return config;
});

const AUTH_SKIP_REFRESH_PATHS = [
  "/auth/login",
  "/auth/staff/login",
  "/auth/admin/login",
  "/auth/register",
  "/auth/refresh",
];

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const url = originalRequest?.url || "";

    const shouldSkip = AUTH_SKIP_REFRESH_PATHS.some((path) => url.includes(path));

    if (status === 401 && originalRequest && !originalRequest._retry && !shouldSkip) {
      originalRequest._retry = true;

      try {
        // Share one refresh call if multiple requests get 401 at the same time
        if (!refreshPromise) {
          refreshPromise = axios
            .post(
              `${API_BASE_URL}/auth/refresh`,
              {},
              {
                withCredentials: true,
                headers: {
                  "x-csrf-token": getCsrfTokenFromCookie(),
                },
              }
            )
            .then((res) => {
              setAccessToken(res.data.accessToken);
              // Let AuthContext know the user/context updated after refresh
              window.dispatchEvent(
                new CustomEvent("qless:token-refreshed", { detail: res.data })
              );
              return res.data.accessToken;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }

        const newToken = await refreshPromise;
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        setAccessToken(null);
        window.dispatchEvent(new Event("qless:logout"));
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default api;
