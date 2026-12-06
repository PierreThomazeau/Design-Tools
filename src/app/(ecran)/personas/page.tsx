import Link from "next/link";
import { getPersonas } from "@/lib/content";
import { Avatar, Empty, Header, Solidite } from "@/components/ui";

export const metadata = { title: "UX · Personas" };

export default function Page() {
  const all = getPersonas();
  return (
    <>
      <Header title="Personas" lede="Construits uniquement à partir des interviews. La solidité dit combien de conversations les soutiennent." />
      {all.length === 0 ? (
        <Empty title="Aucun persona">
          <p>
            Lance <code>/persona</code> après une <code>/synthese</code>. Chaque fichier de <code>synthese/personas/</code> devient une fiche ici.
          </p>
        </Empty>
      ) : (
        <div className="grid">
          {all.map((p) => (
            <Link key={p.slug} href={`/personas/${p.slug}`} className="card">
              <Avatar seed={p.nom} size={64} />
              <h3>
                {p.nom} <Solidite v={p.solidite} />
              </h3>
              <div className="meta">
                {p.segment} · {p.sources.length} source{p.sources.length > 1 ? "s" : ""}
              </div>
              {p.quote ? <div className="q">« {p.quote.text} »</div> : null}
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
