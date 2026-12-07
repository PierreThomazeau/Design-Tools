"use client";
// Les grands chiffres des instruments défilent depuis 0 à l'arrivée, comme un compteur
// mécanique. Rien ne bouge avec « réduire les animations ».
import { usePathname } from "next/navigation";
import { useEffect } from "react";

export default function CardFx() {
  const path = usePathname();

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
