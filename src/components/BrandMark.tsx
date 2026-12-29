interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * MeetBrief studio brand mark ("Anodized Slate Studio × Archival Press"):
 * Matte dark anodized slate rounded-square tile housing a geometric folded
 * archival note silhouette with warm Signal Amber acoustic pulse bars
 * transitioning into crisp ivory Markdown lines.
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
        <radialGradient id="mb-mark-tile-bg" cx="32%" cy="18%" r="82%">
          <stop offset="0%" stopColor="#232830" />
          <stop offset="52%" stopColor="#15181E" />
          <stop offset="100%" stopColor="#0D0F13" />
        </radialGradient>
        <linearGradient id="mb-mark-tile-rim" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#4A5260" stopOpacity="0.72" />
          <stop offset="48%" stopColor="#2B313C" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#1A1E26" stopOpacity="0.75" />
        </linearGradient>
        <radialGradient id="mb-mark-amber-glow" cx="50%" cy="44%" r="36%">
          <stop offset="0%" stopColor="#E89B3C" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#E89B3C" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="mb-mark-doc-fill" x1="16%" y1="10%" x2="84%" y2="92%">
          <stop offset="0%" stopColor="#262B35" />
          <stop offset="100%" stopColor="#171A21" />
        </linearGradient>
        <linearGradient id="mb-mark-doc-stroke" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#566070" stopOpacity="0.58" />
          <stop offset="100%" stopColor="#282E39" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id="mb-mark-fold-fill" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3B4250" />
          <stop offset="100%" stopColor="#252A34" />
        </linearGradient>
        <linearGradient id="mb-mark-signal-amber" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#F6B966" />
          <stop offset="55%" stopColor="#E89B3C" />
          <stop offset="100%" stopColor="#C8781F" />
        </linearGradient>
      </defs>

      {/* Anodized slate rounded-square tile */}
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="14.5"
        fill="url(#mb-mark-tile-bg)"
        stroke="url(#mb-mark-tile-rim)"
        strokeWidth="1.25"
      />
      <rect
        x="3.25"
        y="3.25"
        width="57.5"
        height="57.5"
        rx="13.25"
        fill="url(#mb-mark-amber-glow)"
      />

      {/* Geometric folded archival document */}
      <path
        d="M17.5 14.5C17.5 12.2909 19.2909 10.5 21.5 10.5H36.6C37.6609 10.5 38.6783 10.9214 39.4284 11.6716L45.3284 17.5716C46.0786 18.3217 46.5 19.3391 46.5 20.4V49.5C46.5 51.7091 44.7091 53.5 42.5 53.5H21.5C19.2909 53.5 17.5 51.7091 17.5 49.5V14.5Z"
        fill="url(#mb-mark-doc-fill)"
        stroke="url(#mb-mark-doc-stroke)"
        strokeWidth="1.05"
      />
      {/* Top-right corner fold */}
      <path
        d="M36.8 10.8V16.6C36.8 18.2569 38.1431 19.6 39.8 19.6H46.2"
        fill="url(#mb-mark-fold-fill)"
        stroke="#647082"
        strokeOpacity="0.4"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />

      {/* Signal Amber precision acoustic pulse bars */}
      <rect x="23" y="25.5" width="3.2" height="9" rx="1.6" fill="url(#mb-mark-signal-amber)" />
      <rect x="28.1" y="20.5" width="3.2" height="16.5" rx="1.6" fill="url(#mb-mark-signal-amber)" />
      <rect x="33.2" y="23.5" width="3.2" height="11.5" rx="1.6" fill="url(#mb-mark-signal-amber)" />
      <rect x="38.3" y="27" width="3.2" height="6.5" rx="1.6" fill="url(#mb-mark-signal-amber)" />

      {/* Crisp ivory Markdown note lines */}
      <circle cx="24.4" cy="41.8" r="1.45" fill="#E89B3C" />
      <rect x="28.1" y="40.55" width="13.4" height="2.5" rx="1.25" fill="#F2F4F7" />
      <rect x="23" y="46.2" width="14.2" height="2.3" rx="1.15" fill="#9AA4B4" fillOpacity="0.72" />
    </svg>
  );
}
