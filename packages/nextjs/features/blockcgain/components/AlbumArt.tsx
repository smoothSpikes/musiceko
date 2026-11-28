import { useId } from "react";
import type { ReactNode } from "react";
import { hashSeed, mulberry32 } from "~~/features/blockcgain/lib/rng";

/**
 * Generated cover art. Each seed always produces the same cover, so the UI has
 * real-looking artwork with no image hosting. Swap for <Image src={coverUrl}/>
 * once releases have uploaded covers.
 */

// [background A, background B, accent, highlight]
const PALETTES = [
  ["#1b1535", "#4a34a8", "#b9a4ff", "#efe9ff"],
  ["#2a1512", "#8a3b24", "#f0a46b", "#ffe9d3"],
  ["#0e2230", "#1f6f78", "#7fd6c9", "#e2fbf6"],
  ["#2a1220", "#8a2f66", "#f08fc0", "#ffe6f3"],
  ["#14221a", "#3f7a4d", "#b5e08a", "#f1ffe0"],
  ["#171b26", "#3b4a72", "#9db4ff", "#eef2ff"],
  ["#262017", "#8c7040", "#e8cf92", "#fff6df"],
  ["#0f0f12", "#2b2b36", "#a78bfa", "#f4f4f8"],
] as const;

export const AlbumArt = ({ seed, className = "" }: { seed: string; className?: string }) => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const h = hashSeed(seed);
  const rand = mulberry32(h);
  const [c0, c1, c2, c3] = PALETTES[h % PALETTES.length];
  const kind = Math.floor(rand() * 5);
  const angle = Math.floor(rand() * 360);
  const bg = `bg${uid}`;
  const sun = `sun${uid}`;

  let shapes: ReactNode;

  if (kind === 0) {
    const cx = 60 + rand() * 80;
    const cy = 60 + rand() * 80;
    shapes = (
      <>
        {Array.from({ length: 7 }, (_, i) => (
          <circle
            key={i}
            cx={cx}
            cy={cy}
            r={16 + i * 17}
            fill="none"
            stroke={c2}
            strokeOpacity={0.9 - i * 0.11}
            strokeWidth={i % 3 === 0 ? 3 : 1.2}
          />
        ))}
        <circle cx={cx} cy={cy} r={11} fill={c3} />
      </>
    );
  } else if (kind === 1) {
    const sy = 80 + rand() * 20;
    const sr = 48 + rand() * 22;
    shapes = (
      <>
        <circle cx={100} cy={sy} r={sr} fill={`url(#${sun})`} />
        {Array.from({ length: 6 }, (_, i) => (
          <rect key={i} x={0} y={sy + 6 + i * 12} width={200} height={2 + i * 1.6} fill={`url(#${bg})`} />
        ))}
      </>
    );
  } else if (kind === 2) {
    const phase = rand() * 6.28;
    const ring = 62 + rand() * 10;
    const dots: ReactNode[] = [];
    for (let gx = 0; gx < 10; gx++) {
      for (let gy = 0; gy < 10; gy++) {
        const d = Math.hypot(gx - 4.5, gy - 4.5);
        const r = Math.max(0.8, 7.5 - d * 1.2 + Math.sin(d * 2 + phase) * 1.5);
        dots.push(<circle key={`${gx}-${gy}`} cx={10 + gx * 20} cy={10 + gy * 20} r={r} fill={c2} fillOpacity={0.95} />);
      }
    }
    shapes = (
      <>
        {dots}
        <circle cx={100} cy={100} r={ring} fill="none" stroke={c3} strokeWidth={2} />
      </>
    );
  } else if (kind === 3) {
    const layers = Array.from({ length: 5 }, (_, i) => {
      const base = 70 + i * 26;
      const amp = 8 + rand() * 12;
      const fq = 0.03 + rand() * 0.04;
      const phs = rand() * 6.28;
      let d = `M0 200 L0 ${base}`;
      for (let x = 0; x <= 200; x += 5) d += ` L${x} ${(base + amp * Math.sin(x * fq + phs)).toFixed(1)}`;
      d += " L200 200 Z";
      return (
        <path key={i} d={d} fill={i % 2 ? c2 : c1} fillOpacity={0.55 + i * 0.09} />
      );
    });
    shapes = (
      <>
        <circle cx={150} cy={52} r={22} fill={c3} />
        {layers}
      </>
    );
  } else {
    const s = 200 / 3;
    const cells: ReactNode[] = [];
    for (let gy = 0; gy < 3; gy++) {
      for (let gx = 0; gx < 3; gx++) {
        const x = gx * s;
        const y = gy * s;
        const cx = x + s / 2;
        const cy = y + s / 2;
        const type = Math.floor(rand() * 4);
        const col = [c1, c2, c3][Math.floor(rand() * 3)];
        const rot = Math.floor(rand() * 4) * 90;
        const key = `${gx}-${gy}`;
        if (type === 0) {
          cells.push(<circle key={key} cx={cx} cy={cy} r={s / 2 - 4} fill={col} />);
        } else if (type === 1) {
          cells.push(
            <path
              key={key}
              d={`M${x} ${y} L${x + s} ${y} A${s} ${s} 0 0 1 ${x} ${y + s} Z`}
              fill={col}
              transform={`rotate(${rot} ${cx} ${cy})`}
            />,
          );
        } else if (type === 2) {
          cells.push(
            <rect key={key} x={x} y={y} width={s} height={s / 2} fill={col} transform={`rotate(${rot} ${cx} ${cy})`} />,
          );
        } else {
          cells.push(<circle key={key} cx={cx} cy={cy} r={s / 6} fill={col} />);
        }
      }
    }
    shapes = <>{cells}</>;
  }

  return (
    <svg
      viewBox="0 0 200 200"
      preserveAspectRatio="xMidYMid slice"
      className={`m-art ${className}`.trim()}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={bg}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="0"
          x2="200"
          y2="0"
          gradientTransform={`rotate(${angle} 100 100)`}
        >
          <stop offset="0" stopColor={c0} />
          <stop offset="1" stopColor={c1} />
        </linearGradient>
        <linearGradient id={sun} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c3} />
          <stop offset="1" stopColor={c2} />
        </linearGradient>
      </defs>
      <rect width="200" height="200" fill={`url(#${bg})`} />
      {shapes}
    </svg>
  );
};
