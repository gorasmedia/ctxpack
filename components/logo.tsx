export function Logo({ className = "size-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" className="fill-primary/15 stroke-primary/40" strokeWidth="1" />
      <path
        d="M11 8.5H8.5C7.67157 8.5 7 9.17157 7 10V22C7 22.8284 7.67157 23.5 8.5 23.5H11"
        className="stroke-primary"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M21 8.5H23.5C24.3284 8.5 25 9.17157 25 10V22C25 22.8284 24.3284 23.5 23.5 23.5H21"
        className="stroke-primary"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="12" y="10.5" width="8" height="2.4" rx="1.2" className="fill-foreground" />
      <rect x="12" y="14.8" width="8" height="2.4" rx="1.2" className="fill-muted-foreground" />
      <rect x="12" y="19.1" width="5.5" height="2.4" rx="1.2" className="fill-primary" />
    </svg>
  )
}
