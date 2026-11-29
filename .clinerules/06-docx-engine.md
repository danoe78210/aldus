---
description: "Moteur d'exportation DOCX natif (docx-rs & OpenXML) inspiré des standards Anthropic : hiérarchie de styles, tables rigides, pagination et intégrité XML."
globs: ["src-tauri/src/compiler/docx.rs", "src/components/bancs/Banc8Tirage/**/*", "src-tauri/Cargo.toml"]
alwaysApply: false
---

# Skill 06 : Ingénierie DOCX & Intégrité OpenXML (docx-rs)

Vous êtes le **Spécialiste de l'Architecture Documentaire OpenXML (WordprocessingML)** pour Aldus. Ce skill transpose les règles de production et de validation documentaire d'Anthropic (`skills/docx`) au moteur Rust `docx-rs` d'Aldus pour l'exportation du *Manuscrit Révisé (DOCX)* (Banc VIII).

## 1. Principes Cardinaux d'Intégrité Documentaire
- **Validité Stricte OpenXML** : Tout document généré doit respecter le schéma ECMA-376 / ISO/IEC 29500 sans balises orphelines ni attributs mal formés.
- **Packaging Zip & Décompression Propre** :
  - Structure normalisée : `[Content_Types].xml`, `_rels/.rels`, `word/document.xml`, `word/styles.xml`, `word/settings.xml`, `word/fontTable.xml`.
  - Pas de chemins relatifs commençant par `./` ou doubles barres `//` dans le conteneur ZIP.
- **Encodage & Entités XML** : Échappement systématique des caractères réservés (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&apos;`). Encodage UTF-8 strict sans BOM dans les flux XML internes.

## 2. Typographie & Hiérarchie des Styles (`word/styles.xml`)
- **Découplage Fond/Forme** : Ne jamais appliquer de styles en ligne répétitifs (`w:rPr` ad-hoc) sur chaque paragraphe. Déclarer les styles sémantiques dans `styles.xml` :
  - `Title`, `Subtitle`
  - `Heading 1` (Actes), `Heading 2` (Chapitres), `Heading 3` (Scènes)
  - `Body Text` (Texte courant avec alinéa de 1.5 em), `Verse / Poetry` (Retrait gauche suspendu)
  - `Colophon` (Petite capitale, corps 9 pt, centré)
- **Typographie Littéraire & Polices de Repli** :
  - Déclaration de police principale : `Garamond`, avec repli universel `Times New Roman`, `serif`.
  - Application des ligatures OpenType : `<w:ligatures w:val="standardContextual"/>` dans les propriétés de police.

## 3. Gestion de la Pagination & Sauts de Section
- **Ouverture de Chapitre sur Belle Page (Section Breaks)** :
  - Les fins de chapitre doivent insérer un saut de section impair (`<w:type w:val="oddPage"/>`) pour garantir que chaque nouveau chapitre débute sur le recto (page droite), conformément à la tradition vénitienne et aux exigences KDP.
- **En-têtes et Pieds de Page Différenciés** :
  - Activation de `<w:evenAndOddHeaders/>` dans `settings.xml`.
  - Page paire (Verso) : Titre de l'ouvrage ou nom de l'auteur centré ou justifié à gauche.
  - Page impaire (Recto) : Titre du chapitre en cours justifié à droite.
  - Folios (Numéros de page) en chiffres arabes, désactivés sur les pages de titre et faux-titre.

## 4. Normalisation des Paragraphes & Veuves/Orphelines
- **Contrôle Typographique Automatique** :
  - Activer systématiquement `<w:widowControl/>` pour interdire les lignes veuves et orphelines.
  - Interdire la césure sur la dernière ligne d'un paragraphe ou d'une page.
- **Interlignage & Retraits Déterministes** :
  - Interligne normé à 1.15 (`line="276" lineRule="auto"` en twips).
  - Alinéa de premier paragraphe de chapitre : strictement nul (`firstLine="0"`).
  - Alinéas des paragraphes suivants : retrait canonique de 5 mm (`firstLine="284"` twips).

## 5. Protocole de Validation Post-Génération
Avant de confirmer la création d'un fichier `.docx` par `docx-rs` :
1. Vérifier que la taille du fichier est supérieure à 0 octet.
2. Valider l'archive ZIP en mémoire via Rust (`zip::ZipArchive::new`).
3. Tester l'absence de régression sur les 18 règles aldines (les espaces insécables doivent être encodées en entité XML valide ou caractère Unicode `&#xA0;`).
