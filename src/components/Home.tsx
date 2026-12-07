"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { DISKS, type DiskId } from "@/lib/disks";
import { BOOT_KEY, EJECT_KEY } from "@/lib/keys";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

export type Counts = Record<DiskId, number>;


export default function Home({ counts, demo }: { counts: Counts; demo: boolean }) {
  const router = useRouter();
  const [hover, setHover] = useState<DiskId | null>(null);
  const [inserted, setInserted] = useState<DiskId | null>(null);
  const [pressed, setPressed] = useState<{ n: number; at: number } | null>(null);
  const [boot, setBoot] = useState<{ ejected: DiskId | null; reduce: boolean } | null>(null);

  // Lu une seule fois au montage : revient-on d'une page (disquette à éjecter) ?
  useEffect(() => {
    const ejected = sessionStorage.getItem(EJECT_KEY) as DiskId | null;
    sessionStorage.removeItem(EJECT_KEY);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setBoot({ ejected: ejected && DISKS.some((d) => d.id === ejected) ? ejected : null, reduce });
  }, []);

  const insert = useCallback(
    (id: DiskId) => {
      if (inserted) return;
      const href = DISKS.find((d) => d.id === id)!.href;
      router.prefetch(href);
      if (boot?.reduce) return router.push(href);
      setInserted(id);
    },
    [inserted, router, boot],
  );

  // Raccourcis clavier 1-6 (la touche du clavier 3D s'enfonce aussi)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= DISKS.length) {
        setPressed({ n: n - 1, at: performance.now() });
        insert(DISKS[n - 1].id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [insert]);

  return (
    <div className="home" data-loading={inserted ? "true" : undefined} data-return={boot?.ejected ? "true" : undefined}>
      {boot ? (
        <Scene
          counts={counts}
          hover={hover}
          inserted={inserted}
          ejected={boot.ejected}
          pressed={pressed}
          reduce={boot.reduce}
          onHover={setHover}
          onInsert={insert}
          onLoaded={(id) => {
            sessionStorage.setItem(BOOT_KEY, id);
            router.push(DISKS.find((d) => d.id === id)!.href);
          }}
        />
      ) : null}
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
            <span className="ln">
              <span>Design</span>
            </span>
            <span className="ln">
              <span>discovery</span>
            </span>
            <span className="ln soft">
              <span>en disquettes</span>
            </span>
          </h1>
          <p>Chaque skill du process tient sur un disque. Glisse-le dans la machine pour lire la recherche.</p>
        </div>
        <nav className="home-index" aria-label="Disquettes">
          {DISKS.map((d, i) => (
            <Link
              key={d.id}
              href={d.href}
              style={{ ["--i" as string]: i }}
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
          <span>Glisse ou clique une disquette · touches 1 à {DISKS.length}</span>
          <span>{demo ? "Mode démo · contenu fictif" : "Lu depuis le repo GitHub à chaque déploiement"}</span>
        </div>
      </div>
    </div>
  );
}
