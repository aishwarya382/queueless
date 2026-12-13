import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowLeft, Megaphone, SkipForward, Monitor, Inbox } from "lucide-react";
import api from "../api/axios";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import Loader from "../components/Loader";

export default function CounterControl() {
  const { id } = useParams();

  const [queue, setQueue] = useState(null);
  const [currentToken, setCurrentToken] = useState(null);
  const [waitingTokens, setWaitingTokens] = useState([]);
  const [stats, setStats] = useState({
    servedToday: 0,
    averageWait: 0,
    currentLength: 0,
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [stopPolling, setStopPolling] = useState(false);

  async function loadCounterData() {
    try {
      const [queueRes, tokensRes, statsRes] = await Promise.all([
        api.get(`/queues/${id}`),
        api.get(`/queues/${id}/tokens`),
        api.get(`/queues/${id}/stats`),
      ]);

      setQueue(queueRes.data.queue);
      setCurrentToken(tokensRes.data.currentToken);
      setWaitingTokens(tokensRes.data.waitingTokens);
      setStats(statsRes.data);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load counter");
      if (error.response?.status === 403 || error.response?.status === 404) {
        setStopPolling(true);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCounterData();
  }, [id]);

  useEffect(() => {
    if (stopPolling) return;
    const timer = setInterval(loadCounterData, 5000);
    return () => clearInterval(timer);
  }, [id, stopPolling]);

  async function handleCallNext() {
    setBusy(true);
    try {
      const res = await api.post(`/queues/${id}/next`);
      if (res.data.currentToken) {
        toast.success(`Now serving #${res.data.currentToken.number}`);
      } else {
        toast.success("Finished current token");
      }
      await loadCounterData();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to call next");
    } finally {
      setBusy(false);
    }
  }

  async function handleSkipToken(tokenId) {
    setBusy(true);
    try {
      await api.patch(`/tokens/${tokenId}/skip`);
      toast.success("Token skipped");
      await loadCounterData();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to skip token");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loader text="Loading counter..." />;

  if (!queue) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <Card>
          <p className="text-[14px] text-slate-600 dark:text-slate-300">
            Queue not found or you do not have access.
          </p>
          <div className="mt-4">
            <Link to="/staff/dashboard">
              <Button variant="secondary">Back to workspace</Button>
            </Link>
          </div>
        </Card>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/staff/dashboard"
            className="inline-flex min-h-[40px] items-center gap-1.5 text-[14px] font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Workspace
          </Link>
          <h1 className="mt-1 text-[28px] font-bold text-slate-900 dark:text-white">
            {queue.name}
          </h1>
          <p className="text-[14px] text-slate-500 dark:text-slate-400">{queue.location}</p>
        </div>

        <div className="flex items-center gap-3">
          <Badge variant="teal" liveDot>
            Live
          </Badge>
          <Link to={`/display/${queue._id}`} target="_blank" rel="noreferrer">
            <Button size="sm" variant="secondary">
              <Monitor className="h-4 w-4" />
              TV Display
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card padding="sm">
          <p className="text-[12px] text-slate-500 dark:text-slate-400">Served today</p>
          <p className="mt-1 text-[20px] font-bold text-slate-900 dark:text-white">
            {stats.servedToday}
          </p>
        </Card>
        <Card padding="sm">
          <p className="text-[12px] text-slate-500 dark:text-slate-400">Avg. wait</p>
          <p className="mt-1 text-[20px] font-bold text-slate-900 dark:text-white">
            {stats.averageWait} min
          </p>
        </Card>
        <Card padding="sm">
          <p className="text-[12px] text-slate-500 dark:text-slate-400">In line</p>
          <p className="mt-1 text-[20px] font-bold text-slate-900 dark:text-white">
            {stats.currentLength}
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Current serving */}
        <Card className="lg:col-span-2">
          <p className="text-[12px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Now serving
          </p>
          <div className="my-6 rounded-xl bg-slate-50 p-6 text-center dark:bg-slate-800/70">
            <p className="text-[28px] font-bold text-teal-700 dark:text-teal-400">
              {currentToken ? `#${currentToken.number}` : "—"}
            </p>
            <p className="mt-1 text-[16px] font-medium text-slate-900 dark:text-white">
              {currentToken ? currentToken.user?.name : "No patient at counter"}
            </p>
          </div>

          <div className="space-y-3">
            <Button
              fullWidth
              size="lg"
              onClick={handleCallNext}
              disabled={busy || (!currentToken && waitingTokens.length === 0)}
            >
              <Megaphone className="h-4 w-4" />
              {currentToken ? "Done & call next" : "Call next patient"}
            </Button>

            <Button
              fullWidth
              variant="secondary"
              onClick={() => handleSkipToken(currentToken._id)}
              disabled={busy || !currentToken}
            >
              <SkipForward className="h-4 w-4" />
              Skip no-show
            </Button>
          </div>
        </Card>

        {/* Waiting list */}
        <Card className="lg:col-span-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[20px] font-bold text-slate-900 dark:text-white">
              Waiting ({waitingTokens.length})
            </h2>
          </div>

          {waitingTokens.length === 0 ? (
            <div className="py-12 text-center">
              <Inbox className="mx-auto h-9 w-9 text-slate-400" />
              <p className="mt-2 text-[14px] text-slate-500 dark:text-slate-400">
                No one in line right now
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {waitingTokens.map((item, index) => (
                <div
                  key={item._id}
                  className="flex items-center justify-between gap-3 py-3.5"
                >
                  <div className="flex items-center gap-3.5">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-[16px] font-bold text-slate-900 dark:bg-slate-800 dark:text-white">
                      #{item.number}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-[14px] font-medium text-slate-900 dark:text-white">
                          {item.user?.name || "Patient"}
                        </p>
                        {index === 0 && <Badge variant="teal">Next</Badge>}
                      </div>
                      <p className="text-[12px] text-slate-400">
                        Joined {new Date(item.joinedAt).toLocaleTimeString([], { timeStyle: "short" })}
                      </p>
                    </div>
                  </div>

                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => handleSkipToken(item._id)}
                  >
                    Skip
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </main>
  );
}
