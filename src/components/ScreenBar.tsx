"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { DISKS } from "@/lib/disks";

export default function ScreenBar() {
  const path = usePathname();
  const disk = DISKS.find((d) => path === d.href || path.startsWith(d.href + "/"));
  return (
    <nav className="crt-bar" aria-label="Navigation">
      <Link className="eject" href="/" title="Retour à l'ordinateur">
        ⏏ ÉJECTER
      </Link>
      <div className="crt-nav">
        {DISKS.map((d) => (
          <Link key={d.id} href={d.href} aria-current={d === disk ? "page" : undefined}>
            {d.court.toUpperCase()}
          </Link>
        ))}
      </div>
      {disk ? (
        <span className="disk-chip">
          <span className="mini" style={{ background: disk.color }} />
          {disk.skill}
        </span>
      ) : (
        <span />
      )}
    </nav>
  );
}
