import { Link } from "react-router-dom";
import { ArrowRight, QrCode, Clock, Navigation } from "lucide-react";
import { useAuth, getDashboardPath } from "../context/AuthContext";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";

export default function Landing() {
  const { user, role } = useAuth();

  return (
    <main className="mx-auto max-w-4xl px-4 pb-20 pt-14 sm:px-6 md:pt-20">
      <div className="mx-auto max-w-2xl text-center">
        <Badge variant="teal" liveDot>
          Live virtual queue platform
        </Badge>

        <h1 className="mt-5 text-[28px] font-bold leading-tight tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          Wait at home, arrive five minutes before your turn.
        </h1>

        <p className="mt-4 text-[16px] leading-relaxed text-slate-600 dark:text-slate-300">
          QLess gives you a digital token, real-time queue progress, and a smart
          leave alert based on traffic so you never waste time in a waiting room.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link to="/queues" className="w-full sm:w-auto">
            <Button size="lg" fullWidth>
              Browse queues
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>

          <Link
            to={user ? getDashboardPath(role) : "/login"}
            className="w-full sm:w-auto"
          >
            <Button size="lg" variant="secondary" fullWidth>
              {user ? "Open dashboard" : "Sign in"}
            </Button>
          </Link>
        </div>
      </div>

      <div className="mt-16 grid gap-4 md:grid-cols-3">
        <Card>
          <QrCode className="h-6 w-6 text-teal-700 dark:text-teal-400" />
          <h2 className="mt-4 text-[16px] font-bold text-slate-900 dark:text-white">
            Book in seconds
          </h2>
          <p className="mt-1 text-[14px] text-slate-500 dark:text-slate-400">
            Pick a counter or scan a lobby QR code to receive your token number.
          </p>
        </Card>

        <Card>
          <Clock className="h-6 w-6 text-teal-700 dark:text-teal-400" />
          <h2 className="mt-4 text-[16px] font-bold text-slate-900 dark:text-white">
            Live queue timing
          </h2>
          <p className="mt-1 text-[14px] text-slate-500 dark:text-slate-400">
            Watch the current serving number and estimated wait update in real time.
          </p>
        </Card>

        <Card>
          <Navigation className="h-6 w-6 text-teal-700 dark:text-teal-400" />
          <h2 className="mt-4 text-[16px] font-bold text-slate-900 dark:text-white">
            Smart leave alerts
          </h2>
          <p className="mt-1 text-[14px] text-slate-500 dark:text-slate-400">
            Get notified when to leave home so you arrive five minutes before your turn.
          </p>
        </Card>
      </div>
    </main>
  );
}
