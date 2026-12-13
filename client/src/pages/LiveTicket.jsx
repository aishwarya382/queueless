import { useEffect, useRef, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowLeft, MapPin } from "lucide-react";
import { io } from "socket.io-client";
import api, { getAccessToken } from "../api/axios";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import Loader from "../components/Loader";
import SmartLeaveCard from "../components/SmartLeaveCard";

export default function LiveTicket() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [initialAhead, setInitialAhead] = useState(null);
  const [stopPolling, setStopPolling] = useState(false);
  const notifiedRef = useRef(false);

  async function fetchStatus() {
    try {
      const res = await api.get(`/tokens/${id}/status`);
      const ticketData = res.data;
      setData(ticketData);

      if (["done", "skipped", "cancelled"].includes(ticketData.status)) {
        setStopPolling(true);
      }

      if (ticketData.status === "waiting") {
        setInitialAhead((prev) => {
          const current = Math.max(ticketData.peopleAhead, 1);
          return prev === null ? current : Math.max(prev, current);
        });
      }

      const isClose =
        (ticketData.status === "waiting" && ticketData.peopleAhead <= 2) ||
        ticketData.status === "serving";

      if (
        !notifiedRef.current &&
        isClose &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        notifiedRef.current = true;
        const message =
          ticketData.status === "serving"
            ? `Token #${ticketData.token.number} — it is your turn at ${ticketData.token.queue.name}.`
            : `Token #${ticketData.token.number} — ${ticketData.peopleAhead} ahead at ${ticketData.token.queue.name}.`;
        new Notification("QLess Update", { body: message });
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load ticket");
      if (error.response?.status === 403 || error.response?.status === 404) {
        setStopPolling(true);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchStatus();
  }, [id]);

  useEffect(() => {
    if (stopPolling) return;
    const timer = setInterval(fetchStatus, 5000);
    return () => clearInterval(timer);
  }, [id, stopPolling]);

  useEffect(() => {
    if (stopPolling) return;
    const accessToken = getAccessToken();
    if (!accessToken) return;

    const socket = io("/", { auth: { token: accessToken } });
    socket.on("leave:alert", (alert) => {
      if (String(alert.tokenId) !== String(id)) return;
      toast(alert.body, { duration: 6000 });
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification(alert.title, { body: alert.body });
      }
      fetchStatus();
    });

    return () => socket.disconnect();
  }, [id, stopPolling]);

  async function handleCancel() {
    setCancelling(true);
    try {
      await api.patch(`/tokens/${id}/cancel`);
      toast.success("Token cancelled");
      navigate("/my-tickets");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not cancel token");
    } finally {
      setCancelling(false);
    }
  }

  if (loading) {
    return <Loader text="Loading live ticket..." />;
  }

  if (!data) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <Card>
          <p className="text-[14px] text-slate-600 dark:text-slate-300">
            Ticket not found.
          </p>
          <div className="mt-4">
            <Link to="/my-tickets">
              <Button variant="secondary">Back to History</Button>
            </Link>
          </div>
        </Card>
      </main>
    );
  }

  const {
    token,
    peopleAhead,
    position,
    estimatedWait,
    nowServing,
    status,
    hospitalLocation,
    leaveAlert,
  } = data;

  const isTurn = status === "serving";
  const isAlmost = status === "waiting" && peopleAhead <= 2;

  let progressPercent = 0;
  if (isTurn || status === "done") {
    progressPercent = 100;
  } else if (status === "waiting") {
    const startCount = Math.max(initialAhead || 1, peopleAhead, 1);
    const doneSteps = startCount - peopleAhead;
    progressPercent = Math.min(
      95,
      Math.max(12, Math.round((doneSteps / startCount) * 100))
    );
  }

  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 pb-24 pt-6 sm:px-6">
      <Link
        to="/app/home"
        className="inline-flex min-h-[40px] items-center gap-1.5 text-[14px] font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        Home
      </Link>

      <Card>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[20px] font-bold text-slate-900 dark:text-white">
              {token.queue?.name}
            </h1>
            <p className="mt-1 flex items-center gap-1.5 text-[14px] text-slate-500 dark:text-slate-400">
              <MapPin className="h-4 w-4 shrink-0" />
              {token.queue?.location}
            </p>
          </div>

          <Badge
            variant={isTurn ? "teal" : isAlmost ? "warning" : "neutral"}
            liveDot={status === "waiting" || isTurn}
          >
            {isTurn ? "Your turn" : status === "waiting" ? "Live" : status}
          </Badge>
        </div>

        <div className="my-6 text-center">
          <p className="text-[12px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Your token
          </p>
          <p className="mt-1 text-[28px] font-bold tracking-tight text-teal-700 dark:text-teal-400">
            #{token.number}
          </p>
          <p className="mt-1 text-[14px] text-slate-600 dark:text-slate-300">
            {isTurn
              ? "Please proceed to the counter now"
              : isAlmost
              ? "Almost your turn"
              : status === "waiting"
              ? "We will alert you when it is time"
              : `Status: ${status}`}
          </p>
        </div>

        {(status === "waiting" || isTurn) && (
          <div className="mb-6">
            <div className="mb-1.5 flex justify-between text-[12px] text-slate-500 dark:text-slate-400">
              <span>Queue progress</span>
              <span>{progressPercent}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-teal-600 transition-all duration-200"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-4 text-center dark:bg-slate-800/70">
          <div>
            <p className="text-[12px] text-slate-500 dark:text-slate-400">Now serving</p>
            <p className="mt-1 text-[16px] font-bold text-slate-900 dark:text-white">
              {nowServing > 0 ? `#${nowServing}` : "—"}
            </p>
          </div>
          <div>
            <p className="text-[12px] text-slate-500 dark:text-slate-400">Position</p>
            <p className="mt-1 text-[16px] font-bold text-slate-900 dark:text-white">
              {status === "waiting" ? `#${position}` : "—"}
            </p>
          </div>
          <div>
            <p className="text-[12px] text-slate-500 dark:text-slate-400">Est. wait</p>
            <p className="mt-1 text-[16px] font-bold text-slate-900 dark:text-white">
              {status === "waiting" ? `${estimatedWait} min` : "0 min"}
            </p>
          </div>
        </div>

        {status === "waiting" && (
          <div className="mt-5">
            <Button
              variant="danger"
              fullWidth
              loading={cancelling}
              onClick={handleCancel}
            >
              {cancelling ? "Cancelling..." : "Cancel token"}
            </Button>
          </div>
        )}
      </Card>

      <SmartLeaveCard
        tokenId={id}
        tokenStatus={status}
        position={position}
        hospitalLocation={hospitalLocation}
        leaveAlert={leaveAlert}
        onUpdated={(nextAlert) =>
          setData((prev) => (prev ? { ...prev, leaveAlert: nextAlert } : prev))
        }
      />
    </main>
  );
}
