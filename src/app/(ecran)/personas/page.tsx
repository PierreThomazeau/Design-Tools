import Link from "next/link";
import { getPersonas, isFictif } from "@/lib/content";
import { Avatar, Empty, Header, Solidite, Ticks, g, pad2 } from "@/components/ui";

export const metadata = { title: "UX · Personas" };

const SOL = (v: string) => (v.startsWith("frag") ? 0.18 : v.startsWith("sol") ? 0.85 : 0.5);

export default function Page() {
  const all = getPersonas();
  return (
    <>
      <Header n="03" title="Personas" soft="sourcés" fictif={isFictif("personas")} lede="Construits uniquement à partir des interviews. La jauge indique combien de conversations les soutiennent." />
      {all.length === 0 ? (
        <Empty title="Aucun persona">
          <p>
            Lance <code>/persona</code> après une <code>/synthese</code>.
          </p>
        </Empty>
      ) : (
        <div className="grid">
          {all.map((p, k) => (
            <Link key={p.slug} href={`/personas/${p.slug}`} className="gcard" style={{ ...g(k % 3 === 0 ? "personas" : k % 3 === 1 ? "journeys" : "ost", "70%", "25%"), minHeight: 340 }}>
              <div className="lbl">
                <span>{`{${pad2(k + 1)}}`}</span>
                <Solidite v={p.solidite} />
              </div>
              <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
                <Avatar seed={p.nom} size={64} disk="ost" />
                <div className="t" style={{ fontSize: 26 }}>
                  {p.nom}
                  <span style={{ fontSize: 15 }}>{p.segment}</span>
                </div>
              </div>
              {p.quote ? <div className="quote" style={{ fontSize: 18 }}>« {p.quote.text} »</div> : null}
              <div>
                <Ticks value={SOL(p.solidite.toLowerCase())} />
                <div className="ticks-labels">
                  <span>Fragile</span>
                  <b>
                    {p.sources.length} source{p.sources.length > 1 ? "s" : ""}
                  </b>
                  <span>Solide</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
