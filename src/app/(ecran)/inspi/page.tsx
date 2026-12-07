import { getInspis, isFictif } from "@/lib/content";
import { Empty, Header, pad2 } from "@/components/ui";

export const metadata = { title: "UI · Inspirations" };

export default function Page() {
  const all = getInspis();
  return (
    <>
      <Header n="06" title="Inspirations" soft={`${pad2(all.length)} références`} fictif={isFictif("inspi")} lede="Références visuelles et patterns à reprendre, ajoutées avec /inspi." />
      {all.length === 0 ? (
        <Empty title="Aucune inspi">
          <p>
            Lance <code>/inspi &lt;lien ou description&gt;</code>.
          </p>
        </Empty>
      ) : (
        <div className="grid">
          {all.map((x, k) => {
            const isUrl = /^https?:\/\//.test(x.source);
            const Tag = isUrl ? "a" : "div";
            return (
              <Tag key={x.slug} className="panel" {...(isUrl ? { href: x.source, target: "_blank", rel: "noreferrer" } : {})}>
                {x.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="inspi-img" src={x.image} alt="" loading="lazy" />
                ) : (
                  <div className="inspi-ph">PAS D&apos;IMAGE</div>
                )}
                <div className="lbl">
                  <span>{`{${pad2(k + 1)}}`}</span>
                  <span>{x.date}</span>
                </div>
                <h3>{x.titre}</h3>
                <div className="meta">{x.source}</div>
                {x.pourquoi ? <div className="prose" style={{ marginTop: 10, fontSize: 15 }} dangerouslySetInnerHTML={{ __html: x.pourquoi }} /> : null}
                <div>
                  {x.tags.map((t) => (
                    <span key={t} className="tag">
                      #{t}
                    </span>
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
