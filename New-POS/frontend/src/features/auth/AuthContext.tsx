import React, { createContext, useContext, useEffect, useState } from "react";
import { api } from "../../services/api";
import type { AuthUser, UserRole } from "../../types/pos.types";

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<AuthUser>;
  logout: () => void;
  hasRole: (...roles: UserRole[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const raw = localStorage.getItem("pos_user");
    return raw ? JSON.parse(raw) : null;
  });
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem("pos_token"),
  );
  const [loading, setLoading] = useState<boolean>(
    !!localStorage.getItem("pos_token"),
  );

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get<AuthUser>("/auth/me")
      .then((res) => {
        setUser(res.data);
        localStorage.setItem("pos_user", JSON.stringify(res.data));
      })
      .catch(() => {
        setUser(null);
        setToken(null);
        localStorage.removeItem("pos_token");
        localStorage.removeItem("pos_user");
      })
      .finally(() => setLoading(false));
  }, [token]);

  const login = async (
    username: string,
    password: string,
  ): Promise<AuthUser> => {
    const res = await api.post<{ token: string; user: AuthUser }>(
      "/auth/login",
      {
        username,
        password,
      },
    );
    localStorage.setItem("pos_token", res.data.token);
    localStorage.setItem("pos_user", JSON.stringify(res.data.user));
    setToken(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = () => {
    localStorage.removeItem("pos_token");
    localStorage.removeItem("pos_user");
    setToken(null);
    setUser(null);
  };

  const hasRole = (...roles: UserRole[]) => !!user && roles.includes(user.role);

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, logout, hasRole }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};

export const ROLE_LABELS: Record<UserRole, string> = {
  superadmin: "เจ้าของร้าน (Superadmin)",
  admin2: "ผู้จัดการร้าน (Admin2)",
  admin1: "พนักงานร้าน (Admin1)",
  user: "ลูกค้า (User)",
};
