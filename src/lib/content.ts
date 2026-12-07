// Lecture du contenu markdown du repo (au build).
// Source de vérité : inbox/ et synthese/. Le site ne fait que lire.
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { marked, type Token, type Tokens } from "marked";

const ROOT = path.join(/*turbopackIgnore: true*/ process.cwd(), process.env.CONTENT_DIR || ".");
// Contenu fictif utilisé quand une section du vrai repo est encore vide.
const DEMO = path.join(/*turbopackIgnore: true*/ process.cwd(), "demo");
export const IS_DEMO = !!process.env.CONTENT_DIR;

export type Section = "recherche" | "insights" | "personas" | "journeys" | "ost" | "inspi";
const fictifs = new Set<Section>();
/** Vrai si la section affiche des données fictives (le vrai contenu est vide). */
export function isFictif(s: Section) {
  return IS_DEMO || fictifs.has(s);
}
let root = ROOT;
/** Lit avec le vrai contenu, et retombe sur demo/ si le résultat est vide. */
function withFallback<T>(section: Section, read: () => T, empty: (v: T) => boolean): T {
  root = ROOT;
  const real = read();
  if (!empty(real) || ROOT === DEMO) return real;
  root = DEMO;
  try {
    const demo = read();
    if (!empty(demo)) fictifs.add(section);
    return empty(demo) ? real : demo;
  } finally {
    root = ROOT;
  }
}

type Data = Record<string, unknown>;

function abs(rel: string) {
  return path.join(root, rel);
}

function listMd(dir: string): string[] {
  const d = abs(dir);
  if (!fs.existsSync(d)) return [];
  return fs
    .readdirSync(d)
    .filter((f) => f.endsWith(".md") && !f.startsWith("."))
    .sort();
}

function readMd(rel: string): { data: Data; body: string } | null {
  const p = abs(rel);
  if (!fs.existsSync(p)) return null;
  const { data, content } = matter(fs.readFileSync(p, "utf8"));
  return { data: normalizeData(data), body: content };
}

// gray-matter transforme les dates YAML en Date : on les remet en texte AAAA-MM-JJ.
function normalizeData(data: Data): Data {
  const out: Data = {};
  for (const [k, v] of Object.entries(data)) {
    out[k] = v instanceof Date ? v.toISOString().slice(0, 10) : v;
  }
  return out;
}

export function str(v: unknown): string {
  if (v == null) return "";
  if (Array.isArray(v)) return v.join(", ");
  const s = String(v).trim();
  // Valeurs laissées telles quelles depuis les templates
  if (/^(AAAA-MM-JJ|Prénom( fictif)?|persona-xxx|ex\. .*)$/.test(s)) return "";
  return s;
}

export function list(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
  if (typeof v === "string" && v.trim()) return v.split(",").map((s) => s.trim()).filter(Boolean);
  return [];
}

export function stripComments(md: string) {
  return md.replace(/<!--[\s\S]*?-->/g, "");
}

/** Vrai si une section ne contient que des commentaires / puces vides. */
export function isBlank(md: string | undefined) {
  if (!md) return true;
  return stripComments(md).replace(/^\s*[-*>]\s*(«\s*citation exacte\s*»)?\s*$/gm, "").trim() === "";
}

/** Découpe un markdown en sections `## Titre` → contenu. */
export function sections(body: string): Record<string, string> {
  const out: Record<string, string> = {};
  let current = "_intro";
  let buf: string[] = [];
  for (const line of body.split("\n")) {
    const m = /^##\s+(.+?)\s*$/.exec(line);
    if (m && !line.startsWith("###")) {
      out[current] = buf.join("\n");
      current = key(m[1]);
      buf = [];
    } else buf.push(line);
  }
  out[current] = buf.join("\n");
  return out;
}

export function key(title: string) {
  return title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Trouve la section dont le titre commence par un des préfixes. */
export function pick(secs: Record<string, string>, ...prefixes: string[]) {
  for (const p of prefixes) {
    const k = Object.keys(secs).find((s) => s.startsWith(key(p)));
    if (k) return secs[k];
  }
  return undefined;
}

export function bullets(md: string | undefined): string[] {
  if (!md) return [];
  return stripComments(md)
    .split("\n")
    .map((l) => /^\s*[-*]\s+(.*)$/.exec(l)?.[1]?.trim())
    .filter((x): x is string => !!x);
}

export type Quote = { text: string; source?: string };

/** Citations « … » (dans des > ou des puces), avec leur source [[...]] éventuelle. */
export function quotes(md: string | undefined): Quote[] {
  if (!md) return [];
  const out: Quote[] = [];
  const re = /«\s*([^»]+?)\s*»(?:[^\n«]*?\[\[([^\]]+)\]\])?/g;
  for (const m of stripComments(md).matchAll(re)) {
    if (/^citation exacte$/i.test(m[1]) || /^verbatim/i.test(m[1])) continue;
    out.push({ text: m[1], source: m[2] });
  }
  return out;
}

// ---------- Liens [[...]] ----------

function linkFor(slug: string): string | null {
  const s = slug.trim();
  if (s.startsWith("persona-")) return `/personas/${s}`;
  if (s.startsWith("journey-")) return `/journeys/${s}`;
  if (/^\d{4}-\d{2}-\d{2}-/.test(s)) return `/recherche/${s}`;
  return null;
}

export function wikilinks(md: string) {
  return md.replace(/\[\[([^\]]+)\]\]/g, (_, s: string) => {
    const href = linkFor(s);
    return href ? `[${s}](${href})` : `\`${s}\``;
  });
}

export function html(md: string | undefined) {
  if (!md || isBlank(md)) return "";
  return marked.parse(wikilinks(stripComments(md)), { async: false }) as string;
}

export function inline(md: string) {
  return marked.parseInline(wikilinks(md), { async: false }) as string;
}

// ---------- Interviews ----------

export type Interview = {
  slug: string;
  participant: string;
  date: string;
  segment: string;
  contexte: string;
  duree: string;
  interviewer: string;
  tags: string[];
  resume: string;
  points: string[];
  verbatims: Quote[];
  opportunites: string[];
  transcript: string;
};

export function getInterviews(): Interview[] {
  return withFallback("recherche", readInterviews, (v) => v.length === 0);
}
function readInterviews(): Interview[] {
  return listMd("inbox/interviews")
    .map((f) => {
      const slug = f.replace(/\.md$/, "");
      const md = readMd(`inbox/interviews/${f}`)!;
      const secs = sections(md.body);
      const fromName = /^(\d{4}-\d{2}-\d{2})-(.+)$/.exec(slug);
      return {
        slug,
        participant: str(md.data.participant) || (fromName ? cap(fromName[2]) : slug),
        date: str(md.data.date) || fromName?.[1] || "",
        segment: str(md.data.segment),
        contexte: str(md.data.contexte),
        duree: str(md.data.duree),
        interviewer: str(md.data.interviewer),
        tags: list(md.data.tags),
        resume: stripComments(pick(secs, "Résumé") ?? "").trim(),
        points: bullets(pick(secs, "Points marquants", "Insights")),
        verbatims: quotes(pick(secs, "Verbatims")),
        opportunites: bullets(pick(secs, "Opportunités")),
        transcript: stripComments(pick(secs, "Transcript") ?? (Object.keys(secs).length <= 1 ? md.body : "")).trim(),
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ---------- Insights ----------

export type InsightItem = {
  titre: string;
  force: { n: number; total: number } | null;
  observe: string;
  verbatims: Quote[];
  tags: string[];
  faible: boolean;
  rest: string;
};
export type InsightGroup = { titre: string; items: InsightItem[]; html: string };

export function getInsights() {
  return withFallback("insights", readInsights, (v) => v.groups.every((g) => g.items.length === 0));
}
function readInsights() {
  const md = readMd("synthese/insights.md");
  if (!md) return { count: 0, updated: "", groups: [] as InsightGroup[] };
  const body = stripComments(md.body);
  const count = Number(/\*\*Interviews analysées\s*:\*\*\s*(\d+)/.exec(body)?.[1] ?? 0);
  const updated = /\*\*Dernière mise à jour\s*:\*\*\s*(.+)/.exec(body)?.[1]?.trim().replace(/^—$/, "") ?? "";
  const groups: InsightGroup[] = [];
  const parts = body.split(/^##\s+/m).slice(1);
  for (const part of parts) {
    const [titleLine, ...rest] = part.split("\n");
    const content = rest.join("\n");
    const items = content
      .split(/^###\s+/m)
      .slice(1)
      .map((it): InsightItem => {
        const [t, ...r] = it.split("\n");
        const txt = r.join("\n");
        const f = /\*\*Force\s*:\*\*\s*(\d+)\s*\/\s*(\d+)/.exec(txt);
        return {
          titre: t.trim(),
          force: f ? { n: +f[1], total: +f[2] } : null,
          observe: /\*\*Observé\s*:\*\*\s*(.+)/.exec(txt)?.[1]?.trim() ?? "",
          verbatims: quotes(txt),
          tags: [...txt.matchAll(/#([\p{L}\d_-]+)/gu)].map((m) => m[1]),
          faible: /signal faible/i.test(t + txt),
          rest: txt,
        };
      });
    groups.push({ titre: titleLine.trim(), items, html: items.length ? "" : html(content) });
  }
  return { count, updated, groups };
}

// ---------- Personas ----------

export type Persona = {
  slug: string;
  nom: string;
  segment: string;
  sources: string[];
  solidite: string;
  maj: string;
  quote: Quote | null;
  secs: { titre: string; html: string }[];
};

export function getPersonas(): Persona[] {
  return withFallback("personas", readPersonas, (v) => v.length === 0);
}
function readPersonas(): Persona[] {
  return listMd("synthese/personas").map((f) => {
    const slug = f.replace(/\.md$/, "");
    const md = readMd(`synthese/personas/${f}`)!;
    const intro = md.body.split(/^##\s/m)[0];
    const solid = str(md.data.solidite);
    return {
      slug,
      nom: str(md.data.nom) || slug.replace(/^persona-/, ""),
      segment: str(md.data.segment),
      sources: list(md.data.sources),
      solidite: solid.includes("|") ? "" : solid,
      maj: str(md.data.mis_a_jour),
      quote: quotes(intro.split("\n").filter((l) => l.startsWith(">")).join("\n"))[0] ?? null,
      secs: titledSections(md.body),
    };
  });
}

function titledSections(body: string) {
  return body
    .split(/^##\s+/m)
    .slice(1)
    .map((p) => {
      const [t, ...r] = p.split("\n");
      return { titre: t.trim(), html: html(r.join("\n")) };
    })
    .filter((s) => s.html);
}

// ---------- Journeys ----------

export type Journey = {
  slug: string;
  persona: string;
  scenario: string;
  sources: string[];
  maj: string;
  titre: string;
  steps: string[];
  rows: { label: string; cells: string[] }[];
  emotions: (number | null)[];
  secs: { titre: string; html: string }[];
};

const EMO: Record<string, number> = { "😀": 2, "🙂": 1, "😐": 0, "🙁": -1, "😡": -2 };

export function getJourneys(): Journey[] {
  return withFallback("journeys", readJourneys, (v) => v.length === 0);
}
function readJourneys(): Journey[] {
  return listMd("synthese/journeys").map((f) => {
    const slug = f.replace(/\.md$/, "");
    const md = readMd(`synthese/journeys/${f}`)!;
    const titre = /^#\s+(.+)$/m.exec(md.body)?.[1] ?? slug;
    const secs = sections(md.body);
    const table = parseTable(pick(secs, "Vue d'ensemble") ?? "");
    const emoRow = table.rows.find((r) => key(r.label).startsWith("emotion"));
    return {
      slug,
      persona: str(md.data.persona),
      scenario: str(md.data.scenario),
      sources: list(md.data.sources),
      maj: str(md.data.mis_a_jour),
      titre,
      steps: table.head,
      rows: table.rows,
      emotions: table.head.map((_, i) => {
        const c = emoRow?.cells[i] ?? "";
        const e = Object.keys(EMO).find((k) => c.includes(k));
        return e ? EMO[e] : null;
      }),
      secs: titledSections(md.body).filter((s) => !key(s.titre).startsWith("vue d ensemble")),
    };
  });
}

function parseTable(md: string) {
  const tokens = marked.lexer(stripComments(md));
  const t = tokens.find((x): x is Tokens.Table => x.type === "table");
  if (!t) return { head: [] as string[], rows: [] as { label: string; cells: string[] }[] };
  const clean = (s: string) => s.replace(/\*\*/g, "").replace(/\(.*?\)/g, "").trim();
  return {
    head: t.header.slice(1).map((h) => h.text.trim()),
    rows: t.rows.map((r) => ({ label: clean(r[0].text), cells: r.slice(1).map((c) => c.text.trim()) })),
  };
}

// ---------- Opportunity Solution Tree ----------

export type OstKind = "opportunite" | "solution" | "test";
export type OstNode = { kind: OstKind; text: string; hypothese: boolean; children: OstNode[] };

export function getOst() {
  return withFallback("ost", readOst, (v) => v.tree.length === 0 && !v.outcome);
}
function readOst() {
  const md = readMd("synthese/ost.md");
  if (!md) return { outcome: "", tree: [] as OstNode[], exists: false, notes: "" };
  const secs = sections(md.body);
  const outcome = stripComments(pick(secs, "Outcome", "Objectif") ?? str(md.data.outcome)).trim();
  const arbre = pick(secs, "Arbre") ?? "";
  const tokens = marked.lexer(stripComments(arbre));
  const tree: OstNode[] = [];
  for (const t of tokens) if (t.type === "list") tree.push(...ostList(t as Tokens.List));
  return { outcome, tree, exists: true, notes: html(pick(secs, "Notes", "Décisions")) };
}

function ostList(l: Tokens.List): OstNode[] {
  return l.items.map((it) => {
    const textTok = it.tokens.find((t: Token) => t.type === "text") as Tokens.Text | undefined;
    let text = (textTok?.text ?? it.text).split("\n")[0].trim();
    let kind: OstKind = "opportunite";
    const m = /^(opportunit[ée]|solution|test|exp[ée]rience|hypoth[èe]se)\s*[:：]\s*/i.exec(text);
    if (m) {
      const k = key(m[1]);
      kind = k.startsWith("solution") ? "solution" : k.startsWith("opportunite") ? "opportunite" : "test";
      text = text.slice(m[0].length);
    }
    const sub = it.tokens.filter((t: Token): t is Tokens.List => t.type === "list");
    return {
      kind,
      text,
      hypothese: /\(hypoth[èe]se\)/i.test(text),
      children: sub.flatMap(ostList),
    };
  });
}

// ---------- Inspirations ----------

export type Inspi = {
  slug: string;
  titre: string;
  source: string;
  date: string;
  tags: string[];
  image: string | null;
  pourquoi: string;
  reprendre: string;
};

export function getInspis(): Inspi[] {
  return withFallback("inspi", readInspis, (v) => v.length === 0);
}
function readInspis(): Inspi[] {
  return listMd("inbox/inspi")
    .map((f) => {
      const slug = f.replace(/\.md$/, "");
      const md = readMd(`inbox/inspi/${f}`)!;
      const secs = sections(md.body);
      const img = /!\[[^\]]*\]\(([^)]+)\)/.exec(stripComments(md.body))?.[1];
      let image: string | null = null;
      const dir = root === DEMO ? "demo-inspi" : "inspi";
      if (img) image = /^https?:/.test(img) ? img : fs.existsSync(abs(`inbox/inspi/${path.basename(img)}`)) ? `/content/${dir}/${path.basename(img)}` : null;
      return {
        slug,
        titre: str(md.data.titre) || /^#\s+(.+)$/m.exec(md.body)?.[1] || slug,
        source: str(md.data.source),
        date: str(md.data.date_ajout),
        tags: list(md.data.tags),
        image,
        pourquoi: html(pick(secs, "Pourquoi")),
        reprendre: html(pick(secs, "Ce qu'on pourrait reprendre")),
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

// ---------- Compteurs pour l'écran d'accueil ----------

export function getCounts() {
  const ost = getOst();
  const countNodes = (n: OstNode[]): number => n.reduce((a, x) => a + (x.kind === "opportunite" ? 1 : 0) + countNodes(x.children), 0);
  return {
    recherche: getInterviews().length,
    insights: getInsights().groups.reduce((a, g) => a + g.items.length, 0),
    personas: getPersonas().length,
    journeys: getJourneys().length,
    ost: countNodes(ost.tree),
    inspi: getInspis().length,
  };
}
