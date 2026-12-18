/* AuthContext.jsx - Poori app ko batata hai "kaun logged in hai" (owner: Member 1).

   import { useAuth } from "../../context/AuthContext.jsx";
   const { user, loading, login, logout } = useAuth();
   if (user?.role === "seller") ...

   Token cookie mein hai (httpOnly) - JavaScript use parh nahi sakta, is liye har refresh par /auth/me poochte hain.
*/
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api from "../lib/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get("/auth/me");
      setUser(data.user || null);
      return data.user || null;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // Kisi bhi API call par 401 aaye (cookie expire) to user ko logged-out kar do
  useEffect(() => {
    const onUnauthorized = () => setUser(null);
    window.addEventListener("wp:unauthorized", onUnauthorized);
    return () => window.removeEventListener("wp:unauthorized", onUnauthorized);
  }, []);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post("/auth/login", { email, password });
    setUser(data.user);
    return data.user;
  }, []);

  const adminLogin = useCallback(async (email, password) => {
    const { data } = await api.post("/admin/auth/login", { email, password });
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (form) => {
    const { data } = await api.post("/auth/register", form);
    setUser(data.user);
    return data.user;
  }, []);

  const googleLogin = useCallback(async (credential) => {
    const { data } = await api.post("/auth/google", { credential });
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try { await api.post("/auth/logout"); } catch { /* cookie server par saaf na bhi ho to bhi UI logout */ }
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, setUser, loading, refresh, login, adminLogin, register, googleLogin, logout }),
    [user, loading, refresh, login, adminLogin, register, googleLogin, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

/* ?next=/cart jaisa redirect sirf apni site ke andar (open redirect se bachao) */
export function safeNext(next, fallback = "/") {
  const s = String(next || "");
  return /^\/(?!\/)[A-Za-z0-9/_\-?=&.#%]*$/.test(s) && !s.startsWith("/admin") ? s : fallback;
}

export function homeFor(user) {
  if (!user) return "/";
  if (user.role === "admin") return "/admin";
  if (user.role === "seller") return "/seller/dashboard";
  return "/";
}
