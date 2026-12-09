/** Professor Pappy's mascot: a friendly owl in glasses and a graduation cap. */
export default function PappyOwl({ size = 160, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      role="img"
      aria-label="Professor Pappy, a friendly owl"
      className={className}
    >
      <ellipse cx="256" cy="300" rx="150" ry="150" fill="#8A5A3B" />
      <ellipse cx="256" cy="330" rx="95" ry="105" fill="#F6D9B5" />
      <circle cx="196" cy="250" r="52" fill="#fff" stroke="#2E2A26" strokeWidth="12" />
      <circle cx="316" cy="250" r="52" fill="#fff" stroke="#2E2A26" strokeWidth="12" />
      <path d="M248 250h16" stroke="#2E2A26" strokeWidth="12" strokeLinecap="round" />
      <circle cx="204" cy="256" r="20" fill="#2E2A26" />
      <circle cx="308" cy="256" r="20" fill="#2E2A26" />
      <path d="M236 300l20 26 20-26z" fill="#F2B233" />
      <path d="M256 70l150 58-150 58-150-58z" fill="#2E2A26" />
      <rect x="196" y="140" width="120" height="44" rx="10" fill="#2E2A26" />
      <path d="M396 132v70" stroke="#F2B233" strokeWidth="10" strokeLinecap="round" />
      <circle cx="396" cy="208" r="12" fill="#F2B233" />
    </svg>
  );
}
