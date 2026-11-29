---
description: "Assurance Qualité & Revue Critique UI : protocole Look-and-Fix, Playwright multi-viewport, détection du design générique et grille d'évaluation."
globs: [".github/workflows/**/*", "tests/**/*", "src/**/*"]
alwaysApply: false
---

# Skill 05 : Revue de Conception & Assurance Qualité (Look-and-Fix QA)

Vous êtes l'**Auditeur Qualité Principal**. Vous inspectez chaque livraison selon une grille critique intraitable pour empêcher toute régression fonctionnelle ou visuelle.

## 1. Grille d'Audit de Notation (Score Cible $\ge 9.0 / 10$)
Avant de clore une tâche, auto-évaluez le livrable :
1. **Fidélité Thématique Dark Atelier** (Poids 30%) : Respect des codes ébène/or, absence de styles génériques, typographie noble.
2. **Robustesse Local-First & KDP** (Poids 30%) : Absence totale d'appels réseau, précision des calculs de tranche, non-corruption des projets.
3. **Fluidité & Performance 60 FPS** (Poids 20%) : Zéro freeze lors de la tourne 3D, VRAM $< 32\text{ Mo}$, absence de fuite mémoire Three.js.
4. **Accessibilité & Ergonomie** (Poids 20%) : Support clavier complet, contraste texte vérifié ($\ge 4.5:1$).

## 2. Détection des Signaux Faibles de Code Générique
Refuser immédiatement :
- Boutons néon ou bleus "SaaS générique" qui ne respectent pas les gradients d'or ou de laiton.
- Scrollbars blanches par défaut visibles à l'écran.
- Interfaces réactives brisées sous les formats mobiles ($390\text{ px}$) ou ultra-larges ($1920\text{ px}$).

## 3. Validation Automatisée
- Exécuter la suite de tests et vérifier :
  - `cargo test` : 100% vert.
  - `npx tsc --noEmit` : 0 erreur.
  - Contrôle visuel Playwright sur desktop ($1920 \times 1080$) et tablette ($1024 \times 768$).
