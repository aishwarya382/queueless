import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { MapPin, Users, Clock } from "lucide-react";
import api from "../api/axios";
import Loader from "../components/Loader";
import { LogoMark } from "../components/Logo";

export default function DisplayScreen() {
  const { queueId } = useParams();
  const [queue, setQueue] = useState(null);
  const [loading, setLoading] = useState(true);

  const joinUrl = `${window.location.origin}/queues/${queueId}`;

  useEffect(() => {
    async function fetchQueue() {
      try {
        const res = await api.get(`/queues/${queueId}`);
        setQueue(res.data.queue);
      } catch (error) {
        // Keep showing last state if a poll briefly fails
      } finally {
        setLoading(false);
      }
    }

    fetchQueue();
    const intervalId = setInterval(fetchQueue, 5000);
    return () => clearInterval(intervalId);
  }, [queueId]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900 text-white">
        <Loader text="Loading display screen..." />
      </div>
    );
  }

  if (!queue) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900 p-6 text-center text-white">
        <p className="text-xl font-semibold">Queue not found</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-950 p-6 text-white sm:p-10">
      {/* Top header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-3">
            <LogoMark size={40} />
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              {queue.name}
            </h1>
          </div>
          <p className="mt-2 flex items-center gap-2 text-base text-slate-400">
            <MapPin className="h-5 w-5 text-teal-400" />
            {queue.location}
          </p>
        </div>

        <span
          className={`rounded-full px-5 py-2 text-sm font-bold uppercase tracking-wider ${
            queue.isOpen
              ? "bg-emerald-500/20 text-emerald-300"
              : "bg-slate-800 text-slate-400"
          }`}
        >
          {queue.isOpen ? "Counter Open" : "Counter Closed"}
        </span>
      </header>

      {/* Main TV display */}
      <main className="my-8 grid items-center gap-8 lg:grid-cols-3">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center lg:col-span-2">
          <p className="text-lg font-bold uppercase tracking-widest text-teal-400">
            Now Serving
          </p>
          <p className="mt-4 text-8xl font-bold tracking-tight text-white sm:text-9xl">
            {queue.nowServing > 0 ? `#${queue.nowServing}` : "—"}
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-8 text-lg text-slate-300">
            <span className="flex items-center gap-2">
              <Users className="h-6 w-6 text-teal-400" />
              <strong className="text-white">{queue.waitingCount}</strong> waiting
            </span>
            <span className="flex items-center gap-2">
              <Clock className="h-6 w-6 text-teal-400" />
              Est. wait{" "}
              <strong className="text-white">~{queue.estimatedWait} mins</strong>
            </span>
          </div>
        </div>

        {/* QR join panel */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-800 bg-white p-8 text-center text-slate-900">
          <p className="text-sm font-bold uppercase tracking-wider text-teal-700">
            Scan to Join Line
          </p>
          <div className="my-6 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <QRCodeSVG value={joinUrl} size={200} level="M" />
          </div>
          <p className="text-base font-bold text-slate-900">
            Get your digital token
          </p>
          <p className="mt-1 break-all text-xs text-slate-500">{joinUrl}</p>
        </div>
      </main>

      <footer className="flex items-center justify-between border-t border-slate-800 pt-4 text-xs text-slate-500">
        <span>QLess Campus Queue System</span>
        <span>Updates automatically every 5 seconds</span>
      </footer>
    </div>
  );
}
