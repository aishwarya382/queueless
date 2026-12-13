export default function Input({
  id,
  label,
  error,
  hint,
  className = "",
  ...props
}) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={id}
          className="block text-[14px] font-medium text-slate-700 dark:text-slate-200"
        >
          {label}
        </label>
      )}
      <input
        id={id}
        className={`min-h-[48px] w-full rounded-xl bg-slate-50 px-4 text-[14px] text-slate-900 ring-1 ring-slate-200 transition duration-200 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-teal-600 dark:bg-slate-800/80 dark:text-slate-100 dark:ring-slate-700 dark:placeholder:text-slate-500 dark:focus:bg-slate-800 ${className}`}
        {...props}
      />
      {hint && !error && (
        <p className="text-[12px] text-slate-500 dark:text-slate-400">{hint}</p>
      )}
      {error && (
        <p role="alert" className="text-[12px] text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
