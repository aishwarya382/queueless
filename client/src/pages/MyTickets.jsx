import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Ticket } from "lucide-react";
import api from "../api/axios";
import TicketCard from "../components/TicketCard";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import { CardSkeleton, Skeleton } from "../components/ui/Skeleton";

export default function MyTickets() {
  const [tokens, setTokens] = useState([]);
  const [tab, setTab] = useState("active");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function fetchMyTokens() {
    try {
      setError("");
      setLoading(true);
      const res = await api.get("/tokens/my");
      setTokens(res.data.tokens);
    } catch (err) {
      setError("We could not load your ticket history right now.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchMyTokens();
  }, []);

  const activeTokens = tokens.filter((item) =>
    ["waiting", "serving"].includes(item.status)
  );
  const pastTokens = tokens.filter(
    (item) => !["waiting", "serving"].includes(item.status)
  );
  const visibleTokens = tab === "active" ? activeTokens : pastTokens;

  if (loading) {
    return (
      <main className="mx-auto max-w-xl space-y-4 px-4 pb-24 pt-8 sm:px-6">
        <Skeleton className="h-8 w-40" />
        <CardSkeleton />
        <CardSkeleton />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl px-4 pb-24 pt-8 sm:px-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-slate-900 dark:text-white">
            History
          </h1>
          <p className="mt-1 text-[14px] text-slate-500 dark:text-slate-400">
            Active tickets and past visits.
          </p>
        </div>

        <Link to="/queues">
          <Button size="sm">Book token</Button>
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1.5 dark:bg-slate-900 dark:ring-1 dark:ring-slate-800">
        <button
          type="button"
          onClick={() => setTab("active")}
          className={`min-h-[44px] rounded-xl text-[14px] font-medium transition duration-150 ${
            tab === "active"
              ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white"
              : "text-slate-600 dark:text-slate-400"
          }`}
        >
          Active ({activeTokens.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("past")}
          className={`min-h-[44px] rounded-xl text-[14px] font-medium transition duration-150 ${
            tab === "past"
              ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white"
              : "text-slate-600 dark:text-slate-400"
          }`}
        >
          Past ({pastTokens.length})
        </button>
      </div>

      {error ? (
        <Card className="mt-6 text-center">
          <p className="text-[14px] text-slate-600 dark:text-slate-300">{error}</p>
          <div className="mt-4">
            <Button variant="secondary" onClick={fetchMyTokens}>
              Try again
            </Button>
          </div>
        </Card>
      ) : visibleTokens.length === 0 ? (
        <Card className="mt-6 text-center">
          <Ticket className="mx-auto h-9 w-9 text-slate-400" />
          <h2 className="mt-3 text-[16px] font-bold text-slate-900 dark:text-white">
            {tab === "active" ? "No active tokens" : "No past visits yet"}
          </h2>
          <p className="mt-1 text-[14px] text-slate-500 dark:text-slate-400">
            {tab === "active"
              ? "Book a token when you are ready to visit."
              : "Completed or cancelled visits appear here."}
          </p>
        </Card>
      ) : (
        <div className="mt-6 space-y-3">
          {visibleTokens.map((ticket) => (
            <TicketCard key={ticket._id} ticket={ticket} />
          ))}
        </div>
      )}
    </main>
  );
}
