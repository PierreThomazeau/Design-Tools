import { getInsights, isFictif } from "@/lib/content";
import { Empty, Force, Header, Stat, Verbatim, g, pad2 } from "@/components/ui";

export const metadata = { title: "Synthèse · Insights" };

export default function Page() {
  const { count, updated, groups } = getInsights();
  const items = groups.flatMap((x) => x.items);
  const forts = items.filter((i) => i.force && i.force.n >= Math.max(2, i.force.total / 2)).length;
  const faibles = items.filter((i) => i.faible).length;
  return (
    <>
      <Header n="02" title="Insights" soft="pondérés" fictif={isFictif("insights")} lede={`Regroupés par affinité, triés par force.${updated ? ` Mis à jour le ${updated}.` : ""}`} />
      {items.length === 0 ? (
        <Empty title="La base d'insights est vide">
          <p>
            Lance <code>/synthese</code> quand des interviews sont dans <code>inbox/interviews/</code>.
          </p>
        </Empty>
      ) : (
        <>
          <div className="grid stats">
            <Stat disk="insights" title="Interviews" sub="analysées" value={pad2(count)} ratio={Math.min(1, count / 12)} foot="Base de la synthèse" />
            <Stat disk="recherche" title="Insights" sub="solides" value={pad2(forts)} unit={`/${items.length}`} ratio={items.length ? forts / items.length : 0} foot="≥ la moitié des interviews" gx="35%" />
            <Stat disk="personas" title="Signaux" sub="faibles" value={pad2(faibles)} foot="Vus une seule fois, à creuser" gy="65%" />
          </div>
          {groups
            .filter((x) => x.items.length || x.html)
            .map((grp, gi) => (
              <section key={grp.titre}>
                <h2 className="sec">
                  {grp.titre} <span className="idx">{`{${pad2(grp.items.length)}}`}</span>
                </h2>
                {grp.html ? <div className="prose" dangerouslySetInnerHTML={{ __html: grp.html }} /> : null}
                <div className="grid">
                  {grp.items.map((it) => (
                    <article key={it.titre} className="panel" style={{ ...g(gi % 2 ? "recherche" : "insights"), opacity: it.faible ? 0.7 : 1 }}>
                      <h3>{it.titre}</h3>
                      {it.force ? <Force {...it.force} /> : null}
                      {it.observe ? <p className="meta" style={{ margin: "12px 0" }}>{it.observe}</p> : null}
                      {it.verbatims.slice(0, 2).map((q, k) => (
                        <Verbatim key={k} q={q} />
                      ))}
                      <div style={{ marginTop: 12 }}>
                        {it.tags.map((t) => (
                          <span key={t} className="tag">
                            #{t}
                          </span>
                        ))}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ))}
        </>
      )}
    </>
  );
}
