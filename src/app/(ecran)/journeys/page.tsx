import Link from "next/link";
import { getJourneys, isFictif } from "@/lib/content";
import { Empty, Header, pad2 } from "@/components/ui";
import EmotionCurve from "@/components/EmotionCurve";

export const metadata = { title: "UX · Customer journeys" };

export default function Page() {
  const all = getJourneys();
  return (
    <>
      <Header n="04" title="Customer" soft="journeys" fictif={isFictif("journeys")} lede="Une experience map par persona et par scénario, avec la courbe d'émotion." />
      {all.length === 0 ? (
        <Empty title="Aucun journey">
          <p>
            Lance <code>/journey &lt;persona&gt; &lt;scénario&gt;</code>.
          </p>
        </Empty>
      ) : (
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(420px, 1fr))" }}>
          {all.map((j, k) => (
            <Link key={j.slug} href={`/journeys/${j.slug}`} className="panel">
              <div className="lbl">
                <span>{`{${pad2(k + 1)}}`}</span>
                <span>{pad2(j.steps.length)} étapes</span>
              </div>
              <h3 style={{ fontSize: 24 }}>{j.scenario || j.titre}</h3>
              <div className="meta">{j.persona.replace(/^persona-/, "")}</div>
              <EmotionCurve steps={j.steps} values={j.emotions} compact />
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
