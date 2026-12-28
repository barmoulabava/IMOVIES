import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { io } from "socket.io-client";
import { api, setAccessToken } from "../services/api";
import { LANGUAGE_OPTIONS } from "../utils/languages";
const VALID_LANGS = new Set(LANGUAGE_OPTIONS.map((o) => o.code));
const AuthContext = createContext(null);
function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [city, setCity] = useState(() => localStorage.getItem("imovies_city") || "Hyderabad");
  const [language, setLanguage] = useState(() => {
    const saved = (localStorage.getItem("imovies_lang") || "all").toLowerCase();
    return VALID_LANGS.has(saved) ? saved : "all";
  });
  const [notifications, setNotifications] = useState([]);
  const [socket, setSocket] = useState(null);
  const handleSetCity = useCallback((next) => {
    setCity(next);
    localStorage.setItem("imovies_city", next);
  }, []);
  const handleSetLanguage = useCallback((next) => {
    setLanguage(next);
    localStorage.setItem("imovies_lang", next);
  }, []);
  const refreshNotifications = useCallback(async () => {
    try {
      const list = await api.get("/notifications");
      setNotifications(list || []);
    } catch {
    }
  }, []);
  const connectSocket = useCallback((token) => {
    setSocket((prev) => {
      prev?.disconnect();
      const socketOrigin = (import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL || "").trim().replace(/\/api\/v1\/?$/, "").replace(/\/+$/, "");
      const socketOptions = {
        path: "/socket.io",
        auth: token ? { token } : {},
        transports: ["websocket", "polling"]
      };
      const s = socketOrigin ? io(socketOrigin, socketOptions) : io(socketOptions);
      s.on("notification:new", (payload) => {
        if (payload?.notification) {
          setNotifications(
            (curr) => curr.some((n) => n.id === payload.notification.id) ? curr : [payload.notification, ...curr]
          );
        }
      });
      return s;
    });
  }, []);
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await api.post("/auth/refresh");
        if (!mounted) return;
        setAccessToken(res.accessToken);
        setUser(res.user);
        connectSocket(res.accessToken);
        await refreshNotifications();
      } catch {
        if (!mounted) return;
        setAccessToken(null);
        setUser(null);
        connectSocket(null);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [connectSocket, refreshNotifications]);
  const loginSuccess = useCallback(
    (token, loggedInUser) => {
      setAccessToken(token);
      setUser(loggedInUser);
      connectSocket(token);
      void refreshNotifications();
    },
    [connectSocket, refreshNotifications]
  );
  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch {
    }
    setAccessToken(null);
    setUser(null);
    setNotifications([]);
    connectSocket(null);
  }, [connectSocket]);
  const refreshUser = useCallback(async () => {
    try {
      const me = await api.get("/auth/me");
      setUser(me);
    } catch {
    }
  }, []);
  const markAllNotificationsRead = useCallback(async () => {
    try {
      await api.post("/notifications/read-all");
      setNotifications((curr) => curr.map((n) => ({ ...n, read: true })));
    } catch {
    }
  }, []);
  const unreadCount = notifications.filter((n) => !n.read).length;
  return <AuthContext.Provider
    value={{
      user,
      loading,
      city,
      setCity: handleSetCity,
      language,
      setLanguage: handleSetLanguage,
      notifications,
      unreadCount,
      socket,
      loginSuccess,
      logout,
      refreshUser,
      refreshNotifications,
      markAllNotificationsRead
    }}
  >
      {children}
    </AuthContext.Provider>;
}
function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
export {
  AuthProvider,
  useAuth
};
