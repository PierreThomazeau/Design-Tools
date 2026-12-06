---
description: Génère un customer journey sourcé pour un persona et un scénario
argument-hint: <persona> <scenario>
---

Génère un customer journey. Arguments : $ARGUMENTS

1. Lis le persona dans `synthese/personas/`, `synthese/insights.md` et les interviews sources. Si le persona n'existe pas, propose de le créer d'abord avec `/persona`.
2. Si le scénario est flou, propose 2-3 scénarios tirés des interviews et attends mon choix.
3. Crée `synthese/journeys/journey-<persona>-<scenario>.md` à partir de `templates/journey.md`.
4. 4 à 7 étapes. Pour chaque étape : actions, points de contact, pensées, émotion, pain points, opportunités. Chaque pain point et émotion forte s'appuie sur un verbatim exact sourcé ; sinon `(hypothèse)`.
5. Identifie les 2-3 moments de vérité.
6. Propose à la fin d'exporter le journey en FigJam si Figma est connecté.
