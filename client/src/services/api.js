import axios from "axios";

export const sessionExpiredEvent = "sweety:session-expired";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  withCredentials: true,
  timeout: 12000,
});

api.interceptors.request.use((config) => {
  if (["post", "patch", "delete"].includes(config.method))
    config.headers.set("X-Sweety-Request", "1");
  return config;
});

api.interceptors.response.use(
  (response) => response.data?.data,
  (error) => {
    if (
      error.response?.data?.error?.code === "AUTH_REQUIRED" &&
      error.config?.url !== "/auth/me"
    ) {
      window.dispatchEvent(new Event(sessionExpiredEvent));
    }
    return Promise.reject(error);
  },
);

export const authApi = {
  me: (signal) => api.get("/auth/me", { signal }),
  login: (values) => api.post("/auth/login", values),
  register: (values) => api.post("/auth/register", values),
  logout: () => api.post("/auth/logout"),
};

export const readingsApi = {
  list: (params, signal) => api.get("/readings", { params, signal }),
  create: (values) => api.post("/readings", values),
  edit: (id, values) => api.patch(`/readings/${id}`, values),
  remove: (id) => api.delete(`/readings/${id}`),
};

export const reportsApi = {
  get: (kind, date, signal, patientId) =>
    api.get(`/reports/${kind}`, { params: { date, patientId }, signal }),
  trend: (month, signal, patientId) =>
    api.get("/reports/trends", { params: { month, patientId }, signal }),
};

export const careApi = {
  list: (signal) => api.get("/care/assignments", { signal }),
  grant: (doctorEmail) => api.post("/care/assignments", { doctorEmail }),
  revoke: (doctorId) => api.delete(`/care/assignments/${doctorId}`),
};

export function apiError(error) {
  return (
    error.response?.data?.error ?? {
      message: "Couldn’t connect to Sweety. Please try again.",
    }
  );
}
