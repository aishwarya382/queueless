import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Navigation, ArrowRight, MapPin } from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import { CardSkeleton, Skeleton } from "../components/ui/Skeleton";
import LeaveMap from "../components/LeaveMap";
import SmartLeaveCard from "../components/SmartLeaveCard";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatClock(isoDate) {
  if (!isoDate) return "—";
  return new Date(isoDate).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function CustomerHome() {
  const { user } = useAuth();
  const [ticketState, setTicketState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadActiveTicket() {
    try {
      setError("");
      const myRes = await api.get("/tokens/my");
      const active = myRes.data.tokens.find((t) =>
        ["waiting", "serving"].includes(t.status)
      );

      if (!active) {
        setTicketState(null);
        return;
      }

      const statusRes = await api.get(`/tokens/${active._id}/status`);
      setTicketState(statusRes.data);
    } catch (err) {
      setError("Unable to refresh your queue right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadActiveTicket();
    const timer = setInterval(loadActiveTicket, 5000);
    return () => clearInterval(timer);
  }, []);

  const firstName = user?.name?.split(" ")[0] || "there";

  if (loading) {
    return (
      <div className="mx-auto max-w-xl space-y-6 px-4 pb-24 pt-6 sm:px-6">
        <Skeleton className="h-8 w-52" />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  const activeToken = ticketState?.token;
  const hospitalLoc = ticketState?.hospitalLocation;
  const leaveAlert = ticketState?.leaveAlert;
  const isWaiting = ticketState?.status === "waiting";
  const isTurn = ticketState?.status === "serving";

  const mapsNavigateUrl = hospitalLoc
    ? `https://www.google.com/maps/dir/?api=1&destination=${hospitalLoc.lat},${hospitalLoc.lng}`
    : null;

  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 pb-24 pt-6 sm:px-6">
      {/* Greeting header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold leading-tight text-slate-900 dark:text-white">
            {getGreeting()}, {firstName}
          </h1>
          <p className="mt-1 text-[14px] text-slate-500 dark:text-slate-400">
            {activeToken ? activeToken.queue?.name : "Your campus and clinic queues"}
          </p>
        </div>

        <Badge variant="teal" liveDot>
          Live
        </Badge>
      </div>

      {error && (
        <Card padding="sm" className="bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[14px]">{error}</p>
            <Button variant="ghost" size="sm" onClick={loadActiveTicket}>
              Retry
            </Button>
          </div>
        </Card>
      )}

      {/* Primary Hero Token Card */}
      {activeToken ? (
        <Card>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[12px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Your token
              </p>
              <p className="mt-1 text-[28px] font-bold tracking-tight text-teal-700 dark:text-teal-400">
                #{activeToken.number}
              </p>
            </div>
            <Badge variant={isTurn ? "teal" : "neutral"}>
              {isTurn ? "Your turn now" : `Position #${ticketState.position}`}
            </Badge>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70">
            <div>
              <p className="text-[12px] text-slate-500 dark:text-slate-400">
                Now serving
              </p>
              <p className="mt-1 text-[20px] font-bold text-slate-900 dark:text-white">
                {ticketState.nowServing > 0 ? `#${ticketState.nowServing}` : "—"}
              </p>
            </div>
            <div>
              <p className="text-[12px] text-slate-500 dark:text-slate-400">
                Est. wait
              </p>
              <p className="mt-1 text-[20px] font-bold text-slate-900 dark:text-white">
                {isTurn ? "0 min" : `${ticketState.estimatedWait} min`}
              </p>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between gap-4">
            <Link
              to={`/tokens/${activeToken._id}`}
              className="inline-flex min-h-[40px] items-center gap-1.5 text-[14px] font-medium text-teal-700 hover:underline dark:text-teal-400"
            >
              Ticket details
              <ArrowRight className="h-4 w-4" />
            </Link>
            <span className="text-[12px] text-slate-500 dark:text-slate-400">
              {activeToken.queue?.location}
            </span>
          </div>
        </Card>
      ) : (
        <Card>
          <p className="text-[12px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Active queue
          </p>
          <h2 className="mt-2 text-[20px] font-bold text-slate-900 dark:text-white">
            No active token right now
          </h2>
          <p className="mt-1 text-[14px] text-slate-500 dark:text-slate-400">
            Pick a counter and get your digital token in two taps.
          </p>
          <div className="mt-6">
            <Link to="/queues">
              <Button fullWidth>Book a token</Button>
            </Link>
          </div>
        </Card>
      )}

      {/* Leave By Card + Mini Map (one primary button only) */}
      {activeToken && isWaiting && hospitalLoc && (
        leaveAlert?.enabled && leaveAlert?.distanceKm != null ? (
          <Card className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[12px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Smart leave alert
                </p>
                <h2 className="mt-1 text-[20px] font-bold text-slate-900 dark:text-white">
                  {leaveAlert.status === "at_hospital"
                    ? "You're here, check in"
                    : leaveAlert.status === "leave_now"
                    ? "Leave now"
                    : `Leave by ${formatClock(leaveAlert.leaveAt)}`}
                </h2>
                <p className="mt-1 text-[14px] text-slate-600 dark:text-slate-300">
                  {leaveAlert.distanceKm} km away • ~{leaveAlert.travelMins} min by{" "}
                  {leaveAlert.travelMode}
                </p>
              </div>
              <Badge
                variant={
                  leaveAlert.status === "leave_now"
                    ? "warning"
                    : leaveAlert.status === "at_hospital"
                    ? "teal"
                    : "neutral"
                }
              >
                {leaveAlert.status === "at_hospital"
                  ? "Arrived"
                  : leaveAlert.status === "leave_now"
                  ? "Time to go"
                  : "On track"}
              </Badge>
            </div>

            <LeaveMap
              patientLat={leaveAlert.patientLat}
              patientLng={leaveAlert.patientLng}
              hospitalLat={hospitalLoc.lat}
              hospitalLng={hospitalLoc.lng}
              hospitalName={hospitalLoc.name}
            />

            <div className="space-y-2 pt-1">
              {mapsNavigateUrl && (
                <a href={mapsNavigateUrl} target="_blank" rel="noreferrer" className="block">
                  <Button fullWidth>
                    <Navigation className="h-4 w-4" />
                    Navigate to hospital
                  </Button>
                </a>
              )}
              <Link
                to={`/tokens/${activeToken._id}`}
                className="flex min-h-[40px] w-full items-center justify-center text-[14px] font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              >
                Adjust travel mode or alerts
              </Link>
            </div>
          </Card>
        ) : (
          <SmartLeaveCard
            tokenId={activeToken._id}
            tokenStatus={ticketState.status}
            position={ticketState.position}
            hospitalLocation={hospitalLoc}
            leaveAlert={leaveAlert}
            onUpdated={(nextAlert) =>
              setTicketState((prev) =>
                prev ? { ...prev, leaveAlert: nextAlert } : prev
              )
            }
          />
        )
      )}

      {/* Calm location note if hospital has no GPS coordinates */}
      {activeToken && isWaiting && !hospitalLoc && (
        <Card padding="sm">
          <div className="flex items-center gap-3 text-[14px] text-slate-600 dark:text-slate-300">
            <MapPin className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
            <span>{activeToken.queue?.location}</span>
          </div>
        </Card>
      )}
    </main>
  );
}
