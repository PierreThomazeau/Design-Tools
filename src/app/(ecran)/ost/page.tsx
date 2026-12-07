import { getInterviews, getOst, inline, isFictif, type OstNode } from "@/lib/content";
import { Empty, Header, Stat, g, pad2 } from "@/components/ui";

export const metadata = { title: "Stratégie · Opportunity Solution Tree" };

const LABEL = { opportunite: "Opportunité", solution: "Solution", test: "Test" } as const;

function count(nodes: OstNode[], k: OstNode["kind"]): number {
  return nodes.reduce((a, n) => a + (n.kind === k ? 1 : 0) + count(n.children, k), 0);
}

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
  const nO = count(ost.tree, "opportunite");
  const nS = count(ost.tree, "solution");
  const nT = count(ost.tree, "test");
  return (
    <>
      <Header n="05" title="Opportunity" soft="solution tree" fictif={isFictif("ost")} lede="Partir d'un outcome mesurable, cartographier les opportunités découvertes en interview, comparer plusieurs solutions et tester leurs hypothèses." />
      {!ost.outcome && ost.tree.length === 0 ? (
        <Empty title="Arbre pas encore planté">
          <p>
            Remplis <code>synthese/ost.md</code> (modèle : <code>templates/ost.md</code>) ou lance <code>/ost</code>.
          </p>
        </Empty>
      ) : (
        <>
          <div className="grid stats">
            <div className="gcard" style={{ ...g("ost", "30%", "40%"), gridColumn: "span 2" }}>
              <div className="t">
                Outcome<span>ce qu&apos;on fait bouger</span>
              </div>
              <div style={{ fontSize: 30, fontWeight: 600, letterSpacing: "-0.03em", lineHeight: 1.1 }} dangerouslySetInnerHTML={{ __html: inline(ost.outcome || "(à définir)") }} />
              <span />
            </div>
            <Stat disk="journeys" title="Opportunités" value={pad2(nO)} foot={`${pad2(nS)} solutions · ${pad2(nT)} tests`} ratio={nO ? Math.min(1, nS / (nO * 3)) : 0} gx="40%" />
          </div>
          <div className="legend" style={{ marginTop: 26 }}>
            <span className="node opportunite"><span className="k">Opportunité</span>besoin, pain point, désir</span>
            <span className="node solution"><span className="k">Solution</span>idée pour y répondre</span>
            <span className="node test"><span className="k">Test</span>expérience sur une hypothèse</span>
          </div>
          <ul className="tree">
            {ost.tree.map((n, i) => (
              <Node key={i} n={n} />
            ))}
          </ul>
          {ost.notes ? (
            <>
              <h2 className="sec">Notes &amp; décisions</h2>
              <div className="prose" dangerouslySetInnerHTML={{ __html: ost.notes }} />
            </>
          ) : null}
        </>
      )}
      {interviewOpps.length ? (
        <>
          <h2 className="sec">
            Repérées en interview <span className="idx">{`{${pad2(interviewOpps.length)}}`}</span>
          </h2>
          <div className="panel">
            <ul className="list">
              {interviewOpps.map(({ o, slug }, k) => (
                <li key={k} style={{ justifyContent: "space-between" }}>
                  <span dangerouslySetInnerHTML={{ __html: inline(o) }} />
                  <a className="idx" href={`/recherche/${slug}`}>
                    {slug}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : null}
    </>
  );
}
