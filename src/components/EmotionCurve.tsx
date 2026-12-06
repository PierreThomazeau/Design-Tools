/** Courbe d'émotion en escalier pixel (😡 -2 … 😀 +2). */
export default function EmotionCurve({ steps, values, compact }: { steps: string[]; values: (number | null)[]; compact?: boolean }) {
  const n = Math.max(steps.length, 1);
  const W = 200 * n;
  const H = compact ? 60 : 120;
  const y = (v: number) => H / 2 - (v / 2) * (H / 2 - 10);
  const pts = values.map((v, i) => (v == null ? null : ([i * 200 + 100, y(v)] as const)));
  const defined = pts.filter((p): p is readonly [number, number] => !!p);
  const path = defined.map(([x, yy], i) => `${i ? "L" : "M"}${x},${yy}`).join(" ");
  const faces = ["😡", "🙁", "😐", "🙂", "😀"];
  return (
    <svg className="emo-curve" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Courbe d'émotion">
      <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="#3d9a56" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
      {path ? <path d={path} fill="none" stroke="#6cf08a" strokeWidth="3" vectorEffect="non-scaling-stroke" /> : null}
      {defined.map(([x, yy], i) => (
        <rect key={i} x={x - 5} y={yy - 5} width="10" height="10" fill="#b6ffc6" />
      ))}
      {!compact
        ? values.map((v, i) =>
            v == null ? null : (
              <text key={i} x={i * 200 + 100} y={y(v) - 12} textAnchor="middle" fontSize="22">
                {faces[v + 2]}
              </text>
            ),
          )
        : null}
    </svg>
  );
}
