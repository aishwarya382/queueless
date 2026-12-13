import { Link } from "react-router-dom";
import { MapPin, ArrowRight } from "lucide-react";
import Card from "./ui/Card";
import Badge from "./ui/Badge";

const STATUS_VARIANTS = {
  waiting: "neutral",
  serving: "teal",
  done: "teal",
  skipped: "warning",
  cancelled: "danger",
};

export default function TicketCard({ ticket }) {
  const queueName = ticket.queue?.name || "Counter";
  const location = ticket.queue?.location || "";
  const variant = STATUS_VARIANTS[ticket.status] || "neutral";

  return (
    <Link to={`/tokens/${ticket._id}`} className="block">
      <Card padding="sm" className="flex items-center justify-between gap-4 transition duration-200 hover:shadow-md">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[16px] font-bold text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
            #{ticket.number}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[16px] font-bold text-slate-900 dark:text-white">
                {queueName}
              </h3>
              <Badge variant={variant} liveDot={ticket.status === "serving"}>
                {ticket.status === "serving" ? "Your turn" : ticket.status}
              </Badge>
            </div>
            {location && (
              <p className="mt-0.5 flex items-center gap-1 text-[12px] text-slate-500 dark:text-slate-400">
                <MapPin className="h-3.5 w-3.5" />
                {location}
              </p>
            )}
            <p className="mt-0.5 text-[12px] text-slate-400">
              {new Date(ticket.joinedAt).toLocaleString([], {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </p>
          </div>
        </div>

        <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
      </Card>
    </Link>
  );
}
