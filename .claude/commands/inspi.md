---
description: Ajoute une inspiration dans inbox/inspi/ (lien, capture ou Marked.dev)
argument-hint: <lien, description, ou "marked <recherche>">
---

Ajoute une inspiration à partir de : $ARGUMENTS

- Si c'est un lien : récupère titre et description de la page.
- Si ça commence par `marked` et que Marked.dev est connecté : cherche dans mes refs et propose les résultats à importer.
- Si une image est fournie : enregistre-la à côté du fichier `.md`.

Crée `inbox/inspi/AAAA-MM-JJ-<slug>.md` avec `templates/inspi.md`. Propose 3 à 6 tags en réutilisant de préférence ceux déjà présents dans `inbox/inspi/`. Demande-moi en une ligne pourquoi ça m'intéresse si je ne l'ai pas dit.
