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
templates/        ← modèles de chaque livrable
.claude/commands/ ← /interview /synthese /persona /journey /inspi
CLAUDE.md         ← règles et conventions pour Claude
```

## Utilisation

1. Ajouter une interview : `inbox/interviews/2026-12-01-julie.md` puis `/interview inbox/interviews/2026-12-01-julie.md`
2. Synthétiser : `/synthese`
3. Générer : `/persona` puis `/journey julie premiere-commande`

Chaque livrable cite ses sources (interview + verbatim exact).
