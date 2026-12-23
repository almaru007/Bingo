import React from 'react';

/**
 * Classic rosy-cheeked laughing Santa mascot SVG for the FREE space.
 */
export const LaughingSantaSvg: React.FC<{ className?: string }> = ({ className = 'h-12 w-12' }) => (
  <svg viewBox="0 0 100 100" className={className} aria-label="Laughing Santa">
    {/* Red hat */}
    <path
      d="M22 40 C24 14, 58 8, 78 24 C84 29, 86 35, 82 40 Z"
      fill="#c8102e"
      stroke="#7f1d1d"
      strokeWidth="2"
    />
    {/* Hat tail & pom-pom */}
    <path d="M74 22 Q88 26 87 38" fill="none" stroke="#c8102e" strokeWidth="10" strokeLinecap="round" />
    <circle cx="88" cy="40" r="7" fill="#ffffff" stroke="#e5e7eb" strokeWidth="1.5" />

    {/* Face */}
    <circle cx="50" cy="48" r="21" fill="#fde2c4" stroke="#e5b899" strokeWidth="1.5" />

    {/* Hat white fur trim */}
    <rect x="20" y="33" width="60" height="11" rx="5.5" fill="#ffffff" stroke="#e5e7eb" strokeWidth="1.5" />

    {/* Twinkling laughing eyes (happy arcs) */}
    <path d="M38 46 Q41 42 44 46" fill="none" stroke="#1f2937" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M56 46 Q59 42 62 46" fill="none" stroke="#1f2937" strokeWidth="2.4" strokeLinecap="round" />

    {/* Rosy cheeks */}
    <circle cx="35" cy="52" r="4.2" fill="#f87171" opacity="0.65" />
    <circle cx="65" cy="52" r="4.2" fill="#f87171" opacity="0.65" />

    {/* Big fluffy beard */}
    <path
      d="M25 52 C23 76, 36 92, 50 92 C64 92, 77 76, 75 52 C70 57, 62 58, 50 58 C38 58, 30 57, 25 52 Z"
      fill="#ffffff"
      stroke="#e5e7eb"
      strokeWidth="1.5"
    />

    {/* Mustache */}
    <path
      d="M50 53 C42 49, 31 53, 32 59 C36 62, 45 59, 50 56 C55 59, 64 62, 68 59 C69 53, 58 49, 50 53 Z"
      fill="#ffffff"
      stroke="#d1d5db"
      strokeWidth="1.2"
    />

    {/* Jolly nose */}
    <circle cx="50" cy="51" r="4" fill="#ef4444" />

    {/* Open laughing mouth */}
    <path d="M43 60 Q50 70 57 60 Z" fill="#991b1b" />
    <path d="M46 65 Q50 67 54 65" fill="none" stroke="#fca5a5" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const MistletoeSvg: React.FC<{ className?: string }> = ({ className = 'h-7 w-7' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <ellipse cx="22" cy="30" rx="14" ry="8" transform="rotate(-32 22 30)" fill="#15803d" stroke="#14532d" strokeWidth="1.5" />
    <ellipse cx="42" cy="30" rx="14" ry="8" transform="rotate(32 42 30)" fill="#16a34a" stroke="#14532d" strokeWidth="1.5" />
    <path d="M32 14 L32 34" stroke="#14532d" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="32" cy="36" r="4.2" fill="#dc2626" />
    <circle cx="26" cy="41" r="4.2" fill="#ef4444" />
    <circle cx="38" cy="41" r="4.2" fill="#b91c1c" />
  </svg>
);

export const JingleBellsSvg: React.FC<{ className?: string }> = ({ className = 'h-7 w-7' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    {/* Two golden bells */}
    <g transform="rotate(-14 24 34)">
      <path d="M12 42 C14 24, 34 24, 36 42 Z" fill="#f59e0b" stroke="#b45309" strokeWidth="1.5" />
      <rect x="10" y="40" width="28" height="5" rx="2.5" fill="#fbbf24" />
      <circle cx="24" cy="47" r="3" fill="#92400e" />
    </g>
    <g transform="rotate(14 40 34)">
      <path d="M28 42 C30 24, 50 24, 52 42 Z" fill="#fbbf24" stroke="#b45309" strokeWidth="1.5" />
      <rect x="26" y="40" width="28" height="5" rx="2.5" fill="#f59e0b" />
      <circle cx="40" cy="47" r="3" fill="#92400e" />
    </g>
    {/* Red bow */}
    <ellipse cx="25" cy="19" rx="7" ry="4" transform="rotate(-20 25 19)" fill="#dc2626" />
    <ellipse cx="39" cy="19" rx="7" ry="4" transform="rotate(20 39 19)" fill="#dc2626" />
    <circle cx="32" cy="20" r="3.5" fill="#b91c1c" />
  </svg>
);

export const ReindeerSvg: React.FC<{ className?: string }> = ({ className = 'h-7 w-7' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    {/* Antlers */}
    <path d="M23 24 L17 10 M19 16 L13 15 M21 19 L25 13" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    <path d="M41 24 L47 10 M45 16 L51 15 M43 19 L39 13" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    {/* Ears */}
    <ellipse cx="18" cy="27" rx="5" ry="3" transform="rotate(-20 18 27)" fill="#92400e" />
    <ellipse cx="46" cy="27" rx="5" ry="3" transform="rotate(20 46 27)" fill="#92400e" />
    {/* Head */}
    <ellipse cx="32" cy="36" rx="14" ry="15" fill="#b45309" />
    {/* Muzzle */}
    <ellipse cx="32" cy="43" rx="9" ry="7" fill="#fde68a" />
    {/* Eyes */}
    <circle cx="26" cy="33" r="2.2" fill="#1f2937" />
    <circle cx="38" cy="33" r="2.2" fill="#1f2937" />
    {/* Red nose */}
    <circle cx="32" cy="41" r="4.2" fill="#ef4444" />
    <circle cx="30.8" cy="39.8" r="1.2" fill="#fecaca" />
  </svg>
);

export const SnowflakeSvg: React.FC<{ className?: string }> = ({ className = 'h-6 w-6' }) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <g stroke="#0284c7" strokeWidth="2.4" strokeLinecap="round">
      <line x1="24" y1="4" x2="24" y2="44" />
      <line x1="6.7" y1="14" x2="41.3" y2="34" />
      <line x1="41.3" y1="14" x2="6.7" y2="34" />
      <path d="M20 9 L24 13 L28 9" fill="none" />
      <path d="M20 39 L24 35 L28 39" fill="none" />
    </g>
  </svg>
);
