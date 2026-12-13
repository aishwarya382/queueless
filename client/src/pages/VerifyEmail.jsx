import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, MailCheck } from "lucide-react";
import api from "../api/axios";

export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get("token") || "";

  const [token, setToken] = useState(initialToken);
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");

  async function verifyToken(tokenValue) {
    if (!tokenValue) return;
    setStatus("loading");
    try {
      const res = await api.post("/auth/verify-email", { token: tokenValue });
      setStatus("success");
      setMessage(res.data.message);
    } catch (err) {
      setStatus("error");
      setMessage(err.response?.data?.message || "Verification failed");
    }
  }

  useEffect(() => {
    if (initialToken) {
      verifyToken(initialToken);
    }
  }, [initialToken]);

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-teal-400">
            <MailCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Verify Email</h1>
            <p className="text-sm text-slate-500">Confirm your QLess email address</p>
          </div>
        </div>

        {status === "success" && (
          <div className="mt-6 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-900">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-5 w-5 text-teal-600" />
              {message}
            </div>
            <Link
              to="/login"
              className="mt-4 inline-block rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Continue to Sign In
            </Link>
          </div>
        )}

        {status === "error" && (
          <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {message}
          </div>
        )}

        {status !== "success" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              verifyToken(token.trim());
            }}
            className="mt-6 space-y-4"
          >
            <div>
              <label htmlFor="verify-token" className="block text-sm font-medium text-slate-700">
                Verification Token
              </label>
              <input
                id="verify-token"
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste token from verification link"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={status === "loading"}
              className="w-full rounded-xl bg-teal-600 py-3 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {status === "loading" ? "Verifying..." : "Verify Email"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
