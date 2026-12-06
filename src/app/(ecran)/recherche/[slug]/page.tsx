import { notFound } from "next/navigation";
import { getInterviews, inline } from "@/lib/content";
import { Avatar, Header, Verbatim } from "@/components/ui";

export const dynamicParams = false;
export function generateStaticParams() {
  const all = getInterviews().map((i) => ({ slug: i.slug }));
  return all;
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const i = getInterviews().find((x) => x.slug === slug);
  if (!i) notFound();
  const [memorable, ...autres] = i.verbatims;
  const facts: [string, string][] = (
    [
      ["Date", i.date],
      ["Segment", i.segment],
      ["Contexte", i.contexte],
      ["Durée", i.duree],
      ["Interviewer", i.interviewer],
    ] as [string, string][]
  ).filter(([, v]) => v);
  return (
    <>
      <Header title={`Snapshot · ${i.participant}`} lede={i.resume || undefined} />
      <div className="snapshot">
        <aside>
          <div className="snap-box">
            <Avatar seed={i.participant} />
            <h3>FAITS RAPIDES</h3>
            <dl className="facts">
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            {i.tags.length ? (
              <div>
                {i.tags.map((t) => (
                  <span key={t} className="tag">
                    #{t}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </aside>
        <div>
          <section className="snap-box">
            <h3>CITATION MARQUANTE</h3>
            {memorable ? (
              <p className="snap-quote">« {memorable.text} »</p>
            ) : (
              <p className="muted">Aucun verbatim clé. Ajoute-les avec /interview.</p>
            )}
          </section>
          <section className="snap-box">
            <h3>INSIGHTS</h3>
            {i.points.length ? (
              <ul>
                {i.points.map((p, k) => (
                  <li key={k} dangerouslySetInnerHTML={{ __html: inline(p) }} />
                ))}
              </ul>
            ) : (
              <p className="muted">Section « Points marquants » vide.</p>
            )}
          </section>
          <section className="snap-box">
            <h3>OPPORTUNITÉS (besoins, pain points, désirs)</h3>
            {i.opportunites.length ? (
              <ul className="opps">
                {i.opportunites.map((p, k) => (
                  <li key={k} dangerouslySetInnerHTML={{ __html: inline(p) }} />
                ))}
              </ul>
            ) : (
              <p className="muted">
                Pas encore de section « Opportunités » dans ce fichier. Elles alimentent l'
                <a href="/ost">opportunity solution tree</a>.
              </p>
            )}
          </section>
          {autres.length ? (
            <section className="snap-box">
              <h3>AUTRES VERBATIMS</h3>
              {autres.map((q, k) => (
                <Verbatim key={k} q={q} />
              ))}
            </section>
          ) : null}
          {i.transcript ? (
            <details className="transcript">
              <summary>▸ TRANSCRIPT COMPLET (cliquer pour déplier)</summary>
              <pre>{i.transcript}</pre>
            </details>
          ) : null}
        </div>
      </div>
    </>
  );
}
