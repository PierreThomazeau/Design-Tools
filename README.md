# Design-Tools

Repo central de mon process design, pensé pour être utilisé avec Claude Code.

```
inbox/
  inspi/          ← inspirations (liens, captures, notes)
  interviews/     ← transcripts d'interviews (1 fichier / interview)
synthese/
  insights.md     ← pain points, besoins, verbatims
  personas/
  journeys/
  ost.md          ← opportunity solution tree
templates/        ← modèles de chaque livrable
.claude/commands/ ← /interview /synthese /persona /journey /ost /inspi
src/              ← le site (Next.js + three.js)
demo/             ← contenu fictif pour prévisualiser le site
CLAUDE.md         ← règles et conventions pour Claude
```

## Utilisation

1. Ajouter une interview : `inbox/interviews/2026-12-01-julie.md` puis `/interview inbox/interviews/2026-12-01-julie.md`
2. Synthétiser : `/synthese`
3. Générer : `/persona` puis `/journey julie premiere-commande`

Chaque livrable cite ses sources (interview + verbatim exact).

## Le site

Le repo se lit aussi comme un site, dessiné dans l'esprit des objets Braun de Dieter Rams : un lecteur
en 3D (plastique blanc chaud, aluminium, grille perforée) et une cartouche par skill
(Recherche, Synthèse, UX, Stratégie, UI), rangées sur un présentoir. On glisse une cartouche dans la fente,
l'afficheur la lit, puis la vue s'ouvre :
interview snapshots, insights, personas, customer journeys, opportunity solution tree, inspirations.

```bash
npm install
npm run dev     # lit le vrai contenu du repo
npm run demo    # force demo/ partout (sinon demo/ ne sert qu'aux sections encore vides)
```

Déploiement : projet Vercel relié à ce repo, framework Next.js, aucun réglage particulier.
Chaque push sur `main` reconstruit le site avec le contenu à jour.

![Accueil](docs/site/accueil.png)
