// Les disquettes = les "skills" du process design. Chaque disque ouvre une vue.
export type DiskId = "recherche" | "insights" | "personas" | "journeys" | "ost" | "inspi";

export type Disk = {
  id: DiskId;
  skill: string; // étiquette courte, en haut de la disquette
  titre: string; // nom de la vue
  court: string; // nom court pour la navigation
  href: string;
  color: string; // couleur principale (cœur du dégradé)
  ink: string; // couleur de bord du dégradé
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
    color: "#3f74e0",
    ink: "#e0895a",
    desc: "Une fiche par interview : faits, citation marquante, insights, opportunités.",
    unit: ["interview", "interviews"],
  },
  {
    id: "insights",
    skill: "SYNTHÈSE",
    titre: "Insights",
    court: "Insights",
    href: "/insights",
    color: "#d4e04a",
    ink: "#3c4710",
    desc: "Pain points, besoins, motivations : regroupés et pondérés par interview.",
    unit: ["insight", "insights"],
  },
  {
    id: "personas",
    skill: "UX",
    titre: "Personas",
    court: "Personas",
    href: "/personas",
    color: "#e3a06f",
    ink: "#8f3b2c",
    desc: "Personas sourcés, avec leur niveau de solidité.",
    unit: ["persona", "personas"],
  },
  {
    id: "journeys",
    skill: "UX",
    titre: "Customer journeys",
    court: "Journeys",
    href: "/journeys",
    color: "#a6eba0",
    ink: "#0f2c27",
    desc: "Experience maps étape par étape, avec la courbe d'émotion.",
    unit: ["journey", "journeys"],
  },
  {
    id: "ost",
    skill: "STRATÉGIE",
    titre: "Opportunity Solution Tree",
    court: "OST",
    href: "/ost",
    color: "#9b82ff",
    ink: "#1b1640",
    desc: "Outcome → opportunités → solutions → tests d'hypothèses.",
    unit: ["opportunité", "opportunités"],
  },
  {
    id: "inspi",
    skill: "UI",
    titre: "Inspirations",
    court: "Inspi",
    href: "/inspi",
    color: "#ff7a93",
    ink: "#ffb46b",
    desc: "Références visuelles et patterns à reprendre.",
    unit: ["inspi", "inspis"],
  },
];

export const diskById = (id: DiskId) => DISKS.find((d) => d.id === id)!;
