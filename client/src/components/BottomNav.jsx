import { Link, useLocation } from "react-router-dom";
import { Home, ListOrdered, History, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const PATIENT_TABS = [
  { label: "Home", to: "/app/home", icon: Home },
  { label: "Queue", to: "/queues", icon: ListOrdered },
  { label: "History", to: "/my-tickets", icon: History },
  { label: "Profile", to: "/devices", icon: User },
];

export default function BottomNav() {
  const { user, role } = useAuth();
  const location = useLocation();

  if (!user || role !== "customer") {
    return null;
  }

  return (
    <nav
      aria-label="Primary bottom navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/80 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-4">
        {PATIENT_TABS.map((tab) => {
          const Icon = tab.icon;
          const active =
            location.pathname === tab.to ||
            (tab.to === "/queues" && location.pathname.startsWith("/queues")) ||
            (tab.to === "/my-tickets" && location.pathname.startsWith("/tokens"));

          return (
            <Link
              key={tab.to}
              to={tab.to}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-1 text-[12px] font-medium transition duration-150 ${
                active
                  ? "text-teal-700 dark:text-teal-400"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
