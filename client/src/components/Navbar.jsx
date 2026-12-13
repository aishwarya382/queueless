import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, Sun, Moon, LogOut } from "lucide-react";
import { useAuth, getDashboardPath } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import AccountSwitcher from "./AccountSwitcher";
import Logo from "./Logo";

export default function Navbar() {
  const { user, role, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleLogout() {
    const target =
      role === "customer"
        ? "/login"
        : role === "super_admin"
        ? "/admin/login"
        : "/staff/login";
    await logout();
    setMenuOpen(false);
    navigate(target);
  }

  const navItems =
    user && role === "customer"
      ? [
          { label: "Home", to: "/app/home" },
          { label: "Queue", to: "/queues" },
          { label: "History", to: "/my-tickets" },
          { label: "Profile", to: "/devices" },
        ]
      : user
      ? [
          { label: "Dashboard", to: getDashboardPath(role) },
          { label: "Queues", to: "/queues" },
          { label: "Devices", to: "/devices" },
        ]
      : [{ label: "Browse Queues", to: "/queues" }];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link
          to={user ? getDashboardPath(role) : "/"}
          className="flex items-center"
          aria-label="QLess Home"
        >
          <Logo size={36} />
        </Link>

        {/* Desktop navigation */}
        <div className="hidden items-center gap-6 md:flex">
          {navItems.map((item) => {
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`text-[14px] font-medium transition duration-150 ${
                  active
                    ? "text-teal-700 dark:text-teal-400"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          {user && <AccountSwitcher />}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition duration-150 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 text-[14px] font-medium text-slate-700 transition duration-150 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="inline-flex min-h-[40px] items-center rounded-xl px-4 text-[14px] font-medium text-slate-700 transition duration-150 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="inline-flex min-h-[40px] items-center rounded-xl bg-teal-700 px-4 text-[14px] font-medium text-white transition duration-150 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                Get started
              </Link>
            </div>
          )}
        </div>

        {/* Mobile actions */}
        <div className="flex items-center gap-1 md:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex h-12 w-12 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>

          {(!user || role !== "customer") && (
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              className="flex h-12 w-12 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Toggle menu"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          )}
        </div>
      </div>

      {/* Mobile menu for guests and staff/admins */}
      {menuOpen && (!user || role !== "customer") && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 dark:border-slate-800 dark:bg-slate-900 md:hidden">
          <div className="flex flex-col gap-2">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[48px] items-center rounded-xl px-3 text-[14px] font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {item.label}
              </Link>
            ))}

            {user && (
              <div className="px-3 py-2">
                <AccountSwitcher />
              </div>
            )}

            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="flex min-h-[48px] items-center gap-2 rounded-xl px-3 text-left text-[14px] font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            ) : (
              <div className="mt-2 flex flex-col gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-[48px] items-center justify-center rounded-xl bg-slate-100 text-[14px] font-medium text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                >
                  Sign in
                </Link>
                <Link
                  to="/staff/login"
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-[48px] items-center justify-center rounded-xl text-[14px] font-medium text-slate-600 dark:text-slate-300"
                >
                  Staff portal
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-[48px] items-center justify-center rounded-xl bg-teal-700 text-[14px] font-medium text-white"
                >
                  Create account
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
