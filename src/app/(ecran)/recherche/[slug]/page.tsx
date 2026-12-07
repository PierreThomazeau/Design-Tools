import { notFound } from "next/navigation";
import { getInterviews, inline, isFictif } from "@/lib/content";
import { Avatar, Header, Verbatim, g, pad2 } from "@/components/ui";

export const dynamicParams = false;
export function generateStaticParams() {
  return getInterviews().map((i) => ({ slug: i.slug }));
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const i = getInterviews().find((x) => x.slug === slug);
  if (!i) notFound();
  const [memorable, ...autres] = i.verbatims;
  const facts = (
    [
      ["date", i.date],
      ["segment", i.segment],
      ["contexte", i.contexte],
      ["durée", i.duree],
      ["par", i.interviewer],
    ] as [string, string][]
  ).filter(([, v]) => v);
  return (
    <>
      <Header n="01" title={i.participant} soft="snapshot" fictif={isFictif("recherche")} lede={i.resume || undefined} />
      <div className="snapshot">
        <aside className="panel">
          <div className="lbl">
            <span>FAITS RAPIDES</span>
            <span>{i.date}</span>
          </div>
          <Avatar seed={i.participant} size={96} />
          <dl className="facts">
            {facts.map(([k, v]) => (
              <div key={k} style={{ display: "contents" }}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {i.tags.map((t) => (
            <span key={t} className="tag">
              #{t}
            </span>
          ))}
        </aside>
        <div className="stack">
          <section className="gcard" style={{ ...g("recherche", "70%", "20%"), minHeight: 0 }}>
            <div className="lbl">
              <span>CITATION MARQUANTE</span>
              <span>{pad2(i.verbatims.length)}</span>
            </div>
            <p className="memorable">{memorable ? `« ${memorable.text} »` : "Aucun verbatim clé pour l'instant."}</p>
          </section>
          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
            <section className="panel">
              <div className="lbl">
                <span>INSIGHTS</span>
                <span>{pad2(i.points.length)}</span>
              </div>
              <ul className="list">
                {i.points.map((p, k) => (
                  <li key={k}>
                    <span className="n">{pad2(k + 1)}</span>
                    <span dangerouslySetInnerHTML={{ __html: inline(p) }} />
                  </li>
                ))}
              </ul>
            </section>
            <section className="panel">
              <div className="lbl">
                <span>OPPORTUNITÉS</span>
                <span>{pad2(i.opportunites.length)}</span>
              </div>
              {i.opportunites.length ? (
                <ul className="list">
                  {i.opportunites.map((p, k) => (
                    <li key={k}>
                      <span className="n"><i className="sq off" style={{ width: 9, height: 9, marginTop: 4 }} /></span>
                      <span dangerouslySetInnerHTML={{ __html: inline(p) }} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">Pas encore de section « Opportunités » dans ce fichier.</p>
              )}
            </section>
          </div>
          {autres.length ? (
            <section className="panel">
              <div className="lbl">
                <span>AUTRES VERBATIMS</span>
              </div>
              {autres.map((q, k) => (
                <Verbatim key={k} q={q} />
              ))}
            </section>
          ) : null}
          {i.transcript ? (
            <details className="transcript panel">
              <summary>
                Transcript complet <span className="idx">+</span>
              </summary>
              <pre>{i.transcript}</pre>
            </details>
          ) : null}
        </div>
      </div>
    </>
  );
}
