import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { Quote } from "@/lib/content";
import { diskById, type DiskId } from "@/lib/disks";

/** Variables CSS du dégradé d'une disquette. */
export function g(id: DiskId, gx?: string, gy?: string): CSSProperties {
  const d = diskById(id);
  return { ["--g1" as string]: d.color, ["--g2" as string]: d.ink, ["--gx" as string]: gx, ["--gy" as string]: gy };
}

function hash(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Avatar : identicon pixel (clin d'œil rétro) sur un dégradé flou. */
export function Avatar({ seed, size = 72, disk = "recherche" }: { seed: string; size?: number; disk?: DiskId }) {
  const h = hash(seed);
  const d = diskById(disk);
  const cells: [number, number][] = [];
  for (let y = 0; y < 5; y++)
    for (let x = 0; x < 3; x++)
      if ((h >>> (y * 3 + x)) & 1) {
        cells.push([x, y]);
        if (x < 2) cells.push([4 - x, y]);
      }
  const id = `av-${h.toString(36)}`;
  return (
    <svg className="avatar" viewBox="0 0 70 70" width={size} height={size} aria-hidden>
      <defs>
        <radialGradient id={id} cx={`${30 + (h % 40)}%`} cy="40%" r="75%">
          <stop offset="0" stopColor={d.color} />
          <stop offset="1" stopColor={d.ink} />
        </radialGradient>
      </defs>
      <rect width="70" height="70" fill={`url(#${id})`} />
      {cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={20 + x * 6} y={20 + y * 6} width="6" height="6" fill="#fff" opacity="0.92" />
      ))}
    </svg>
  );
}

/** Règle graduée avec un repère (value entre 0 et 1). */
export function Ticks({ value, count = 41 }: { value?: number; count?: number }) {
  return (
    <div className="ticks" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <i key={i} className={i % 5 === 0 ? "major" : ""} style={{ left: `${(i / (count - 1)) * 100}%`, height: i % 5 === 0 ? "100%" : "55%" }} />
      ))}
      {value != null ? <span className="mark" style={{ left: `${Math.min(1, Math.max(0, value)) * 100}%` }} /> : null}
    </div>
  );
}

export function Stat({ disk, title, sub, value, unit, foot, ratio, gx, gy }: { disk: DiskId; title: string; sub?: string; value: ReactNode; unit?: string; foot?: string; ratio?: number; gx?: string; gy?: string }) {
  return (
    <div className="gcard" style={g(disk, gx, gy)}>
      <div className="t">
        {title}
        {sub ? <span>{sub}</span> : null}
      </div>
      <div>
        <div className="big">
          {value}
          {unit ? <sup>{unit}</sup> : null}
        </div>
        {ratio != null ? <Ticks value={ratio} /> : null}
      </div>
      {foot ? <div className="foot">{foot}</div> : <span />}
    </div>
  );
}

export function Force({ n, total }: { n: number; total: number }) {
  return (
    <div className="force" title={`${n} interviews sur ${total}`}>
      <div className="row">
        <span>FORCE</span>
        <span>
          {n}/{total} interviews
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
        <div className="idx">{`{${n}}`}</div>
        <h1>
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
  return <span className={`badge ${k}`}>{v}</span>;
}

export const pad2 = (n: number) => String(n).padStart(2, "0");
