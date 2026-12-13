import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { AlertTriangle } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";

export default function StaffLogin() {
  const { loginStaff } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [conflictSession, setConflictSession] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function submitLogin(forceReplaceSession = false) {
    setError("");
    setSubmitting(true);

    try {
      const data = await loginStaff({
        email: email.trim(),
        password,
        forceReplaceSession,
      });
      setConflictSession(null);
      toast.success("Signed in");
      navigate(data.redirectTo, { replace: true });
    } catch (err) {
      const status = err.response?.status;
      const body = err.response?.data;

      if (status === 409 && body?.code === "ACTIVE_COUNTER_SESSION") {
        setConflictSession(body.activeSession);
        return;
      }

      setError(body?.message || "Invalid credentials");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-center px-4 py-10 sm:px-6">
      <Card>
        <h1 className="text-[28px] font-bold text-slate-900 dark:text-white">
          Staff & Doctor Portal
        </h1>
        <p className="mt-1 text-[14px] text-slate-500 dark:text-slate-400">
          Sign in to manage queues, branches, or counters.
        </p>

        {error && (
          <div
            role="alert"
            aria-live="polite"
            className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-[14px] text-red-700 dark:bg-red-950/50 dark:text-red-300"
          >
            {error}
          </div>
        )}

        {conflictSession && (
          <div
            role="alert"
            className="mt-4 rounded-xl bg-amber-50 p-4 text-[14px] text-amber-950 dark:bg-amber-950/50 dark:text-amber-200"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div className="space-y-3">
                <p className="font-medium">
                  Active counter session on another device. End it and continue?
                </p>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => submitLogin(true)} loading={submitting}>
                    Continue here
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setConflictSession(null)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitLogin(false);
          }}
          className="mt-6 space-y-4"
        >
          <Input
            id="staff-email"
            label="Work email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@organization.com"
          />

          <div>
            <Input
              id="staff-password"
              label="Password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
            />
            <div className="mt-1.5 text-right">
              <Link
                to="/forgot-password"
                className="text-[12px] font-medium text-teal-700 hover:underline dark:text-teal-400"
              >
                Forgot password?
              </Link>
            </div>
          </div>

          <Button type="submit" fullWidth loading={submitting}>
            {submitting ? "Signing in..." : "Sign in"}
          </Button>
        </form>

        <p className="mt-6 text-center text-[12px] text-slate-500 dark:text-slate-400">
          Looking for the patient portal?{" "}
          <Link to="/login" className="font-medium text-teal-700 hover:underline dark:text-teal-400">
            Patient sign in
          </Link>
        </p>
      </Card>
    </main>
  );
}
