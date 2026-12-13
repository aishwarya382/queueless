import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import toast from "react-hot-toast";
import { MapPin, Users, Clock, ArrowLeft } from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import Loader from "../components/Loader";

export default function QueueDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [queue, setQueue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    async function fetchQueue() {
      try {
        const res = await api.get(`/queues/${id}`);
        setQueue(res.data.queue);
      } catch (error) {
        toast.error(error.response?.data?.message || "Queue not found");
      } finally {
        setLoading(false);
      }
    }

    fetchQueue();
  }, [id]);

  async function handleJoin() {
    if (!user) {
      navigate("/login", { state: { from: `/queues/${id}` } });
      return;
    }

    setJoining(true);
    try {
      const res = await api.post(`/queues/${id}/join`);
      toast.success(`Token #${res.data.token.number} booked`);
      navigate(`/tokens/${res.data.token._id}`);
    } catch (error) {
      const existingToken = error.response?.data?.token;
      const message = error.response?.data?.message || "Could not join queue";
      toast.error(message);

      if (existingToken) {
        navigate(`/tokens/${existingToken._id}`);
      }
    } finally {
      setJoining(false);
    }
  }

  if (loading) {
    return <Loader text="Loading queue details..." />;
  }

  if (!queue) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <Card>
          <p className="text-[14px] text-slate-600 dark:text-slate-300">
            This queue could not be found.
          </p>
          <div className="mt-4">
            <Link to="/queues">
              <Button variant="secondary">Back to queues</Button>
            </Link>
          </div>
        </Card>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl px-4 pb-24 pt-6 sm:px-6">
      <Link
        to="/queues"
        className="inline-flex min-h-[40px] items-center gap-1.5 text-[14px] font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        All queues
      </Link>

      <Card className="mt-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[28px] font-bold leading-tight text-slate-900 dark:text-white">
              {queue.name}
            </h1>
            <p className="mt-1.5 flex items-center gap-1.5 text-[14px] text-slate-500 dark:text-slate-400">
              <MapPin className="h-4 w-4 shrink-0" />
              {queue.location}
            </p>
          </div>

          <Badge variant={queue.isOpen ? "teal" : "neutral"} liveDot={queue.isOpen}>
            {queue.isOpen ? "Open" : "Closed"}
          </Badge>
        </div>

        <div className="mt-6 rounded-xl bg-slate-50 p-6 text-center dark:bg-slate-800/70">
          <p className="text-[12px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Now serving
          </p>
          <p className="mt-1 text-[28px] font-bold text-teal-700 dark:text-teal-400">
            {queue.nowServing > 0 ? `#${queue.nowServing}` : "—"}
          </p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70">
            <div className="flex items-center gap-1.5 text-[12px] text-slate-500 dark:text-slate-400">
              <Users className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              Waiting
            </div>
            <p className="mt-1 text-[20px] font-bold text-slate-900 dark:text-white">
              {queue.waitingCount}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70">
            <div className="flex items-center gap-1.5 text-[12px] text-slate-500 dark:text-slate-400">
              <Clock className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              Est. wait
            </div>
            <p className="mt-1 text-[20px] font-bold text-slate-900 dark:text-white">
              ~{queue.estimatedWait} min
            </p>
          </div>
        </div>

        <div className="mt-6">
          {user && user.role !== "customer" ? (
            <p className="rounded-xl bg-slate-100 p-4 text-center text-[14px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              Sign in with a customer account to book a token.
            </p>
          ) : (
            <Button
              fullWidth
              size="lg"
              onClick={handleJoin}
              loading={joining}
              disabled={!queue.isOpen}
            >
              {!queue.isOpen
                ? "Queue is currently closed"
                : joining
                ? "Booking token..."
                : user
                ? "Get my token"
                : "Sign in to book token"}
            </Button>
          )}
        </div>
      </Card>
    </main>
  );
}
