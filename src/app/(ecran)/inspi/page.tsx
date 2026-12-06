import { getInspis } from "@/lib/content";
import { Empty, Header } from "@/components/ui";

export const metadata = { title: "UI · Inspirations" };

export default function Page() {
  const all = getInspis();
  return (
    <>
      <Header title="Inspirations" lede={`${all.length} référence${all.length > 1 ? "s" : ""} · passe la souris pour retrouver les vraies couleurs.`} />
      {all.length === 0 ? (
        <Empty title="Aucune inspi">
          <p>
            Lance <code>/inspi &lt;lien ou description&gt;</code> : un fichier est créé dans <code>inbox/inspi/</code> (avec l&apos;image à côté) et apparaît ici.
          </p>
        </Empty>
      ) : (
        <div className="grid">
          {all.map((x) => {
            const isUrl = /^https?:\/\//.test(x.source);
            const Tag = isUrl ? "a" : "div";
            return (
              <Tag key={x.slug} className="card" {...(isUrl ? { href: x.source, target: "_blank", rel: "noreferrer" } : {})}>
                {x.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="inspi-img" src={x.image} alt="" loading="lazy" />
                ) : (
                  <div className="inspi-ph">PAS D&apos;IMAGE</div>
                )}
                <h3>{x.titre}</h3>
                <div className="meta">{x.date}</div>
                {x.pourquoi ? <div dangerouslySetInnerHTML={{ __html: x.pourquoi }} /> : null}
                <div>
                  {x.tags.map((t) => (
                    <span key={t} className="tag">#{t}</span>
                  ))}
                </div>
              </Tag>
            );
          })}
        </div>
      )}
    </>
  );
}
