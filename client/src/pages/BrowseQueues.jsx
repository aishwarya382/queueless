import { useEffect, useState } from "react";
import { Search, Inbox } from "lucide-react";
import api from "../api/axios";
import QueueCard from "../components/QueueCard";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import { CardSkeleton, Skeleton } from "../components/ui/Skeleton";

export default function BrowseQueues() {
  const [queues, setQueues] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function fetchQueues() {
    try {
      setError("");
      setLoading(true);
      const res = await api.get("/queues");
      setQueues(res.data.queues);
    } catch (err) {
      setError("We could not load available queues right now.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchQueues();
  }, []);

  const filteredQueues = queues.filter((queue) => {
    const query = search.toLowerCase().trim();
    if (!query) return true;
    return (
      queue.name.toLowerCase().includes(query) ||
      queue.location.toLowerCase().includes(query)
    );
  });

  if (loading) {
    return (
      <main className="mx-auto max-w-5xl space-y-6 px-4 pb-24 pt-8 sm:px-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-4 pb-24 pt-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-[28px] font-bold text-slate-900 dark:text-white">
            Available queues
          </h1>
          <p className="mt-1 text-[14px] text-slate-500 dark:text-slate-400">
            Select a counter to book your token in one tap.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            aria-label="Search queues"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search counter or location"
            className="min-h-[48px] w-full rounded-xl bg-white pl-10 pr-4 text-[14px] text-slate-900 ring-1 ring-slate-200 transition placeholder:text-slate-400 focus:ring-2 focus:ring-teal-600 dark:bg-slate-900 dark:text-slate-100 dark:ring-slate-800"
          />
        </div>
      </div>

      {error ? (
        <Card className="mt-8 text-center">
          <p className="text-[14px] text-slate-600 dark:text-slate-300">{error}</p>
          <div className="mt-4">
            <Button variant="secondary" onClick={fetchQueues}>
              Try again
            </Button>
          </div>
        </Card>
      ) : filteredQueues.length === 0 ? (
        <Card className="mt-8 text-center">
          <Inbox className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-[16px] font-bold text-slate-900 dark:text-white">
            No queues found
          </h2>
          <p className="mt-1 text-[14px] text-slate-500 dark:text-slate-400">
            {search
              ? "Try a different counter name or location."
              : "No open counters are available right now."}
          </p>
        </Card>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredQueues.map((queue) => (
            <QueueCard key={queue._id} queue={queue} />
          ))}
        </div>
      )}
    </main>
  );
}
