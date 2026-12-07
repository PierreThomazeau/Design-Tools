import Link from "next/link";
import { getInterviews, isFictif } from "@/lib/content";
import { Avatar, Empty, Header, Stat, pad2 } from "@/components/ui";

export const metadata = { title: "Recherche · Interview snapshots" };

export default function Page() {
  const all = getInterviews();
  const segments = new Set(all.map((i) => i.segment).filter(Boolean));
  const opps = all.reduce((a, i) => a + i.opportunites.length, 0);
  return (
    <>
      <Header n="01" title="Interview" soft="snapshots" fictif={isFictif("recherche")} lede="Une fiche d'une page par conversation, pour garder chaque histoire distincte avant de synthétiser (Teresa Torres)." />
      {all.length === 0 ? (
        <Empty title="Aucune interview pour l'instant">
          <p>
            Dépose un transcript dans <code>inbox/interviews/AAAA-MM-JJ-prenom.md</code>, puis lance <code>/interview</code>.
          </p>
        </Empty>
      ) : (
        <>
          <div className="grid stats">
            <Stat disk="recherche" title="Interviews" sub="menées" value={pad2(all.length)} ratio={Math.min(1, all.length / 12)} foot="Objectif : 12 ce trimestre" />
            <Stat disk="journeys" title="Opportunités" sub="repérées" value={pad2(opps)} ratio={Math.min(1, opps / 30)} foot="Alimentent l'OST" gx="30%" />
            <Stat disk="personas" title="Segments" sub="couverts" value={pad2(segments.size)} foot={[...segments].join(" · ")} gy="70%" />
          </div>
          <h2 className="sec">
            Snapshots <span className="idx">{`{${pad2(all.length)}}`}</span>
          </h2>
          <div className="grid">
            {all.map((i, k) => (
              <Link key={i.slug} href={`/recherche/${i.slug}`} className="panel">
                <div className="lbl">
                  <span>{`{${pad2(all.length - k)}}`}</span>
                  <span>{i.date}</span>
                </div>
                <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
                  <Avatar seed={i.participant} size={52} />
                  <div>
                    <h3>{i.participant}</h3>
                    <div className="meta">{i.segment}</div>
                  </div>
                </div>
                {i.verbatims[0] ? <div className="quote" style={{ fontSize: 18 }}>« {i.verbatims[0].text} »</div> : null}
                <div className="meta" style={{ fontFamily: "var(--mono)", fontSize: 12 }}>
                  {pad2(i.points.length)} insights · {pad2(i.opportunites.length)} opportunités
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </>
  );
}
