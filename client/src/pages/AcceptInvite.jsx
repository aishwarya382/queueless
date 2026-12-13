import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { UserCheck } from "lucide-react";
import api from "../api/axios";

export default function AcceptInvite() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [token, setToken] = useState(searchParams.get("token") || "");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post("/auth/accept-invite", {
        token: token.trim(),
        name: name.trim(),
        password,
      });
      toast.success(res.data.message);
      navigate(res.data.redirectTo || "/staff/login");
    } catch (err) {
      const msg = err.response?.data?.message || "Could not activate invite";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-teal-400">
            <UserCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Accept Staff Invite</h1>
            <p className="text-sm text-slate-500">Set your name and password to activate</p>
          </div>
        </div>

        {error && (
          <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {!searchParams.get("token") && (
            <div>
              <label htmlFor="invite-token" className="block text-sm font-medium text-slate-700">
                Invite Token
              </label>
              <input
                id="invite-token"
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
              />
            </div>
          )}

          <div>
            <label htmlFor="invite-name" className="block text-sm font-medium text-slate-700">
              Full Name
            </label>
            <input
              id="invite-name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your full name"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="invite-password" className="block text-sm font-medium text-slate-700">
              Password
            </label>
            <input
              id="invite-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="invite-confirm" className="block text-sm font-medium text-slate-700">
              Confirm Password
            </label>
            <input
              id="invite-confirm"
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {submitting ? "Activating..." : "Activate Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
