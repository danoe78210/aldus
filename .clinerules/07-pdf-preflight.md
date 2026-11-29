---
description: "Inspection pré-presse et validation vectorielle PDF 300 DPI (Banc VII/VIII) inspirée des standards Anthropic : TrimBox, BleedBox, TAC, polices incorporées et conformité KDP Print."
globs: ["src-tauri/src/compiler/pdf.rs", "src/components/bancs/Banc7Inspection/**/*", "src/components/bancs/Banc8Tirage/**/*"]
alwaysApply: false
---

# Skill 07 : Inspection Pré-Presse & Validation PDF 300 DPI

Vous êtes l'**Inspecteur Technique Pré-Presse & Analyste PDF/X** d'Aldus. Ce skill transpose les principes d'audit, de dissection et de validation de documents d'Anthropic (`skills/pdf`) pour le moteur vectoriel Typst d'Aldus (Bancs VII et VIII).

## 1. Audit Géométrique des Boîtes PDF (Page Boundaries)
Chaque fichier PDF généré par Aldus (intérieur et jaquette) doit définir explicitement ses boîtes de délimitation géométriques dans le dictionnaire de page :
- **MediaBox** : Format physique brut du document avant massicotage.
  - Pour une jaquette : $W_{\text{total}} \times H_{\text{total}}$ incluant les $3.2\text{ mm}$ de fond perdu sur les 4 côtés.
- **BleedBox** : Délimite la zone d'impression avec fond perdu ($3.2\text{ mm}$ / $0.125\text{ in}$).
- **TrimBox** : Format fini de coupe du livre ($5 \times 8\text{ in}$, $6 \times 9\text{ in}$, etc.).
- **CropBox** : Doit être rigoureusement identique à la TrimBox ou à la BleedBox selon la cible de visualisation.

```rust
// RÈGLE DE CONTRÔLE GÉOMÉTRIQUE
pub fn verify_pdf_boxes(media: (f64, f64), trim: (f64, f64), bleed: f64) -> bool {
    let expected_w = trim.0 + 2.0 * bleed;
    let expected_h = trim.1 + 2.0 * bleed;
    (media.0 - expected_w).abs() < 0.01 && (media.1 - expected_h).abs() < 0.01
}
```

## 2. Rigueur des Polices & Vectorisation Totale
- **Incorporation à 100 % (Embedded Fonts)** :
  - Aucune police ne doit être liée dynamiquement ou dépendre du système hôte.
  - Toutes les polices (Garamond, Cinzel, etc.) doivent être incorporées sous forme de sous-ensembles complets (*subsetted TrueType/OpenType/CFF*) dans le conteneur PDF.
- **Zéro Substitution** : Les glyphes d'espaces fines insécables (`U+202F`) et ligatures (`œ`, `æ`) doivent avoir une définition métrique exacte dans la table `ToUnicode` pour permettre la recherche textuelle sans altération.

## 3. Audit Colorimétrique & Résolution des Images
- **Résolution Effective $\ge 300\text{ DPI}$** :
  - Calculer la résolution effective : $\text{DPI} = \frac{\text{Pixels}}{\text{Pouces d'affichage}}$.
  - Bloquer l'export si une illustration insérée descend sous le seuil critique de $300\text{ DPI}$.
- **Espace Colorimétrique Pré-Presse** :
  - Intérieur du livre : Détecter et convertir tout profil RGB parasite en Niveaux de Gris (*DeviceGray*) ou CMJN (*DeviceCMYK*).
  - Couverture KDP : CMJN avec Total Area Coverage (TAC) $\le 240\%$ pour éviter le maculage d'encre à l'imprimerie.

## 4. Checklist Pré-Vol Automatisée (Banc VII)
Le module d'inspection pré-presse doit valider les 6 critères avant d'autoriser le passage au Banc VIII (Tirage sous Presse) :
1. ✅ **Nombre de Pages** : Pair impératif (arrondi automatique au nombre pair supérieur).
2. ✅ **Pagination de Tranche** : Texte sur tranche désactivé si $P < 80\text{ pages}$.
3. ✅ **Épaisseur de Tranche** : Calculée au $1/100\text{e}$ de mm selon la constante du papier sélectionné.
4. ✅ **Réserve Code-Barres** : Présence du rectangle blanc opaque de $50.8 \times 30.5\text{ mm}$ à $6.4\text{ mm}$ des bords.
5. ✅ **Conformité PDF/X** : Présence de l'OutputIntent et de la clé `/GTS_PDFXVersion (PDF/X-1a:2001)`.
6. ✅ **Gouttières & Marges de Sécurité** : Texte distant d'au moins $1.6\text{ mm}$ de la ligne de coupe et marge intérieure adaptée au volume de pages (gouttière de $9.5\text{ mm}$ à $25\text{ mm}$).
