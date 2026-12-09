import React, {
  createContext,
  useContext,
  useRef,
  useState,
  useEffect,
} from "react";
import { ApiError, request, resetCsrf } from "../services/apiClient";
export interface User {
  id: string;
  username: string;
  displayName: string;
  role: "ADMIN" | "READER";
  mustChangePassword: boolean;
}
interface AuthContextValue {
  user: User | null;
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
  login: (u: string, p: string) => Promise<void>;
  logout: () => Promise<void>;
}
const Context = createContext<AuthContextValue | null>(null);
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const generation = useRef(0),
    requestSequence = useRef(0),
    pending = useRef<AbortController | null>(null);
  const invalidate = () => {
    generation.current += 1;
    pending.current?.abort();
    pending.current = null;
    return generation.current;
  };
  const refresh = async () => {
    const epoch = generation.current,
      sequence = ++requestSequence.current;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    const current = () =>
      generation.current === epoch &&
      requestSequence.current === sequence &&
      !controller.signal.aborted;
    try {
      const next = await request<User>("/auth/me", {
        signal: controller.signal,
      });
      if (current()) {
        setUser(next);
        setError("");
      }
    } catch (e) {
      if (current()) {
        setUser(null);
        if (!(e instanceof ApiError)) setError("서버에 연결할 수 없습니다.");
      }
    } finally {
      if (current()) setLoading(false);
    }
  };
  useEffect(() => {
    refresh();
    const expire = () => {
      invalidate();
      setUser(null);
      setLoading(false);
      resetCsrf();
      try {
        sessionStorage.removeItem("archdeck-active");
      } catch {
        /* In-memory state is already cleared. */
      }
    };
    const storage = (event: StorageEvent) => {
      if (event.key === "archdeck-auth-event") expire();
    };
    const visibility = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) {
        invalidate();
        setUser(null);
        setLoading(true);
        refresh();
      }
    };
    window.addEventListener("archdeck-session-expired", expire);
    window.addEventListener("storage", storage);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pageshow", restore);
    return () => {
      invalidate();
      window.removeEventListener("archdeck-session-expired", expire);
      window.removeEventListener("storage", storage);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  const login = async (username: string, password: string) => {
    const epoch = invalidate();
    resetCsrf();
    await request("/auth/login", {
      method: "POST",
      body: new URLSearchParams({ username, password }),
    });
    if (epoch !== generation.current) return;
    resetCsrf();
    await refresh();
  };
  const logout = async () => {
    const epoch = invalidate();
    await request("/auth/logout", { method: "POST" });
    if (epoch !== generation.current) return;
    invalidate();
    setUser(null);
    setLoading(false);
    resetCsrf();
    try {
      localStorage.setItem("archdeck-auth-event", Date.now().toString());
    } catch {
      /* The server session and memory are already cleared. */
    }
  };
  return (
    <Context.Provider value={{ user, loading, error, refresh, login, logout }}>
      {children}
    </Context.Provider>
  );
}
export function useAuth() {
  const value = useContext(Context);
  if (!value) throw new Error("AuthProvider is required");
  return value;
}
