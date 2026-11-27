import axios from "axios";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:5150";

export const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("pos_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (
      err.response?.status === 401 &&
      !window.location.pathname.startsWith("/customer-display") &&
      window.location.pathname !== "/login"
    ) {
      localStorage.removeItem("pos_token");
      localStorage.removeItem("pos_user");
    }
    return Promise.reject(err);
  },
);

export const formatTHB = (amount?: number | null): string =>
  new Intl.NumberFormat("th-TH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount ?? 0));

export const formatBaht = (amount?: number | null): string =>
  `฿${formatTHB(amount)}`;

export const roleLabel = (role: string): string => {
  switch (role) {
    case "superadmin":
      return "เจ้าของร้าน (Superadmin)";
    case "admin2":
      return "ผู้จัดการร้าน (Admin2)";
    case "admin1":
      return "พนักงานร้าน (Admin1)";
    case "user":
      return "ลูกค้า (User)";
    default:
      return role;
  }
};
