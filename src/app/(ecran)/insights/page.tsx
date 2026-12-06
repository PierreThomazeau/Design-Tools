import { getInsights } from "@/lib/content";
import { Empty, Force, Header, Verbatim } from "@/components/ui";

export const metadata = { title: "Synthèse · Insights" };

export default function Page() {
  const { count, updated, groups } = getInsights();
  const total = groups.reduce((a, g) => a + g.items.length, 0);
  return (
    <>
      <Header
        title="Insights"
        lede={`${count} interview${count > 1 ? "s" : ""} analysée${count > 1 ? "s" : ""}${updated ? ` · mis à jour le ${updated}` : ""} · regroupés par affinité, triés par force.`}
      />
      {total === 0 ? (
        <Empty title="La base d'insights est vide">
          <p>
            Quand des interviews sont dans <code>inbox/interviews/</code>, lance <code>/synthese</code> : Claude remplit{" "}
            <code>synthese/insights.md</code> et chaque insight apparaît ici avec sa force (x/N interviews).
          </p>
        </Empty>
      ) : null}
      {groups
        .filter((g) => g.items.length || g.html)
        .map((g) => (
          <section key={g.titre}>
            <h2>
              {g.titre.toUpperCase()} <span className="muted">[{g.items.length}]</span>
            </h2>
            {g.html ? <div dangerouslySetInnerHTML={{ __html: g.html }} /> : null}
            <div className="grid">
              {g.items.map((it) => (
                <article key={it.titre} className={`card ${it.faible ? "weak" : ""}`}>
                  <h3>{it.titre}</h3>
                  {it.force ? <Force {...it.force} /> : null}
                  {it.observe ? <p>{it.observe}</p> : null}
                  {it.verbatims.slice(0, 2).map((q, k) => (
                    <Verbatim key={k} q={q} />
                  ))}
                  {it.tags.length ? (
                    <div>
                      {it.tags.map((t) => (
                        <span key={t} className="tag">
                          #{t}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          </section>
        ))}
    </>
  );
}
