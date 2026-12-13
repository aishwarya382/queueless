export function LogoMark({ size = 36 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="qlessLogoBg" x1="8" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#0F766E" />
        </linearGradient>
        <linearGradient id="qlessLogoTail" x1="30" y1="30" x2="50" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5EEAD4" />
          <stop offset="100%" stopColor="#14B8A6" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="url(#qlessLogoBg)" />
      <path
        d="M44.5 23.5C41.8 18.4 36.4 15 30.2 15C21.3 15 14 22.3 14 31.2C14 40.1 21.3 47.4 30.2 47.4C34.5 47.4 38.4 45.7 41.3 42.9"
        stroke="#FFFFFF"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle cx="30" cy="31" r="4.2" fill="#5EEAD4" />
      <path
        d="M35 36L49 48M49 48H39.5M49 48V38.5"
        stroke="url(#qlessLogoTail)"
        strokeWidth="4.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Logo({ size = 36, showWordmark = true, light = false }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={size} />
      {showWordmark && (
        <span
          className={`text-[18px] font-bold tracking-tight ${
            light ? "text-white" : "text-slate-900 dark:text-white"
          }`}
        >
          <span>Q</span>
          <span className="font-medium text-teal-700 dark:text-teal-400">Less</span>
        </span>
      )}
    </span>
  );
}
