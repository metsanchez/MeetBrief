interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * MeetBrief studio brand mark:
 * Obsidian squircle housing a folded brief silhouette, coral live-capture dot,
 * and three luminous sky-cyan acoustic waveform bars.
 */
export function BrandMark({ size = 24, className }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <radialGradient id="mb-mark-bg" cx="50%" cy="42%" r="65%">
          <stop offset="0%" stopColor="#1E2736" />
          <stop offset="65%" stopColor="#11151C" />
          <stop offset="100%" stopColor="#0A0C10" />
        </radialGradient>
        <linearGradient id="mb-mark-rim" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#BAE0FA" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#64748B" stopOpacity="0.22" />
        </linearGradient>
        <linearGradient id="mb-mark-page" x1="18%" y1="10%" x2="82%" y2="95%">
          <stop offset="0%" stopColor="#2A3445" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#161C25" stopOpacity="0.98" />
        </linearGradient>
        <linearGradient id="mb-mark-wave" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="100%" stopColor="#0EA5E9" />
        </linearGradient>
      </defs>

      {/* Squircle studio badge */}
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="14.5"
        fill="url(#mb-mark-bg)"
        stroke="url(#mb-mark-rim)"
        strokeWidth="1.5"
      />

      {/* Folded brief silhouette */}
      <path
        d="M17.5 14.5C17.5 12.2909 19.2909 10.5 21.5 10.5H36.8C37.8609 10.5 38.8783 10.9214 39.6284 11.6716L45.3284 17.3716C46.0786 18.1217 46.5 19.1391 46.5 20.2V49.5C46.5 51.7091 44.7091 53.5 42.5 53.5H21.5C19.2909 53.5 17.5 51.7091 17.5 49.5V14.5Z"
        fill="url(#mb-mark-page)"
        stroke="#94A3B8"
        strokeOpacity="0.34"
        strokeWidth="1"
      />
      {/* Corner fold */}
      <path
        d="M37 10.75V16.5C37 18.1569 38.3431 19.5 40 19.5H46.25"
        fill="#334155"
        fillOpacity="0.6"
        stroke="#CBD5E1"
        strokeOpacity="0.3"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />

      {/* Live recording indicator */}
      <circle cx="23" cy="16.4" r="3" fill="var(--record, #F43F5E)" />

      {/* Three luminous acoustic bars */}
      <rect x="23.8" y="28.2" width="4.2" height="12.2" rx="2.1" fill="url(#mb-mark-wave)" />
      <rect x="29.9" y="22.4" width="4.2" height="23.2" rx="2.1" fill="url(#mb-mark-wave)" />
      <rect x="36.0" y="29.2" width="4.2" height="10.2" rx="2.1" fill="url(#mb-mark-wave)" />
    </svg>
  );
}
