export function AtlasMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="7" fill="#1F5FD6" />
      <path d="M16 6.5 8 25.5h4l1.7-4.3h4.6l1.7 4.3h4L16 6.5Zm-1.1 11.6L16 15l1.1 3.1h-2.2Z" fill="#fff" />
      <path d="M5.5 16c3-2.4 6.6-3.6 10.5-3.6S23.5 13.6 26.5 16" stroke="#9CC0FF" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  )
}
