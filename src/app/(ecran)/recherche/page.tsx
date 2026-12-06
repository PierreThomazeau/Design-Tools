import Link from "next/link";
import { getInterviews } from "@/lib/content";
import { Avatar, Empty, Header } from "@/components/ui";

export const metadata = { title: "Recherche · Interview snapshots" };

export default function Page() {
  const all = getInterviews();
  return (
    <>
      <Header
        title="Interview snapshots"
        lede={`${all.length} interview${all.length > 1 ? "s" : ""} · une fiche d'une page par conversation, pour garder chaque histoire distincte (Teresa Torres).`}
      />
      {all.length === 0 ? (
        <Empty title="Aucune interview pour l'instant">
          <p>
            Dépose un transcript dans <code>inbox/interviews/AAAA-MM-JJ-prenom.md</code>, puis lance{" "}
            <code>/interview</code> dans Claude Code. La fiche apparaîtra ici au prochain déploiement.
          </p>
        </Empty>
      ) : (
        <div className="grid">
          {all.map((i) => (
            <Link key={i.slug} href={`/recherche/${i.slug}`} className="card">
              <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
                <Avatar seed={i.participant} size={56} />
                <div>
                  <h3>{i.participant}</h3>
                  <div className="meta">
                    {i.date} {i.segment ? `· ${i.segment}` : ""}
                  </div>
                </div>
              </div>
              {i.verbatims[0] ? <div className="q">« {i.verbatims[0].text} »</div> : null}
              <div className="meta" style={{ marginTop: 10 }}>
                {i.points.length} insight{i.points.length > 1 ? "s" : ""} · {i.opportunites.length} opportunité
                {i.opportunites.length > 1 ? "s" : ""}
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
