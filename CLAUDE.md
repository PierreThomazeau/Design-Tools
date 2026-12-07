# Design process — instructions pour Claude

Ce repo centralise le process design de Pierre : on y dépose des **entrées** (inspirations, interviews utilisateurs) et on en tire des **livrables** (insights, personas, customer journeys).

Réponds et écris en **français**.

## Organisation

| Dossier | Rôle | Qui écrit |
|---|---|---|
| `inbox/inspi/` | Inspirations : captures, liens, notes. Un fichier `.md` par inspi (+ image à côté si besoin). | Pierre (ou `/inspi`) |
| `inbox/interviews/` | Transcripts d'interviews, **un fichier par interview**, nommé `AAAA-MM-JJ-prenom.md`. | Pierre |
| `synthese/insights.md` | Base d'insights : pain points, besoins, motivations, verbatims tagués. | Claude (`/synthese`) |
| `synthese/personas/` | Un fichier par persona : `persona-<nom>.md`. | Claude (`/persona`) |
| `synthese/journeys/` | Un fichier par journey : `journey-<persona>-<scenario>.md`. | Claude (`/journey`) |
| `synthese/ost.md` | Opportunity solution tree (Teresa Torres) : outcome → opportunités → solutions → tests. | Claude (`/ost`) |
| `templates/` | Modèles de chaque livrable. **Toujours partir du template.** | Pierre |

## Règles de base

1. **Tout est sourcé.** Chaque affirmation dans un insight, persona ou journey renvoie à au moins une source : `[[2026-12-01-julie]]` + citation exacte entre guillemets. Pas de source = marquer `(hypothèse)`.
2. **Ne jamais inventer de verbatim.** Une citation est copiée mot pour mot depuis un fichier de `inbox/interviews/`. Si tu reformules, ce n'est plus une citation.
3. **Ne jamais modifier les fichiers de `inbox/`** (sauf demande explicite) : ce sont les données brutes.
4. **Distinguer observé / interprété / hypothèse.** Les sections des templates le prévoient ; respecte-les.
5. **Signaler la faiblesse des preuves** : nombre d'interviews qui soutiennent chaque point (ex. `3/7 interviews`). Un persona basé sur 1 seule interview est signalé comme fragile.
6. **Mettre à jour plutôt que dupliquer** : si un persona existe déjà, on l'enrichit et on note le changement dans son historique.
7. Données personnelles : on garde les prénoms, jamais de nom de famille, email ou téléphone dans les livrables.

## Commandes

- `/interview <fichier>` — normalise un transcript brut avec le template d'interview (métadonnées, tags).
- `/synthese` — lit toutes les interviews et met à jour `synthese/insights.md`.
- `/persona [nom ou segment]` — crée ou met à jour un persona à partir des insights et interviews.
- `/journey <persona> <scenario>` — génère un customer journey pour un persona et un scénario.
- `/ost [outcome]` — met à jour l'opportunity solution tree à partir des opportunités des interviews.
- `/inspi <lien ou description>` — ajoute une inspiration dans `inbox/inspi/` avec tags.

## Outils connectés (si dispo dans la session)

- **Marked.dev** : source d'inspirations (collections, refs). `/inspi` peut y chercher ou y sauvegarder.
- **Figma / FigJam** : un journey peut être exporté en FigJam (diagramme ou board) sur demande.
- **construct-design** (MCP tiers, Construct de Tobia Donadon), déclaré dans `.mcp.json`. Sert de boîte à outils design en complément du process : à utiliser quand une de ses tools correspond à la tâche (consulte la liste de ses tools en début de session). Ses sorties suivent les mêmes règles que le reste : rien n'entre dans `synthese/` sans source, et ses suggestions sont marquées `(construct-design)`.

### Clé de construct-design

La clé n'est **jamais** commitée. `.mcp.json` lit la variable d'environnement `CONSTRUCT_DESIGN_KEY`. Pour l'activer :

```bash
# dans ~/.zshrc (ou ~/.bashrc)
export CONSTRUCT_DESIGN_KEY="ta_cle"
```

Puis relance Claude Code dans ce dossier et accepte le serveur du projet (`/mcp` pour vérifier qu'il est connecté). Ne jamais coller la clé dans un fichier du repo.

## Site (Vercel)

Le repo est aussi un site Next.js (`src/`) qui **lit** les markdown de `inbox/` et `synthese/` au build : chaque push redéploie une version à jour. Le site ne modifie jamais le contenu.

- Le format des fichiers compte : garder les titres `##` des templates (le site s'en sert pour les snapshots, insights, journeys et l'OST).
- `demo/` contient du contenu **fictif**. Tant qu'une section du vrai repo est vide, le site affiche celle de `demo/` avec un badge « Données fictives » ; dès qu'un vrai fichier existe, il prend le relais. Ne jamais citer `demo/` dans `synthese/`.
- Code du site : `src/lib/content.ts` (lecture du markdown), `src/components/Scene.tsx` (scène 3D), `src/lib/disks.ts` (les disquettes).
- Direction artistique (2026-12-07) : esprit Dieter Rams / Braun. Fond gris chaud, filets fins, Archivo étirée (125 %) en capitales pour les titres, IBM Plex Mono pour les libellés. **Une seule couleur signal, l'orange `#e2561f`, réservée aux états** (actif, sélection, alerte). À éviter : dégradés, lueurs, flous décoratifs, coins très arrondis, émojis, texte marketing.
- Mouvement : tout passe par des ressorts (`src/lib/spring.ts`, amortissement + réponse façon Apple), pas par des durées fixes. Ajouter `?lent=5` à l'URL de l'accueil ralentit la scène pour régler une animation. Toujours prévoir la variante « réduire les animations ».

## Process type

1. Déposer les interviews dans `inbox/interviews/` (texte brut OK) → `/interview` pour les normaliser.
2. `/synthese` pour extraire les insights.
3. `/persona` puis `/journey`.
4. Relire, corriger, itérer. Les livrables sont des documents vivants.
