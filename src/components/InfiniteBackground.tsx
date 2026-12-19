import { useEffect, type CSSProperties } from 'react';

const PARTICLES = Array.from({ length: 28 }, (_, i) => ({
  id: i,
  left: `${((i * 17 + 5) % 94) + 3}%`,
  size: `${4 + ((i * 5) % 10)}px`,
  duration: `${6 + (i % 8) * 1.15}s`,
  delay: `${-(i * 0.6)}s`,
  dx: `${(i % 2 === 0 ? 1 : -1) * (36 + ((i * 19) % 88))}px`,
  hue: i % 3 === 0 ? 'cyan' : i % 3 === 1 ? 'violet' : 'blue',
}));

const STARS = Array.from({ length: 22 }, (_, i) => ({
  id: i,
  left: `${((i * 23 + 11) % 92) + 4}%`,
  top: `${((i * 29 + 7) % 84) + 6}%`,
  size: `${2 + (i % 3)}px`,
  duration: `${2.2 + (i % 5) * 0.7}s`,
  delay: `${-(i * 0.45)}s`,
}));

const SHOOTING_STARS = [
  { id: 0, top: '12%', left: '14%', duration: '7.5s', delay: '0s' },
  { id: 1, top: '28%', left: '58%', duration: '9.2s', delay: '-3.1s' },
  { id: 2, top: '48%', left: '8%', duration: '11s', delay: '-5.7s' },
  { id: 3, top: '18%', left: '78%', duration: '8.4s', delay: '-2.2s' },
];

export function InfiniteBackground() {
  useEffect(() => {
    const pool: HTMLDivElement[] = [];
    for (let i = 0; i < 18; i++) {
      const el = document.createElement('div');
      el.className = 'nk-trail';
      el.setAttribute('aria-hidden', 'true');
      document.body.appendChild(el);
      pool.push(el);
    }

    let idx = 0;
    let lastTime = 0;

    const handleMove = (ev: PointerEvent) => {
      const anim = document.documentElement.getAttribute('data-anim');
      if (anim === 'light' || anim === 'off') return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const now = performance.now();
      if (now - lastTime < 22) return;
      lastTime = now;
      const node = pool[idx++ % pool.length];
      if (!node || typeof node.animate !== 'function') return;
      node.animate(
        [
          { transform: `translate3d(${ev.clientX}px, ${ev.clientY}px, 0) scale(1.6)`, opacity: 0.9 },
          { transform: `translate3d(${ev.clientX}px, ${ev.clientY + 14}px, 0) scale(0.1)`, opacity: 0 },
        ],
        { duration: 560, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
      );
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handleMove);
      for (const el of pool) el.remove();
    };
  }, []);

  return (
    <div className="nk-ambient-layer" aria-hidden="true">
      {/* Rotating cosmic conic nebula bloom */}
      <div className="nk-conic-nebula" />

      {/* Four vibrant figure-8 drifting aurora orbs */}
      <div className="nk-orb o1" />
      <div className="nk-orb o2" />
      <div className="nk-orb o3" />
      <div className="nk-orb o4" />

      {/* Dual silk flowing aurora ribbons */}
      <div className="nk-aurora-band b1" />
      <div className="nk-aurora-band b2" />

      {/* Subtle infinite constellation orbital rings */}
      <div className="nk-bg-orbits">
        <div className="nk-bg-ring r1" />
        <div className="nk-bg-ring r2" />
        <div className="nk-bg-ring r3" />
      </div>

      {/* Shooting light streaks */}
      {SHOOTING_STARS.map((s) => (
        <span
          key={s.id}
          className="nk-shooting-star"
          style={{
            top: s.top,
            left: s.left,
            animationDuration: s.duration,
            animationDelay: s.delay,
          }}
        />
      ))}

      {/* Twinkling starfield */}
      <div className="nk-starfield">
        {STARS.map((st) => (
          <b
            key={st.id}
            style={{
              left: st.left,
              top: st.top,
              width: st.size,
              height: st.size,
              animationDuration: st.duration,
              animationDelay: st.delay,
            }}
          />
        ))}
      </div>

      {/* Rising luminous energy particles */}
      <div className="nk-particles">
        {PARTICLES.map((p) => (
          <i
            key={p.id}
            data-hue={p.hue}
            style={
              {
                left: p.left,
                width: p.size,
                height: p.size,
                animationDuration: p.duration,
                animationDelay: p.delay,
                '--dx': p.dx,
              } as CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}
