import { notFound } from "next/navigation";
import { getJourneys, inline, isFictif } from "@/lib/content";
import { Header, Source } from "@/components/ui";
import EmotionCurve from "@/components/EmotionCurve";

export const dynamicParams = false;
export function generateStaticParams() {
  return getJourneys().map((j) => ({ slug: j.slug }));
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const j = getJourneys().find((x) => x.slug === slug);
  if (!j) notFound();
  const [, persona, scenario] = /^Customer journey\s*[—-]\s*(.+?)\s*·\s*(.+)$/i.exec(j.titre) ?? [];
  return (
    <>
      <Header n="04" title={scenario || j.scenario || j.titre} soft={persona ? `Journey · ${persona}` : "Journey"} fictif={isFictif("journeys")}>
        {j.persona ? <Source slug={j.persona} /> : null}
        {j.maj ? <span className="idx">mis à jour le {j.maj}</span> : null}
      </Header>
      {j.steps.length ? (
        <>
          <section className="panel">
            <div className="lbl">
              <span>COURBE D&apos;ÉMOTION</span>
              <span>😡 — 😀</span>
            </div>
            <EmotionCurve steps={j.steps} values={j.emotions} />
          </section>
          <h2 className="sec">Experience map</h2>
          <div className="jmap">
            <table>
              <thead>
                <tr>
                  <th />
                  {j.steps.map((s) => (
                    <th key={s}>{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {j.rows.map((r) => (
                  <tr key={r.label}>
                    <td>{r.label.toUpperCase()}</td>
                    {j.steps.map((_, i) => (
                      <td key={i} dangerouslySetInnerHTML={{ __html: inline(r.cells[i] ?? "") }} />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
      {j.secs.map((s) => (
        <section key={s.titre}>
          <h2 className="sec">{s.titre}</h2>
          <div className="prose" dangerouslySetInnerHTML={{ __html: s.html }} />
        </section>
      ))}
    </>
  );
}
