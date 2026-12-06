import Link from "next/link";
import { getJourneys } from "@/lib/content";
import { Empty, Header } from "@/components/ui";
import EmotionCurve from "@/components/EmotionCurve";

export const metadata = { title: "UX · Customer journeys" };

export default function Page() {
  const all = getJourneys();
  return (
    <>
      <Header title="Customer journeys" lede="Une experience map par persona et par scénario, avec la courbe d'émotion." />
      {all.length === 0 ? (
        <Empty title="Aucun journey">
          <p>
            Lance <code>/journey &lt;persona&gt; &lt;scénario&gt;</code>. Chaque fichier de <code>synthese/journeys/</code> devient une experience map ici.
          </p>
        </Empty>
      ) : (
        <div className="grid">
          {all.map((j) => (
            <Link key={j.slug} href={`/journeys/${j.slug}`} className="card">
              <h3>{j.scenario || j.titre}</h3>
              <div className="meta">
                {j.persona} · {j.steps.length} étapes
              </div>
              <EmotionCurve steps={j.steps} values={j.emotions} compact />
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
