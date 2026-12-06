// Les disquettes = les "skills" du process design. Chaque disque ouvre une vue.
export type DiskId = "recherche" | "insights" | "personas" | "journeys" | "ost" | "inspi";

export type Disk = {
  id: DiskId;
  skill: string; // étiquette courte, en haut de la disquette
  titre: string; // nom de la vue
  court: string; // nom court pour la navigation
  href: string;
  color: string; // plastique de la disquette
  ink: string; // bande de couleur de l'étiquette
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
    color: "#2f4f7a",
    ink: "#2f4f7a",
    desc: "Une fiche par interview : faits, citation marquante, insights, opportunités.",
    unit: ["interview", "interviews"],
  },
  {
    id: "insights",
    skill: "SYNTHÈSE",
    titre: "Insights",
    court: "Insights",
    href: "/insights",
    color: "#c8962c",
    ink: "#b07d14",
    desc: "Pain points, besoins, motivations : regroupés et pondérés par interview.",
    unit: ["insight", "insights"],
  },
  {
    id: "personas",
    skill: "UX",
    titre: "Personas",
    court: "Personas",
    href: "/personas",
    color: "#a8432f",
    ink: "#a8432f",
    desc: "Personas sourcés, avec leur niveau de solidité.",
    unit: ["persona", "personas"],
  },
  {
    id: "journeys",
    skill: "UX",
    titre: "Customer journeys",
    court: "Journeys",
    href: "/journeys",
    color: "#3f6e45",
    ink: "#3f6e45",
    desc: "Experience maps étape par étape, avec la courbe d'émotion.",
    unit: ["journey", "journeys"],
  },
  {
    id: "ost",
    skill: "STRATÉGIE",
    titre: "Opportunity Solution Tree",
    court: "OST",
    href: "/ost",
    color: "#2a2826",
    ink: "#2a2826",
    desc: "Outcome → opportunités → solutions → tests d'hypothèses.",
    unit: ["opportunité", "opportunités"],
  },
  {
    id: "inspi",
    skill: "UI",
    titre: "Inspirations",
    court: "Inspi",
    href: "/inspi",
    color: "#d0662c",
    ink: "#c4561a",
    desc: "Références visuelles et patterns à reprendre.",
    unit: ["inspi", "inspis"],
  },
];

export const diskById = (id: DiskId) => DISKS.find((d) => d.id === id)!;
