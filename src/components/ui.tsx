import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { Quote } from "@/lib/content";
import type { DiskId } from "@/lib/disks";

/** Ancienne API des dégradés : ne fait plus rien (gardée pour ne pas toucher chaque page). */
export function g(_id?: DiskId, _gx?: string, _gy?: string): CSSProperties {
  return {};
}

function hash(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Avatar : une grille perforée (comme une grille de haut-parleur), propre à chaque prénom. */
export function Avatar({ seed, size = 56 }: { seed: string; size?: number; disk?: DiskId }) {
  const h = hash(seed);
  const dots: { x: number; y: number; on: boolean }[] = [];
  for (let y = 0; y < 5; y++)
    for (let x = 0; x < 5; x++) {
      const mx = x < 3 ? x : 4 - x; // symétrie verticale
      dots.push({ x, y, on: ((h >>> (y * 3 + mx)) & 1) === 1 });
    }
  return (
    <svg className="avatar" viewBox="0 0 60 60" width={size} height={size} aria-hidden>
      <rect width="60" height="60" fill="var(--bg)" />
      <rect x="0.5" y="0.5" width="59" height="59" fill="none" stroke="var(--line-2)" />
      {dots.map((d) => (
        <circle key={`${d.x}-${d.y}`} cx={12 + d.x * 9} cy={12 + d.y * 9} r={d.on ? 3.4 : 1.6} fill={d.on ? "var(--ink)" : "var(--mute)"} />
      ))}
    </svg>
  );
}

/** Règle graduée avec un repère orange (value entre 0 et 1). */
export function Ticks({ value, count = 41 }: { value?: number; count?: number }) {
  return (
    <div className="ticks" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <i key={i} className={i % 5 === 0 ? "major" : ""} style={{ left: `${(i / (count - 1)) * 100}%`, height: i % 5 === 0 ? "100%" : "50%" }} />
      ))}
      {value != null ? <span className="mark" style={{ left: `${Math.min(1, Math.max(0, value)) * 100}%` }} /> : null}
    </div>
  );
}

/** Cadran à aiguille, 270° de course (value entre 0 et 1). */
export function Dial({ value, size = 92 }: { value: number; size?: number }) {
  const v = Math.min(1, Math.max(0, value));
  const ticks = Array.from({ length: 28 }, (_, i) => -135 + (270 * i) / 27);
  return (
    <svg className="dial" viewBox="0 0 100 100" width={size} height={size} aria-hidden>
      <circle cx="50" cy="50" r="30" fill="var(--bg-2)" stroke="var(--line-2)" />
      {ticks.map((a, i) => (
        <line key={i} x1="50" y1={i % 9 === 0 ? 5 : 9} x2="50" y2="14" stroke="var(--ink)" strokeWidth={i % 9 === 0 ? 1.6 : 0.8} opacity={i % 9 === 0 ? 0.9 : 0.45} transform={`rotate(${a} 50 50)`} />
      ))}
      <g className="needle" style={{ transform: `rotate(${-135 + 270 * v}deg)` }}>
        <line x1="50" y1="50" x2="50" y2="22" stroke="var(--signal)" strokeWidth="2.4" strokeLinecap="square" />
      </g>
      <circle cx="50" cy="50" r="4" fill="var(--ink)" />
    </svg>
  );
}

export function Stat({ title, sub, value, unit, foot, ratio }: { disk?: DiskId; title: string; sub?: string; value: ReactNode; unit?: string; foot?: string; ratio?: number; gx?: string; gy?: string }) {
  return (
    <div className="gcard">
      <div className="t">
        {title}
        {sub ? <span>{sub}</span> : null}
      </div>
      <div className="instr">
        <div className="big">
          {value}
          {unit ? <sup>{unit}</sup> : null}
        </div>
        {ratio != null ? <Dial value={ratio} /> : null}
      </div>
      {foot ? <div className="foot">{foot}</div> : <span />}
    </div>
  );
}

export function Force({ n, total }: { n: number; total: number }) {
  return (
    <div className="force" title={`${n} interviews sur ${total}`}>
      <div className="row">
        <span>Force</span>
        <span>
          <b>{n}</b>/{total} interviews
        </span>
      </div>
      <div className="bar">
        {Array.from({ length: Math.max(total, 1) }, (_, i) => (
          <span key={i} className={i < n ? "on" : ""} />
        ))}
      </div>
    </div>
  );
}

export function sourceHref(slug: string) {
  return slug.startsWith("persona-") ? `/personas/${slug}` : slug.startsWith("journey-") ? `/journeys/${slug}` : `/recherche/${slug}`;
}

export function Source({ slug }: { slug?: string }) {
  if (!slug) return null;
  return (
    <Link className="link" href={sourceHref(slug)}>
      {slug}
    </Link>
  );
}

export function Verbatim({ q }: { q: Quote }) {
  return (
    <div className="quote">
      « {q.text} »{q.source ? <span className="src">↳ <Source slug={q.source} /></span> : null}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="empty">
      <h3 style={{ color: "var(--ink)", marginBottom: 10 }}>{title}</h3>
      {children}
    </div>
  );
}

export function Header({ n, title, soft, lede, fictif, children }: { n: string; title: string; soft?: string; lede?: ReactNode; fictif?: boolean; children?: ReactNode }) {
  return (
    <header className="head">
      <div>
        <div className="idx">N° {n}</div>
        <h1 className="display">
          <span className="ln">
            <span>{title}</span>
          </span>
          {soft ? (
            <span className="ln soft">
              <span>{soft}</span>
            </span>
          ) : null}
        </h1>
        {lede ? <p>{lede}</p> : null}
      </div>
      <div className="aside">
        {fictif ? <span className="fictif" title="Le vrai contenu de cette section est encore vide : ces données viennent de demo/">Données fictives</span> : null}
        {children}
      </div>
    </header>
  );
}

export function Solidite({ v }: { v: string }) {
  if (!v) return null;
  const k = v.toLowerCase().startsWith("frag") ? "fragile" : v.toLowerCase().startsWith("sol") ? "solide" : "moyenne";
  const n = k === "fragile" ? 1 : k === "solide" ? 3 : 2;
  return (
    <span className={`badge ${k}`} title={`Solidité : ${v}`}>
      {[0, 1, 2].map((i) => (
        <i key={i} className={i < n ? "on" : ""} />
      ))}
      <span>{v}</span>
    </span>
  );
}

export const pad2 = (n: number) => String(n).padStart(2, "0");
