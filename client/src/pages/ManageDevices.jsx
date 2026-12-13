import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Laptop, LogOut, Sun, Moon, Trash2 } from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import Loader from "../components/Loader";

export default function ManageDevices() {
  const { user, role, logout, logoutAll } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [loggingOutAll, setLoggingOutAll] = useState(false);

  async function loadSessions() {
    try {
      const res = await api.get("/auth/sessions");
      setSessions(res.data.sessions);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not load sessions");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSessions();
  }, []);

  async function handleRevoke(sessionItem) {
    setBusyId(sessionItem.id);
    try {
      await api.delete(`/auth/sessions/${sessionItem.id}`);
      toast.success("Session revoked");
      if (sessionItem.isCurrent) {
        await logoutAll();
        navigate("/login");
        return;
      }
      await loadSessions();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to revoke session");
    } finally {
      setBusyId(null);
    }
  }

  async function handleLogoutAll() {
    setLoggingOutAll(true);
    try {
      await logoutAll();
      toast.success("Signed out of all devices");
      navigate("/login");
    } catch (err) {
      toast.error("Failed to sign out");
    } finally {
      setLoggingOutAll(false);
    }
  }

  if (loading) return <Loader text="Loading profile..." />;

  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 pb-24 pt-8 sm:px-6">
      <div>
        <h1 className="text-[28px] font-bold text-slate-900 dark:text-white">
          Profile
        </h1>
        <p className="mt-1 text-[14px] text-slate-500 dark:text-slate-400">
          Account preferences and signed-in devices.
        </p>
      </div>

      {/* Profile summary */}
      <Card className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[20px] font-bold text-slate-900 dark:text-white">
              {user?.name}
            </p>
            <p className="text-[14px] text-slate-500 dark:text-slate-400">
              {user?.email}
            </p>
          </div>
          <Badge variant="teal">{role?.replace("_", " ")}</Badge>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
          <div>
            <p className="text-[14px] font-medium text-slate-900 dark:text-white">
              Appearance
            </p>
            <p className="text-[12px] text-slate-500 dark:text-slate-400">
              {isDark ? "Dark mode" : "Light mode"}
            </p>
          </div>
          <Button size="sm" variant="secondary" onClick={toggleTheme}>
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {isDark ? "Light" : "Dark"}
          </Button>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <Button
            variant="secondary"
            fullWidth
            onClick={async () => {
              await logout();
              navigate("/login");
            }}
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </Button>
        </div>
      </Card>

      {/* Active sessions */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[20px] font-bold text-slate-900 dark:text-white">
            Active devices ({sessions.length})
          </h2>
          <Button
            size="sm"
            variant="danger"
            loading={loggingOutAll}
            onClick={handleLogoutAll}
          >
            Sign out all
          </Button>
        </div>

        {sessions.length === 0 ? (
          <Card className="text-center">
            <p className="text-[14px] text-slate-500 dark:text-slate-400">
              No active sessions found.
            </p>
          </Card>
        ) : (
          sessions.map((item) => (
            <Card key={item.id} padding="sm" className="flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-teal-700 dark:bg-slate-800 dark:text-teal-400">
                  <Laptop className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[14px] font-medium text-slate-900 dark:text-white">
                      {item.userAgent || "Web Browser"}
                    </p>
                    {item.isCurrent && <Badge variant="teal">Current</Badge>}
                  </div>
                  <p className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400">
                    Last active{" "}
                    {new Date(item.lastUsedAt).toLocaleString([], {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>
                </div>
              </div>

              <Button
                size="sm"
                variant="ghost"
                disabled={busyId === item.id}
                onClick={() => handleRevoke(item)}
              >
                <Trash2 className="h-4 w-4" />
                Revoke
              </Button>
            </Card>
          ))
        )}
      </div>
    </main>
  );
}
