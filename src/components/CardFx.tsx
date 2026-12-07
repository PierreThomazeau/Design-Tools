"use client";
// Effets des pages, en un seul composant pour ne pas transformer chaque carte en composant client :
// - les cartes s'inclinent en 3D vers le pointeur, avec un reflet qui suit (ressorts, pas de CSS transition) ;
// - les grands chiffres des cartes défilent depuis 0 à l'arrivée.
// Rien ne tourne sur écran tactile ni avec « réduire les animations ».
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { CALM, Spring, type SpringCfg } from "@/lib/spring";

const SEL = ".gcard, .panel";
const TILT: SpringCfg = { response: 0.32, damping: 0.82 };

type Fx = { rx: Spring; ry: Spring; lift: Spring; gx: number; gy: number; glare: HTMLElement };

export default function CardFx() {
  const path = usePathname();

  // Inclinaison 3D
  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduce) return;
    const fx = new Map<HTMLElement, Fx>();
    let active: HTMLElement | null = null;
    let raf = 0;
    let last = performance.now();

    const get = (el: HTMLElement) => {
      let f = fx.get(el);
      if (!f) {
        const glare = document.createElement("span");
        glare.className = "glare";
        glare.setAttribute("aria-hidden", "true");
        el.appendChild(glare);
        f = { rx: new Spring(0), ry: new Spring(0), lift: new Spring(0), gx: 50, gy: 50, glare };
        fx.set(el, f);
      }
      return f;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      let moving = false;
      fx.forEach((f, el) => {
        f.rx.step(dt, TILT);
        f.ry.step(dt, TILT);
        f.lift.step(dt, CALM);
        const still = Math.abs(f.rx.x) + Math.abs(f.ry.x) + Math.abs(f.lift.x - f.lift.target) < 0.01 && el !== active;
        if (still) {
          el.style.transform = "";
          f.glare.style.opacity = "0";
          return;
        }
        moving = true;
        el.style.transform = `perspective(900px) rotateX(${f.rx.x}deg) rotateY(${f.ry.x}deg) translate3d(0, ${-f.lift.x * 4}px, ${f.lift.x * 18}px)`;
        f.glare.style.opacity = String(f.lift.x * 0.9);
        f.glare.style.background = `radial-gradient(420px circle at ${f.gx}% ${f.gy}%, rgba(255,255,255,.16), transparent 45%)`;
      });
      raf = moving ? requestAnimationFrame(tick) : 0;
    };
    const kick = () => {
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    const leave = (el: HTMLElement) => {
      const f = fx.get(el);
      if (!f) return;
      f.rx.target = 0;
      f.ry.target = 0;
      f.lift.target = 0;
    };

    const onMove = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.(SEL) as HTMLElement | null;
      if (el !== active && active) leave(active);
      active = el;
      if (!el) return kick();
      const r = el.getBoundingClientRect();
      // l'inclinaison est mesurée sur la carte au repos, sans la transformation en cours
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      const f = get(el);
      const k = Math.min(1, 320 / Math.max(r.width, r.height)); // grandes cartes : inclinaison plus douce
      f.rx.target = -ny * 9 * k;
      f.ry.target = nx * 11 * k;
      f.lift.target = 1;
      f.gx = (nx + 0.5) * 100;
      f.gy = (ny + 0.5) * 100;
      kick();
    };
    const onOut = (e: PointerEvent) => {
      if (!e.relatedTarget && active) {
        leave(active);
        active = null;
        kick();
      }
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerout", onOut);
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerout", onOut);
      cancelAnimationFrame(raf);
      fx.forEach((f, el) => {
        el.style.transform = "";
        f.glare.remove();
      });
    };
  }, [path]);

  // Chiffres qui défilent
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const nodes = [...document.querySelectorAll<HTMLElement>(".gcard .big")];
    const runs: { node: Text; to: number; width: number; delay: number }[] = [];
    nodes.forEach((el, i) => {
      const node = [...el.childNodes].find((n): n is Text => n.nodeType === 3 && /^\d+$/.test(n.textContent?.trim() ?? ""));
      if (!node) return;
      const txt = node.textContent!.trim();
      runs.push({ node, to: Number(txt), width: txt.length, delay: 180 + i * 70 });
      node.textContent = "0".padStart(txt.length, "0");
    });
    if (!runs.length) return;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      let done = true;
      runs.forEach((r) => {
        const p = Math.min(1, Math.max(0, (now - t0 - r.delay) / 900));
        const e = 1 - Math.pow(1 - p, 4);
        r.node.textContent = String(Math.round(r.to * e)).padStart(r.width, "0");
        if (p < 1) done = false;
      });
      if (!done) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      runs.forEach((r) => (r.node.textContent = String(r.to).padStart(r.width, "0")));
    };
  }, [path]);

  return null;
}
