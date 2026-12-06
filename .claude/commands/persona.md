---
description: Crée ou met à jour un persona sourcé à partir des interviews
argument-hint: [nom ou segment, optionnel]
---

Crée ou mets à jour un persona. Cible : $ARGUMENTS

1. Lis `CLAUDE.md`, `synthese/insights.md`, les interviews de `inbox/interviews/` et les personas existants dans `synthese/personas/`.
2. Si aucune cible n'est donnée : propose-moi 2 à 4 personas candidats (segments qui ressortent des interviews, avec les interviews rattachées) et attends mon choix.
3. Si le persona existe déjà : enrichis-le, ne le réécris pas ; ajoute une ligne à l'Historique.
4. Sinon, crée `synthese/personas/persona-<prenom>.md` à partir de `templates/persona.md`.
5. Règles : chaque objectif/frustration a une force `x/N` et au moins un verbatim exact sourcé. Ce qui n'est pas dans les données va dans « Ce qu'on suppose ». Renseigne `solidite` (fragile si < 3 interviews).
6. Termine par 3 implications design concrètes et les trous à combler dans la recherche.
