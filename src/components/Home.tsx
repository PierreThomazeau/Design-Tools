"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { DISKS, type DiskId } from "@/lib/disks";
import { BOOT_KEY, EJECT_KEY } from "@/lib/keys";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

export type Counts = Record<DiskId, number>;

const EASE = "cubic-bezier(.7,0,.2,1)";
const pad2 = (n: number) => String(n).padStart(2, "0");

export default function Home({ counts, demo, built }: { counts: Counts; demo: boolean; built: string }) {
  const router = useRouter();
  const shutter = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<DiskId | null>(null);
  const [inserted, setInserted] = useState<DiskId | null>(null);
  const [pressed, setPressed] = useState<{ n: number; at: number } | null>(null);
  const [boot, setBoot] = useState<{ ejected: DiskId | null; reduce: boolean } | null>(null);

  // Revient-on d'une page ? Alors le volet est fermé : il remonte, et la cartouche ressort.
  useLayoutEffect(() => {
    const raw = sessionStorage.getItem(EJECT_KEY) as DiskId | null;
    sessionStorage.removeItem(EJECT_KEY);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ejected = raw && DISKS.some((d) => d.id === raw) ? raw : null;
    setBoot({ ejected, reduce });
    if (ejected && !reduce && shutter.current)
      shutter.current.animate([{ transform: "translateY(0)" }, { transform: "translateY(-101%)" }], { duration: 640, delay: 60, easing: EASE, fill: "backwards" });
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

  // Touches 1 à 6 : la touche correspondante s'enfonce sur le lecteur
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

  const loaded = (id: DiskId) => {
    sessionStorage.setItem(BOOT_KEY, id);
    const go = () => router.push(DISKS.find((d) => d.id === id)!.href);
    if (!shutter.current) return go();
    const a = shutter.current.animate([{ transform: "translateY(-101%)" }, { transform: "translateY(0)" }], { duration: 420, easing: EASE, fill: "forwards" });
    a.onfinish = go;
  };

  const total = counts.recherche;
  const active = DISKS.find((d) => d.id === (inserted ?? hover));

  return (
    <div className="home" data-loading={inserted ? "true" : undefined} data-return={boot?.ejected ? "true" : undefined}>
      <span className="rule v" style={{ left: "33.333%" }} />
      <span className="rule v" style={{ right: "238px" }} />
      <span className="rule h" style={{ top: "58%" }} />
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
          onLoaded={loaded}
        />
      ) : null}
      <div className="home-overlay">
        <header className="home-top">
          <span className="brand">
            <span className="mark">DT</span>
            <span className="name">Design Tools</span>
          </span>
          <span className="lab">
            Lecteur de recherche <b>DT-1</b>
          </span>
        </header>
        <div className="home-title">
          <h1 className="display">
            <span className="ln">
              <span>Design</span>
            </span>
            <span className="ln">
              <span>Discovery</span>
            </span>
          </h1>
        </div>
        <div className="home-desc">
          <i className="sq" />
          <p>Une cartouche par étape du process. Insère-la dans le lecteur pour ouvrir la recherche.</p>
        </div>
        <div className="home-side">
          <div className="lab">
            Source
            <br />
            <b>// {demo ? "données fictives (demo/)" : "inbox/ + synthese/"}</b>
          </div>
          <div className="lab">
            Corpus
            <br />
            <b>// {pad2(total)} interviews</b>
          </div>
          <div className="lab">
            Lecture
            <br />
            <b>// {active ? `N° ${pad2(DISKS.indexOf(active) + 1)} ${active.court}` : "en attente"}</b>
          </div>
          <div className="lab">
            Build
            <br />
            <b>// {built}</b>
          </div>
        </div>
        <div className="home-hint lab">Glisser une cartouche vers le lecteur · ou touches 1 à {DISKS.length}</div>
        <nav className="home-index" aria-label="Cartouches">
          {DISKS.map((d, i) => (
            <Link
              key={d.id}
              href={d.href}
              style={{ ["--i" as string]: i }}
              data-active={hover === d.id || inserted === d.id}
              onMouseEnter={() => setHover(d.id)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(d.id)}
              onBlur={() => setHover(null)}
              onClick={(e) => {
                e.preventDefault();
                insert(d.id);
              }}
            >
              <span className="top">
                <span className="idx">N° {pad2(i + 1)}</span>
                <i className="sq" />
              </span>
              <strong>{d.court}</strong>
              <em>{pad2(counts[d.id])}</em>
            </Link>
          ))}
        </nav>
      </div>
      <div className="shutter" ref={shutter} aria-hidden />
    </div>
  );
}
