"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { DISKS } from "@/lib/disks";

export default function ScreenBar() {
  const path = usePathname();
  const disk = DISKS.find((d) => path === d.href || path.startsWith(d.href + "/"));
  return (
    <nav className="topbar" aria-label="Navigation">
      <Link className="pill" href="/" title="Retour à l'ordinateur">
        ⏏ Éjecter
      </Link>
      <div className="tabs">
        {DISKS.map((d) => (
          <Link key={d.id} href={d.href} aria-current={d === disk ? "page" : undefined}>
            <span className="dot" style={{ background: `radial-gradient(${d.color}, ${d.ink})` }} />
            {d.court}
          </Link>
        ))}
      </div>
      {disk ? (
        <span className="disk-chip">
          <span className="mini" style={{ background: `radial-gradient(circle at 50% 35%, ${disk.color}, ${disk.ink})` }} />
          <span className="pix">{disk.skill}</span>
        </span>
      ) : (
        <span />
      )}
    </nav>
  );
}
