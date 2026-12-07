"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { DISKS } from "@/lib/disks";
import { BOOT_KEY, EJECT_KEY } from "@/lib/keys";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const EASE = "cubic-bezier(.7,0,.2,1)";

export default function ScreenBar() {
  const path = usePathname();
  const router = useRouter();
  const disk = DISKS.find((d) => path === d.href || path.startsWith(d.href + "/"));
  const tabs = useRef<HTMLDivElement>(null);
  const shutter = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);

  // Arrivée depuis le lecteur : le volet, fermé, remonte et découvre la page
  useLayoutEffect(() => {
    if (!sessionStorage.getItem(BOOT_KEY)) return;
    sessionStorage.removeItem(BOOT_KEY);
    if (!shutter.current || reduced()) return;
    shutter.current.animate([{ transform: "translateY(0)" }, { transform: "translateY(-101%)" }], { duration: 640, delay: 80, easing: EASE, fill: "backwards" });
  }, []);

  // L'onglet actif est un seul bloc qui glisse d'un onglet à l'autre
  useLayoutEffect(() => {
    const el = tabs.current?.querySelector<HTMLElement>('a[aria-current="page"]');
    setPill(el ? { x: el.offsetLeft, w: el.offsetWidth } : null);
  }, [path]);
  useEffect(() => {
    const onResize = () => {
      const el = tabs.current?.querySelector<HTMLElement>('a[aria-current="page"]');
      if (el) setPill({ x: el.offsetLeft, w: el.offsetWidth });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Éjecter : le volet descend sur la page, puis la cartouche ressort du lecteur
  const eject = (e: React.MouseEvent) => {
    e.preventDefault();
    if (disk) sessionStorage.setItem(EJECT_KEY, disk.id);
    if (!shutter.current || reduced()) return router.push("/");
    router.prefetch("/");
    const a = shutter.current.animate([{ transform: "translateY(-101%)" }, { transform: "translateY(0)" }], { duration: 420, easing: EASE, fill: "forwards" });
    a.onfinish = () => router.push("/");
  };

  const n = disk ? String(DISKS.indexOf(disk) + 1).padStart(2, "0") : "";
  return (
    <>
      <div className="shutter" ref={shutter} aria-hidden />
      <nav className="topbar" aria-label="Navigation">
        <Link className="key" href="/" title="Retour au lecteur" onClick={eject}>
          <span aria-hidden>⏏</span> Éjecter
        </Link>
        <div className="tabs" ref={tabs}>
          {pill ? <span className="tab-pill" style={{ transform: `translateX(${pill.x}px)`, width: pill.w }} aria-hidden /> : null}
          {DISKS.map((d, i) => (
            <Link key={d.id} href={d.href} aria-current={d === disk ? "page" : undefined}>
              <span className="n">{String(i + 1).padStart(2, "0")}</span>
              {d.court}
            </Link>
          ))}
        </div>
        <span className="where lab">
          {disk ? (
            <>
              <b>N° {n}</b>&nbsp;// {disk.skill}
            </>
          ) : null}
        </span>
      </nav>
    </>
  );
}
