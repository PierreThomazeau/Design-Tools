// Les disquettes = les "skills" du process design. Chaque disque ouvre une vue.
export type DiskId = "recherche" | "insights" | "personas" | "journeys" | "ost" | "inspi";

export type Disk = {
  id: DiskId;
  skill: string; // étiquette courte, en haut de la disquette
  titre: string; // nom de la vue
  court: string; // nom court pour la navigation
  href: string;
  color: string; // teinte de la coque (gamme de gris, comme une gamme de produits Braun)
  ink: string; // encre de l'étiquette sur cette coque
  desc: string; // affiché sur l'écran au survol
  unit: [string, string]; // singulier / pluriel pour le compteur
};

export const DISKS: Disk[] = [
  {
    id: "recherche",
    skill: "RECHERCHE",
    titre: "Interview snapshots",
    court: "Snapshots",
    href: "/recherche",
    color: "#ecebe6",
    ink: "#2b2a28",
    desc: "Une fiche par interview : faits, citation marquante, insights, opportunités.",
    unit: ["interview", "interviews"],
  },
  {
    id: "insights",
    skill: "SYNTHÈSE",
    titre: "Insights",
    court: "Insights",
    href: "/insights",
    color: "#dcdad3",
    ink: "#2b2a28",
    desc: "Pain points, besoins, motivations : regroupés et pondérés par interview.",
    unit: ["insight", "insights"],
  },
  {
    id: "personas",
    skill: "UX",
    titre: "Personas",
    court: "Personas",
    href: "/personas",
    color: "#c7c4bc",
    ink: "#2b2a28",
    desc: "Personas sourcés, avec leur niveau de solidité.",
    unit: ["persona", "personas"],
  },
  {
    id: "journeys",
    skill: "UX",
    titre: "Customer journeys",
    court: "Journeys",
    href: "/journeys",
    color: "#a9a69f",
    ink: "#1f1e1c",
    desc: "Experience maps étape par étape, avec la courbe d'émotion.",
    unit: ["journey", "journeys"],
  },
  {
    id: "ost",
    skill: "STRATÉGIE",
    titre: "Opportunity Solution Tree",
    court: "OST",
    href: "/ost",
    color: "#5d5b57",
    ink: "#f0eee9",
    desc: "Outcome, opportunités, solutions, tests d'hypothèses.",
    unit: ["opportunité", "opportunités"],
  },
  {
    id: "inspi",
    skill: "UI",
    titre: "Inspirations",
    court: "Inspi",
    href: "/inspi",
    color: "#2f2e2c",
    ink: "#f0eee9",
    desc: "Références visuelles et patterns à reprendre.",
    unit: ["inspi", "inspis"],
  },
];

export const diskById = (id: DiskId) => DISKS.find((d) => d.id === id)!;
