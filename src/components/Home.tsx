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
      <div className="home-title">
        <h1>
          DESIGN
          <br />
          TOOLS
        </h1>
        <p>Continuous discovery de Pierre. Insère une disquette pour lire la recherche.{demo ? " (démo)" : ""}</p>
      </div>
      <div className="home-hint">
        clic sur une disquette
        <br />
        ou touches 1 à {DISKS.length}
      </div>
      <nav className="disk-nav" aria-label="Disquettes">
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
            <i style={{ background: d.color }} />
            {d.skill === d.court.toUpperCase() ? d.skill : `${d.skill} · ${d.court}`}
            <kbd>{i + 1}</kbd>
          </Link>
        ))}
      </nav>
    </div>
  );
}
