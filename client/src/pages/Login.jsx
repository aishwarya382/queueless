import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";

export default function Login() {
  const { loginCustomer } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const data = await loginCustomer({
        identifier: identifier.trim(),
        password,
      });
      toast.success(`Welcome back, ${data.user.name}`);
      const destination = location.state?.from || data.redirectTo || "/app/home";
      navigate(destination, { replace: true });
    } catch (err) {
      const msg = !err.response
        ? "Cannot connect to backend server (port 5000)."
        : err.response?.data?.message || "Invalid credentials";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-center px-4 py-10 sm:px-6">
      <Card>
        <h1 className="text-[28px] font-bold text-slate-900 dark:text-white">
          Sign in
        </h1>
        <p className="mt-1 text-[14px] text-slate-500 dark:text-slate-400">
          Book tokens and track your turn live.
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

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <Input
            id="customer-identifier"
            label="Email or phone"
            type="text"
            required
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="you@example.com"
          />

          <div>
            <Input
              id="customer-password"
              label="Password"
              type="password"
              required
              autoComplete="current-password"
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

        <div className="mt-6 space-y-2 border-t border-slate-100 pt-5 text-center text-[14px] text-slate-600 dark:border-slate-800 dark:text-slate-400">
          <p>
            New here?{" "}
            <Link to="/register" className="font-medium text-teal-700 hover:underline dark:text-teal-400">
              Create account
            </Link>
          </p>
          <p className="text-[12px]">
            Staff or doctor?{" "}
            <Link to="/staff/login" className="font-medium text-slate-800 hover:underline dark:text-slate-200">
              Staff portal
            </Link>
          </p>
        </div>
      </Card>
    </main>
  );
}
