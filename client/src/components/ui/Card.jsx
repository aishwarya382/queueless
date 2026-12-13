export default function Card({
  children,
  padding = "lg",
  className = "",
  ...props
}) {
  const paddings = {
    sm: "p-4",
    lg: "p-6",
  };

  return (
    <div
      className={`rounded-2xl bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05),0_8px_24px_rgba(15,23,42,0.04)] transition-colors duration-200 dark:bg-slate-900 dark:shadow-none dark:ring-1 dark:ring-slate-800 ${
        paddings[padding] || paddings.lg
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
