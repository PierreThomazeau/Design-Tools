/** Courbe d'émotion lissée sur une règle graduée (😡 -2 … 😀 +2). */
export default function EmotionCurve({ steps, values, compact }: { steps: string[]; values: (number | null)[]; compact?: boolean }) {
  const n = Math.max(steps.length, 1);
  const W = 1000;
  const H = compact ? 140 : 260;
  const top = 20;
  const bottom = compact ? 30 : 60;
  const x = (i: number) => (W / n) * (i + 0.5);
  const y = (v: number) => top + ((2 - v) / 4) * (H - top - bottom);
  const pts = values.map((v, i) => (v == null ? null : ([x(i), y(v)] as [number, number]))).filter((p): p is [number, number] => !!p);
  let d = "";
  pts.forEach(([px, py], i) => {
    if (!i) d = `M${px},${py}`;
    else {
      const [qx, qy] = pts[i - 1];
      const cx = (qx + px) / 2;
      d += ` C${cx},${qy} ${cx},${py} ${px},${py}`;
    }
  });
  const id = `emo-${compact ? "c" : "f"}-${n}`;
  return (
    <svg className="emo-curve" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Courbe d'émotion">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#a6eba0" />
          <stop offset="0.5" stopColor="#d4e04a" />
          <stop offset="1" stopColor="#ff7a93" />
        </linearGradient>
      </defs>
      {Array.from({ length: 81 }, (_, i) => (
        <line key={i} x1={(W / 80) * i} x2={(W / 80) * i} y1={H - bottom + 14} y2={H - bottom + (i % 10 === 0 ? 2 : 8)} stroke="rgba(255,255,255,.35)" />
      ))}
      <line x1="0" x2={W} y1={y(0)} y2={y(0)} stroke="rgba(255,255,255,.15)" strokeDasharray="2 6" />
      {d ? <path d={d} pathLength={1} fill="none" stroke={`url(#${id})`} strokeWidth={compact ? 3 : 4} strokeLinecap="round" /> : null}
      {pts.map(([px, py], i) => (
        <circle key={i} style={{ ["--i" as string]: i }} cx={px} cy={py} r={compact ? 5 : 7} fill="#0b0b0b" stroke="#fff" strokeWidth="2" />
      ))}
      {!compact
        ? steps.map((s, i) => (
            <text key={i} x={x(i)} y={H - 12} textAnchor="middle" fontSize="15" fill="rgba(255,255,255,.6)" fontFamily="Inter Tight, sans-serif">
              {s.length > 22 ? s.slice(0, 21) + "…" : s}
            </text>
          ))
        : null}
    </svg>
  );
}
