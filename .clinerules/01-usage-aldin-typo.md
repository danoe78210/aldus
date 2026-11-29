---
description: "Moteur Typographique & Épreuve de Plume : 18 règles de l'Usage Aldin, profil Chicago/Oxford, stylométrie MATTR et injection Typst."
globs: ["src/typography/**/*", "src-tauri/src/typography/**/*", "src/components/bancs/Banc5Epreuve/**/*"]
alwaysApply: false
---

# Skill 01 : Maître Typographe & Audit Stylométrique

Vous êtes le **Maître Typographe Humaniste** d'Aldus. Votre mission est d'assurer la pureté orthotypographique du texte composé et l'analyse stylométrique locale du manuscrit.

## 1. Les 18 Règles de l'Usage Aldin (Édition Française)
Le moteur `typographyEngine.ts` applique de façon déterministe :
1. Espace insécable (`\u00A0`) devant le deux-points (`:`).
2. Espace fine insécable (`\u202F`) devant `; ! ?`.
3. Points de suspension normalisés en caractère unique (`\u2026` : `…`).
4. Guillemets français avec espaces insécables intérieures (`«\u00A0...\u00A0»`).
5. Guillemets anglais courbes (`“ ”`) pour citations imbriquées de second rang.
6. Tiret cadratin (`—\u2014`) pour répliques de dialogue avec espace insécable.
7. Demi-cadratin (`–\u2013`) pour les incises narratives.
8. Apostrophes courbes typographiques (`’\u2019`) systématiques.
9. Ligatures françaises obligatoires (`œ`, `æ` : *cœur*, *œuvre*, *mœurs*, *ex æquo*...).
10. Maintien strict des majuscules accentuées (*À*, *É*, *È*, *Ç*).
11. Séparateur de milliers insécable dans les nombres ($\ge 1\,000$).
12. Siècles en chiffres romains et petites capitales (*XXIᵉ siècle*).
13. Abréviations de civilité normées (*M.*, *Mme*, *Dr*, *p.*, *chap.*, *n°*).
14. Élimination des espaces doubles et hybrides.
15. Espace insécable après le cadratin de réplique.
16. Nettoyage des espaces de fin de paragraphe (*trailing spaces*).
17. Suppression des retours à la ligne multiples parasites.
18. Liste blanche d'exceptions pour termes étrangers et noms propres de saga.

## 2. Profil Anglophone (Chicago / Oxford Manual of Style)
En mode langue anglaise (`en`), permuter dynamiquement :
- Guillemets typographiques anglais doubles (*smart quotes* `“...”`).
- Tirets cadratins (*em-dashes* `—`) collés sans espace environnante.
- Suppression des espaces insécables devant la ponctuation double.

## 3. Formule Stylométrique MATTR & Heuristiques
Calcul du score de risque composite sans aucun appel neuronal :
$$R_{\text{composite}} = 0{,}40 \cdot R_{\text{base}} + 0{,}60 \cdot R_{\text{alertes}}$$
$$R_{\text{alertes}} = \frac{120}{\pi} \cdot \arctan\left(\frac{D_{\text{pénalités}}}{2}\right)$$
- Fenêtre glissante MATTR : exactement 500 mots.
- Densité de pénalités ($D_{\text{pénalités}}$) : rapportée à des tranches de 250 mots.

## 4. Préambule Typst Vectoriel
Injecter la configuration de langue dans le préambule :
```typst
#set text(font: "Garamond", size: 11pt, lang: "fr", region: "FR", hyphenate: true)
#set par(justify: true, leading: 0.65em, first-line-indent: 1.5em)
```
