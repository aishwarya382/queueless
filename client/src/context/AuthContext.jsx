import { createContext, useContext, useEffect, useState } from "react";
import api, { getAccessToken, setAccessToken } from "../api/axios";

const AuthContext = createContext(null);

export function getDashboardPath(role) {
  const routes = {
    super_admin: "/admin/dashboard",
    org_admin: "/org/dashboard",
    branch_manager: "/branch/dashboard",
    staff: "/staff/dashboard",
    customer: "/app/home",
  };
  return routes[role] || "/app/home";
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [activeContext, setActiveContext] = useState({
    organizationId: null,
    branchId: null,
    counterId: null,
  });
  const [availableContexts, setAvailableContexts] = useState({
    organizations: [],
    branches: [],
    counters: [],
  });
  const [loading, setLoading] = useState(true);

  function applyAuthPayload(data) {
    if (data.accessToken) {
      setAccessToken(data.accessToken);
    }
    if (data.user) {
      setUser(data.user);
    }
    if (data.activeContext) {
      setActiveContext(data.activeContext);
    }
    if (data.availableContexts) {
      setAvailableContexts(data.availableContexts);
    }
  }

  function clearAuthState() {
    setAccessToken(null);
    setUser(null);
    setActiveContext({ organizationId: null, branchId: null, counterId: null });
    setAvailableContexts({ organizations: [], branches: [], counters: [] });
  }

  useEffect(() => {
    function handleForceLogout() {
      clearAuthState();
    }

    function handleRefreshed(event) {
      if (event.detail) {
        applyAuthPayload(event.detail);
      }
    }

    window.addEventListener("qless:logout", handleForceLogout);
    window.addEventListener("qless:token-refreshed", handleRefreshed);

    return () => {
      window.removeEventListener("qless:logout", handleForceLogout);
      window.removeEventListener("qless:token-refreshed", handleRefreshed);
    };
  }, []);

  useEffect(() => {
    async function restoreSession() {
      try {
        await api.get("/auth/csrf-token");
        const res = await api.post("/auth/refresh");
        applyAuthPayload(res.data);
      } catch (error) {
        clearAuthState();
      } finally {
        setLoading(false);
      }
    }

    restoreSession();
  }, []);

  async function registerCustomer(payload) {
    const res = await api.post("/auth/register", payload);
    applyAuthPayload(res.data);
    return res.data;
  }

  async function loginCustomer(payload) {
    const res = await api.post("/auth/login", payload);
    applyAuthPayload(res.data);
    return res.data;
  }

  async function loginStaff(payload) {
    const res = await api.post("/auth/staff/login", payload);
    applyAuthPayload(res.data);
    return res.data;
  }

  async function loginAdmin(payload) {
    const res = await api.post("/auth/admin/login", payload);
    applyAuthPayload(res.data);
    return res.data;
  }

  async function switchContext(contextPayload) {
    const res = await api.post("/auth/switch-context", contextPayload);
    setAccessToken(res.data.accessToken);
    setActiveContext(res.data.activeContext);
    return res.data;
  }

  async function refreshMe() {
    const res = await api.get("/auth/me");
    applyAuthPayload(res.data);
    return res.data;
  }

  async function logout() {
    try {
      if (getAccessToken()) {
        await api.post("/auth/logout");
      }
    } catch (error) {
      // Clear local state even if server session already expired
    } finally {
      clearAuthState();
    }
  }

  async function logoutAll() {
    try {
      if (getAccessToken()) {
        await api.post("/auth/logout-all");
      }
    } finally {
      clearAuthState();
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role || null,
        activeContext,
        availableContexts,
        loading,
        isAuthenticated: Boolean(user),
        registerCustomer,
        loginCustomer,
        loginStaff,
        loginAdmin,
        switchContext,
        refreshMe,
        logout,
        logoutAll,
        getDashboardPath,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
