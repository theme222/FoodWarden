export function FridgeLogo() {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="size-8 shrink-0 rounded-lg bg-primary p-1.5 text-lime sm:size-9"
    >
      <rect
        x="6"
        y="2.5"
        width="16"
        height="23"
        rx="3.5"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M6 11h16M10 6v2.5M10 14.5v4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="17" cy="18.5" r="2.2" fill="currentColor" />
    </svg>
  );
}
