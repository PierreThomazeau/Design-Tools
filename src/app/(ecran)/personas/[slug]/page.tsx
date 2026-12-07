import { notFound } from "next/navigation";
import { getPersonas, isFictif } from "@/lib/content";
import { Avatar, Header, Solidite, Source, Verbatim, g } from "@/components/ui";

export const dynamicParams = false;
export function generateStaticParams() {
  return getPersonas().map((p) => ({ slug: p.slug }));
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = getPersonas().find((x) => x.slug === slug);
  if (!p) notFound();
  return (
    <>
      <Header n="03" title={p.nom} soft={p.segment || "persona"} fictif={isFictif("personas")}>
        <Solidite v={p.solidite} />
        {p.maj ? <span className="idx">mis à jour le {p.maj}</span> : null}
      </Header>
      <div className="snapshot">
        <aside className="stack">
          <div className="gcard" style={{ ...g("personas", "65%", "30%"), minHeight: 0 }}>
            <Avatar seed={p.nom} size={96} disk="ost" />
            {p.quote ? <div style={{ marginTop: 16 }}><Verbatim q={p.quote} /></div> : null}
          </div>
          <div className="panel">
            <div className="lbl">
              <span>SOURCES</span>
              <span>{p.sources.length}</span>
            </div>
            <ul className="list">
              {p.sources.map((s) => (
                <li key={s}>
                  <Source slug={s} />
                </li>
              ))}
            </ul>
            {p.solidite.toLowerCase().startsWith("frag") ? <p className="meta" style={{ marginTop: 12 }}>⚠ Persona fragile : moins de 3 interviews.</p> : null}
          </div>
        </aside>
        <div className="stack">
          {p.secs.map((s) => (
            <section key={s.titre} className="panel">
              <div className="lbl">
                <span>{s.titre.toUpperCase()}</span>
              </div>
              <div className="prose" dangerouslySetInnerHTML={{ __html: s.html }} />
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
