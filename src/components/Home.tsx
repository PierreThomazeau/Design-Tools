"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { DISKS, type DiskId } from "@/lib/disks";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

export type Counts = Record<DiskId, number>;

export default function Home({ counts, demo }: { counts: Counts; demo: boolean }) {
  const router = useRouter();
  const [hover, setHover] = useState<DiskId | null>(null);
  const [inserted, setInserted] = useState<DiskId | null>(null);

  const insert = useCallback(
    (id: DiskId) => {
      if (inserted) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const href = DISKS.find((d) => d.id === id)!.href;
      router.prefetch(href);
      if (reduce) return router.push(href);
      setInserted(id);
    },
    [inserted, router],
  );

  // Raccourcis clavier 1-6
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= DISKS.length) insert(DISKS[n - 1].id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [insert]);

  return (
    <div className="home" data-loading={inserted ? "true" : undefined}>
      <Scene
        counts={counts}
        hover={hover}
        inserted={inserted}
        onHover={setHover}
        onInsert={insert}
        onLoaded={(id) => router.push(DISKS.find((d) => d.id === id)!.href)}
      />
      <div className="home-overlay">
        <div className="home-top">
          <span className="brand">
            <i>
              <b />
              <b />
              <b />
            </i>
            Design-Tools
          </span>
          <span className="idx">{"{v1.0}"} continuous discovery</span>
        </div>
        <div className="home-title">
          <h1>
            <span>Design</span>
            <span>discovery</span>
            <span className="soft">en disquettes</span>
          </h1>
          <p>Chaque skill du process tient sur un disque. Insère-le dans la machine pour lire la recherche.</p>
        </div>
        <nav className="home-index" aria-label="Disquettes">
          {DISKS.map((d, i) => (
            <Link
              key={d.id}
              href={d.href}
              data-active={hover === d.id}
              onMouseEnter={() => setHover(d.id)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(d.id)}
              onBlur={() => setHover(null)}
              onClick={(e) => {
                e.preventDefault();
                insert(d.id);
              }}
            >
              <span className="idx">{`{0${i + 1}}`}</span>
              <strong>
                <span className="dot" style={{ background: d.color, color: d.color }} />
                {d.court}
              </strong>
              <em>{String(counts[d.id]).padStart(2, "0")}</em>
            </Link>
          ))}
        </nav>
        <div className="home-foot">
          <span>Clique une disquette · touches 1 à {DISKS.length}</span>
          <span>{demo ? "Mode démo · contenu fictif" : "Lu depuis le repo GitHub à chaque déploiement"}</span>
        </div>
      </div>
    </div>
  );
}
