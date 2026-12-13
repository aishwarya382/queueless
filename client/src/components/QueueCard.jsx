import { Link } from "react-router-dom";
import { MapPin, Users, Clock, ArrowRight } from "lucide-react";
import Card from "./ui/Card";
import Badge from "./ui/Badge";

export default function QueueCard({ queue }) {
  return (
    <Link to={`/queues/${queue._id}`} className="group block">
      <Card className="flex h-full flex-col justify-between transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
        <div>
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-[16px] font-bold text-slate-900 transition group-hover:text-teal-700 dark:text-white dark:group-hover:text-teal-400">
              {queue.name}
            </h3>
            <Badge variant={queue.isOpen ? "teal" : "neutral"} liveDot={queue.isOpen}>
              {queue.isOpen ? "Open" : "Closed"}
            </Badge>
          </div>

          <p className="mt-2 flex items-center gap-1.5 text-[14px] text-slate-500 dark:text-slate-400">
            <MapPin className="h-4 w-4 shrink-0" />
            <span>{queue.location}</span>
          </p>
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-[14px] text-slate-600 dark:border-slate-800 dark:text-slate-300">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              {queue.waitingCount} waiting
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              ~{queue.estimatedWait} min
            </span>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 transition duration-200 group-hover:translate-x-0.5 group-hover:text-teal-700 dark:group-hover:text-teal-400" />
        </div>
      </Card>
    </Link>
  );
}
