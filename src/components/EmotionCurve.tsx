/** Courbe d'émotion lissée sur une règle graduée (-2 à +2). */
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
  const minY = pts.length ? Math.max(...pts.map((p) => p[1])) : 0;
  return (
    <svg className="emo-curve" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Courbe d'émotion">
      {Array.from({ length: 81 }, (_, i) => (
        <line key={i} x1={(W / 80) * i} x2={(W / 80) * i} y1={H - bottom + 14} y2={H - bottom + (i % 10 === 0 ? 2 : 8)} stroke="var(--ink)" opacity={i % 10 === 0 ? 0.7 : 0.3} />
      ))}
      <line x1="0" x2={W} y1={y(0)} y2={y(0)} stroke="var(--ink)" opacity="0.25" strokeDasharray="2 6" />
      {d ? <path className="curve" d={d} pathLength={1} fill="none" stroke="var(--ink)" strokeWidth={compact ? 2 : 2.5} /> : null}
      {pts.map(([px, py], i) => {
        const r = compact ? 5 : 7;
        const low = py === minY; // point le plus bas : le moment le plus pénible
        return <rect key={i} className="pt" style={{ ["--i" as string]: i }} x={px - r} y={py - r} width={r * 2} height={r * 2} fill={low ? "var(--signal)" : "var(--bg-3)"} stroke={low ? "var(--signal)" : "var(--ink)"} strokeWidth="2" />;
      })}
      {!compact
        ? steps.map((s, i) => (
            <text key={i} x={x(i)} y={H - 12} textAnchor="middle" fontSize="13" fill="var(--ink-2)" fontFamily="IBM Plex Mono, monospace" letterSpacing="0.06em">
              {(s.length > 22 ? s.slice(0, 21) + "…" : s).toUpperCase()}
            </text>
          ))
        : null}
    </svg>
  );
}
