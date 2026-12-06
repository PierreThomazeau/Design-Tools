import { getInterviews, getOst, inline, type OstNode } from "@/lib/content";
import { Empty, Header } from "@/components/ui";

export const metadata = { title: "Stratégie · Opportunity Solution Tree" };

const LABEL = { opportunite: "OPPORTUNITÉ", solution: "SOLUTION", test: "TEST" } as const;

function Node({ n }: { n: OstNode }) {
  return (
    <li>
      <span className={`node ${n.kind} ${n.hypothese ? "hyp" : ""}`}>
        <span className="k">{LABEL[n.kind]}</span>
        <span dangerouslySetInnerHTML={{ __html: inline(n.text) }} />
      </span>
      {n.children.length ? (
        <ul>
          {n.children.map((c, i) => (
            <Node key={i} n={c} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export default function Page() {
  const ost = getOst();
  const interviewOpps = getInterviews().flatMap((i) => i.opportunites.map((o) => ({ o, slug: i.slug })));
  return (
    <>
      <Header
        title="Opportunity Solution Tree"
        lede="Partir d'un outcome mesurable, cartographier les opportunités découvertes en interview, puis comparer plusieurs solutions et tester leurs hypothèses."
      />
      <div className="legend">
        <span className="node opportunite"><span className="k">OPPORTUNITÉ</span>besoin, pain point, désir</span>
        <span className="node solution"><span className="k">SOLUTION</span>idée pour y répondre</span>
        <span className="node test"><span className="k">TEST</span>expérience sur une hypothèse</span>
      </div>
      {!ost.exists || (!ost.outcome && ost.tree.length === 0) ? (
        <Empty title="Arbre pas encore planté">
          <p>
            Remplis <code>synthese/ost.md</code> (modèle dans <code>templates/ost.md</code>) ou lance <code>/ost</code> : Claude part de
            l&apos;outcome et des opportunités des interviews.
          </p>
        </Empty>
      ) : (
        <>
          <p className="muted" style={{ fontFamily: "var(--pixel)", fontSize: 11 }}>OUTCOME</p>
          <div className="ost-outcome" dangerouslySetInnerHTML={{ __html: inline(ost.outcome || "(outcome à définir)") }} />
          <ul className="tree" style={{ marginTop: 6 }}>
            <li>
              <ul>
                {ost.tree.map((n, i) => (
                  <Node key={i} n={n} />
                ))}
              </ul>
            </li>
          </ul>
          {ost.notes ? (
            <>
              <h2>NOTES & DÉCISIONS</h2>
              <div dangerouslySetInnerHTML={{ __html: ost.notes }} />
            </>
          ) : null}
        </>
      )}
      {interviewOpps.length ? (
        <>
          <h2>
            OPPORTUNITÉS REPÉRÉES EN INTERVIEW <span className="muted">[{interviewOpps.length}]</span>
          </h2>
          <p className="muted">La matière première de l&apos;arbre, tirée des snapshots.</p>
          <ul className="opps">
            {interviewOpps.map(({ o, slug }, k) => (
              <li key={k}>
                <span dangerouslySetInnerHTML={{ __html: inline(o) }} /> <a href={`/recherche/${slug}`}>[[{slug}]]</a>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </>
  );
}
