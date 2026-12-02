import { useMemo } from 'react';

/**
 * Un amphithéâtre vu du dessus : le motif de l'application. Les rangs sont calculés,
 * quelques places s'allument (animation coupée si l'utilisateur réduit les animations).
 */
export function Seats({ rows = 11, lit = 0, className = '' }: { rows?: number; lit?: number; className?: string }) {
  const seats = useMemo(() => {
    const all: { x: number; y: number; row: number }[] = [];
    for (let row = 0; row < rows; row++) {
      const radius = 70 + row * 30;
      const count = Math.round((Math.PI * radius) / 27);
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        if (Math.abs(t - 0.32) < 8 / radius || Math.abs(t - 0.68) < 8 / radius) continue; // allées
        const angle = Math.PI * (1 + t);
        all.push({ x: 400 + radius * Math.cos(angle), y: 400 + radius * Math.sin(angle), row });
      }
    }
    return all;
  }, [rows]);

  // Suite déterministe : les mêmes places s'allument à chaque affichage.
  const litSeats = new Map<number, number>();
  for (let n = 0; n < lit; n++) litSeats.set((n * 47 + 13) % seats.length, n);

  return (
    <svg className={`seats ${className}`} viewBox="-10 -14 820 426" aria-hidden="true">
      <rect x="368" y="386" width="64" height="12" rx="6" className="seats-desk" />
      {seats.map((s, i) => {
        const order = litSeats.get(i);
        return (
          <rect
            key={i}
            x={s.x - 7} y={s.y - 5} width="14" height="10" rx="4"
            transform={`rotate(${(Math.atan2(s.y - 400, s.x - 400) * 180) / Math.PI + 90} ${s.x} ${s.y})`}
            className={order === undefined ? 'seat' : 'seat seat-lit'}
            style={order === undefined ? undefined : { animationDelay: `${0.4 + order * 0.35}s` }}
          />
        );
      })}
    </svg>
  );
}

export function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round">
          <path d="M4.500 23a11.500 11.500 0 0 1 23 0" />
          <path d="M10 23a6 6 0 0 1 12 0" />
        </g>
        <circle cx="16" cy="23" r="2.6" className="logo-dot" />
      </svg>
      CampusConnect
    </span>
  );
}
