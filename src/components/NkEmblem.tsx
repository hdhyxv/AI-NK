import { useEffect, useState } from 'react';

interface NkEmblemProps {
  size?: number;
  className?: string;
}

export function NkEmblem({ size = 76, className = '' }: NkEmblemProps) {
  const angles = [0, 60, 120, 180, 240, 300];
  const rayAngles = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <radialGradient id="nkCoreGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.95" />
          <stop offset="48%" stopColor="#6366F1" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#050915" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="nkRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="50%" stopColor="#818CF8" />
          <stop offset="100%" stopColor="#F472B6" />
        </linearGradient>
      </defs>

      <circle cx="50" cy="50" r="50" fill="#050915" />
      <circle cx="50" cy="50" r="47" fill="#0B1740" opacity="0.92" />
      <circle cx="50" cy="50" r="44" fill="url(#nkCoreGlow)" className="nkav-pulse-bg" />

      {/* Outer rotating luminous rays */}
      <g className="nkav-r1" stroke="#F4845F" strokeWidth="3.2" strokeLinecap="round">
        {rayAngles.map((deg) =>
          deg % 60 === 0 ? (
            <path key={deg} d="M50 3.5v10" transform={`rotate(${deg} 50 50)`} />
          ) : (
            <path key={deg} d="M50 5.5v5.5" transform={`rotate(${deg} 50 50)`} stroke="#FBBF24" />
          )
        )}
      </g>

      {/* Dual counter-rotating energy arc rings */}
      <circle
        className="nkav-r2"
        cx="50"
        cy="50"
        r="34"
        stroke="url(#nkRingGrad)"
        strokeWidth="2.2"
        strokeDasharray="18 10 4 10"
        strokeLinecap="round"
        opacity="0.92"
      />

      <circle
        className="nkav-r3"
        cx="50"
        cy="50"
        r="27"
        stroke="#A78BFA"
        strokeWidth="1.6"
        strokeDasharray="2 6"
        strokeLinecap="round"
        opacity="0.82"
      />

      {/* Inner hexagonal flowing knot */}
      <g transform="translate(50 50) scale(0.6) translate(-50 -50)">
        <g
          className="nkav-r2"
          stroke="#2DD4BF"
          strokeWidth="4.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          opacity="0.95"
        >
          {angles.map((deg) => (
            <path
              key={deg}
              d="M40.47 44.5L69.05 28A9.53 9.53 0 0 0 59.53 11.5L40.47 22.5"
              transform={`rotate(${deg} 50 50)`}
            />
          ))}
        </g>
      </g>

      {/* Breathing luminous NK core star */}
      <g className="nkav-core">
        <circle cx="50" cy="50" r="14" fill="#6366F1" opacity="0.52" />
        <path
          d="M50 30C51.7 42.4 57.6 48.3 70 50C57.6 51.7 51.7 57.6 50 70C48.3 57.6 42.4 51.7 30 50C42.4 48.3 48.3 42.4 50 30Z"
          fill="#FFFFFF"
        />
      </g>

      {/* Fast counter-orbiting glowing satellites */}
      <g className="nkav-orb">
        <circle cx="50" cy="6.5" r="3.6" fill="#22D3EE" />
        <circle cx="50" cy="93.5" r="2.8" fill="#F472B6" />
      </g>
      <g className="nkav-orb-rev">
        <circle cx="6.5" cy="50" r="2.6" fill="#FBBF24" />
        <circle cx="93.5" cy="50" r="3" fill="#60A5FA" />
      </g>
    </svg>
  );
}

export function IntroSplash({ skip }: { skip: boolean }) {
  const [visible, setVisible] = useState(!skip);

  useEffect(() => {
    if (skip) return;
    const timer = window.setTimeout(() => setVisible(false), 1650);
    return () => window.clearTimeout(timer);
  }, [skip]);

  if (!visible) return null;

  return (
    <div className="nk-intro" aria-hidden="true">
      <div className="nk-intro-ring" />
      <div className="nk-intro-ring r2" />
      <div className="nk-intro-ring r3" />
      <div className="nk-intro-core">
        <NkEmblem size={108} />
        <div
          className="font-display font-bold tracking-[0.22em] text-3xl text-white"
          style={{ fontStyle: 'italic' }}
        >
          NK AI
        </div>
      </div>
    </div>
  );
}
