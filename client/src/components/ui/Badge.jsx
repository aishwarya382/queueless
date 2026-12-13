export default function Badge({
  children,
  variant = "neutral",
  liveDot = false,
  className = "",
}) {
  const variants = {
    neutral:
      "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    teal: "bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300",
    warning:
      "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
    danger: "bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium ${
        variants[variant] || variants.neutral
      } ${className}`}
    >
      {liveDot && (
        <span
          className="h-2 w-2 rounded-full bg-emerald-500"
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}
