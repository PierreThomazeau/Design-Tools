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
              <span>−2 · 0 · +2</span>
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
                {j.rows.map((r) => {
                  // les émotions (saisies en émojis dans le modèle) s'affichent sur une échelle de 5 cases
                  const label = r.label.replace(/\p{Extended_Pictographic}/gu, "").replace(/\(\s*\)/g, "").replace(/\*/g, "").trim();
                  const emo = label.toLowerCase().startsWith("émotion") || label.toLowerCase().startsWith("emotion");
                  return (
                    <tr key={r.label}>
                      <td>{label.toUpperCase()}</td>
                      {j.steps.map((_, i) =>
                        emo && j.emotions[i] != null ? (
                          <td key={i}>
                            <EmoScale v={j.emotions[i]!} />
                          </td>
                        ) : (
                          <td key={i} dangerouslySetInnerHTML={{ __html: inline(r.cells[i] ?? "") }} />
                        ),
                      )}
                    </tr>
                  );
                })}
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

function EmoScale({ v }: { v: number }) {
  return (
    <span className="emo-scale" title={`${v > 0 ? "+" : ""}${v}`}>
      {[-2, -1, 0, 1, 2].map((k) => (
        <i key={k} className={k === v ? (v < 0 ? "on low" : "on") : ""} />
      ))}
      <b>{v > 0 ? `+${v}` : v}</b>
    </span>
  );
}
