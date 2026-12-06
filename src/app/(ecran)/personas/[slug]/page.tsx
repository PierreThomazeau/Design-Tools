import { notFound } from "next/navigation";
import { getPersonas } from "@/lib/content";
import { Avatar, Header, Solidite, Source, Verbatim } from "@/components/ui";

export const dynamicParams = false;
export function generateStaticParams() {
  const all = getPersonas().map((p) => ({ slug: p.slug }));
  return all;
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = getPersonas().find((x) => x.slug === slug);
  if (!p) notFound();
  return (
    <>
      <div style={{ display: "flex", gap: 20, alignItems: "center", marginBottom: 10 }}>
        <Avatar seed={p.nom} />
        <div>
          <Header title={`Persona · ${p.nom}`} />
          <div>
            <Solidite v={p.solidite} /> <span className="muted">{p.segment}</span>
            {p.maj ? <span className="muted"> · mis à jour le {p.maj}</span> : null}
          </div>
          {p.sources.length ? (
            <div className="muted" style={{ marginTop: 6 }}>
              Sources :{" "}
              {p.sources.map((s, i) => (
                <span key={s}>
                  {i ? ", " : ""}
                  <Source slug={s} />
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </div>
      {p.solidite.toLowerCase().startsWith("frag") ? (
        <p className="badge fragile" style={{ display: "inline-block", margin: "8px 0" }}>
          ⚠ PERSONA FRAGILE · MOINS DE 3 INTERVIEWS
        </p>
      ) : null}
      {p.quote ? <Verbatim q={p.quote} /> : null}
      {p.secs.map((s) => (
        <section key={s.titre}>
          <h2>{s.titre.toUpperCase()}</h2>
          <div dangerouslySetInnerHTML={{ __html: s.html }} />
        </section>
      ))}
    </>
  );
}
