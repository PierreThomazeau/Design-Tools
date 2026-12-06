import { notFound } from "next/navigation";
import { getJourneys, inline } from "@/lib/content";
import { Header, Source } from "@/components/ui";
import EmotionCurve from "@/components/EmotionCurve";

export const dynamicParams = false;
export function generateStaticParams() {
  const all = getJourneys().map((j) => ({ slug: j.slug }));
  return all;
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const j = getJourneys().find((x) => x.slug === slug);
  if (!j) notFound();
  return (
    <>
      <Header title={j.titre.replace(/^Customer journey\s*[—-]\s*/i, "Journey · ")}>
        <p className="muted">
          {j.persona ? <Source slug={j.persona} /> : null}
          {j.maj ? ` · mis à jour le ${j.maj}` : ""}
        </p>
      </Header>
      {j.steps.length ? (
        <>
          <h2>COURBE D&apos;ÉMOTION</h2>
          <EmotionCurve steps={j.steps} values={j.emotions} />
          <h2>EXPERIENCE MAP</h2>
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
          <h2>{s.titre.toUpperCase()}</h2>
          <div dangerouslySetInnerHTML={{ __html: s.html }} />
        </section>
      ))}
    </>
  );
}
