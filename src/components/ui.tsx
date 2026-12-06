import Link from "next/link";
import type { Quote } from "@/lib/content";

/** Avatar pixel déterministe (identicon 5x5 symétrique) à partir d'un prénom. */
export function Avatar({ seed, size = 96 }: { seed: string; size?: number }) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const cells: [number, number][] = [];
  for (let y = 0; y < 5; y++)
    for (let x = 0; x < 3; x++) {
      if ((h >>> (y * 3 + x)) & 1) {
        cells.push([x, y]);
        if (x < 2) cells.push([4 - x, y]);
      }
    }
  return (
    <svg className="avatar" viewBox="-1 -1 7 7" width={size} height={size} aria-hidden>
      <rect x="-1" y="-1" width="7" height="7" fill="#0b120d" />
      {cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#6cf08a" />
      ))}
    </svg>
  );
}

export function Force({ n, total }: { n: number; total: number }) {
  return (
    <div className="force" title={`${n} interviews sur ${total}`}>
      <div className="bar">
        {Array.from({ length: Math.max(total, 1) }, (_, i) => (
          <span key={i} className={i < n ? "on" : ""} />
        ))}
      </div>
      {n}/{total} interviews
    </div>
  );
}

export function Source({ slug }: { slug?: string }) {
  if (!slug) return null;
  const href = slug.startsWith("persona-") ? `/personas/${slug}` : slug.startsWith("journey-") ? `/journeys/${slug}` : `/recherche/${slug}`;
  return <Link href={href}>[[{slug}]]</Link>;
}

export function Verbatim({ q }: { q: Quote }) {
  return (
    <blockquote>
      « {q.text} »{q.source ? <> — <Source slug={q.source} /></> : null}
    </blockquote>
  );
}

export function Empty({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children}
      <p className="prompt" style={{ marginTop: 14 }}>
        EN ATTENTE DE DONNÉES<span className="cursor" />
      </p>
    </div>
  );
}

export function Header({ title, lede, children }: { title: string; lede?: string; children?: React.ReactNode }) {
  return (
    <header>
      <h1>{title}</h1>
      {lede ? <p className="lede">{lede}</p> : null}
      {children}
    </header>
  );
}

export function Solidite({ v }: { v: string }) {
  if (!v) return null;
  const k = v.toLowerCase().startsWith("frag") ? "fragile" : v.toLowerCase().startsWith("sol") ? "solide" : "moyenne";
  return <span className={`badge ${k}`}>{v.toUpperCase()}</span>;
}
