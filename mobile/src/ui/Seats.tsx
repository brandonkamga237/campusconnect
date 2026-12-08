import { useMemo } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '../theme';

/** Un amphithéâtre vu du dessus : le motif de l'application, comme sur le web. */
export function Seats({ width, rows = 10, lit = 5, color = colors.seat }: {
  width: number; rows?: number; lit?: number; color?: string;
}) {
  const seats = useMemo(() => {
    const all: { x: number; y: number }[] = [];
    for (let row = 0; row < rows; row++) {
      const radius = 70 + row * 30;
      const count = Math.round((Math.PI * radius) / 27);
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        if (Math.abs(t - 0.32) < 8 / radius || Math.abs(t - 0.68) < 8 / radius) continue; // allées
        const angle = Math.PI * (1 + t);
        all.push({ x: 400 + radius * Math.cos(angle), y: 400 + radius * Math.sin(angle) });
      }
    }
    return all;
  }, [rows]);
  const litSeats = new Set(Array.from({ length: lit }, (_, n) => (n * 47 + 13) % seats.length));

  return (
    <Svg width={width} height={(width * 426) / 820} viewBox="-10 -14 820 426" accessible={false}>
      <Rect x={368} y={386} width={64} height={12} rx={6} fill={color} />
      {seats.map((s, i) => (
        <Rect
          key={i} x={s.x - 7} y={s.y - 5} width={14} height={10} rx={4} fill={litSeats.has(i) ? colors.sun : color}
          transform={`rotate(${(Math.atan2(s.y - 400, s.x - 400) * 180) / Math.PI + 90} ${s.x} ${s.y})`}
        />
      ))}
    </Svg>
  );
}

export function LogoMark({ size = 30, color = colors.onNight }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Path d="M4.5 23a11.5 11.5 0 0 1 23 0" fill="none" stroke={color} strokeWidth={2.8} strokeLinecap="round" />
      <Path d="M10 23a6 6 0 0 1 12 0" fill="none" stroke={color} strokeWidth={2.8} strokeLinecap="round" />
      <Circle cx={16} cy={23} r={2.6} fill={colors.sun} />
    </Svg>
  );
}
