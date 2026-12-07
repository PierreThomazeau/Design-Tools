"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { DISKS } from "@/lib/disks";
import { BOOT_KEY, EJECT_KEY } from "@/lib/keys";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function ScreenBar() {
  const path = usePathname();
  const router = useRouter();
  const disk = DISKS.find((d) => path === d.href || path.startsWith(d.href + "/"));
  const tabs = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);

  // Allumage cathodique quand on arrive depuis l'ordinateur (disquette insérée)
  useLayoutEffect(() => {
    if (!sessionStorage.getItem(BOOT_KEY)) return;
    sessionStorage.removeItem(BOOT_KEY);
    const screen = document.querySelector<HTMLElement>(".screen");
    if (!screen || reduced()) return;
    screen.animate(
      [
        { transform: "scale(1.02, 0.004)", filter: "brightness(6)", opacity: 1 },
        { transform: "scale(1, 0.004)", filter: "brightness(4)", offset: 0.25 },
        { transform: "scale(1, 1)", filter: "brightness(1.4)", offset: 0.7 },
        { transform: "scale(1, 1)", filter: "brightness(1)" },
      ],
      { duration: 620, easing: "cubic-bezier(.2,.8,.2,1)" },
    );
  }, []);

  // Pastille de l'onglet actif : glisse d'un onglet à l'autre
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

  // Éjecter : l'écran s'éteint (il se replie en un trait), puis la disquette ressort de l'ordinateur
  const eject = (e: React.MouseEvent) => {
    e.preventDefault();
    if (disk) sessionStorage.setItem(EJECT_KEY, disk.id);
    const screen = document.querySelector<HTMLElement>(".screen");
    if (!screen || reduced()) return router.push("/");
    router.prefetch("/");
    const a = screen.animate(
      [
        { transform: "scale(1, 1)", filter: "brightness(1)", offset: 0 },
        { transform: "scale(1, 0.004)", filter: "brightness(3)", offset: 0.55 },
        { transform: "scale(0, 0.004)", filter: "brightness(5)", offset: 1 },
      ],
      { duration: 420, easing: "cubic-bezier(.6,0,.4,1)", fill: "forwards" },
    );
    a.onfinish = () => router.push("/");
  };

  return (
    <nav className="topbar" aria-label="Navigation">
      <Link className="pill" href="/" title="Retour à l'ordinateur" onClick={eject}>
        ⏏ Éjecter
      </Link>
      <div className="tabs" ref={tabs}>
        {pill ? <span className="tab-pill" style={{ transform: `translateX(${pill.x}px)`, width: pill.w }} aria-hidden /> : null}
        {DISKS.map((d) => (
          <Link key={d.id} href={d.href} aria-current={d === disk ? "page" : undefined}>
            <span className="dot" style={{ background: `radial-gradient(${d.color}, ${d.ink})` }} />
            {d.court}
          </Link>
        ))}
      </div>
      {disk ? (
        <span className="disk-chip" key={disk.id}>
          <span className="mini" style={{ background: `radial-gradient(circle at 50% 35%, ${disk.color}, ${disk.ink})` }} />
          <span className="pix">{disk.skill}</span>
        </span>
      ) : (
        <span />
      )}
    </nav>
  );
}
