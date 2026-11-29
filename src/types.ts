export type ActiveMenu =
  | 'reglages'
  | 'infos'
  | 'ecritoire'
  | 'bibliotheque'
  | 'organisation'
  | 'couverture'
  | 'correcteur'
  | 'epreuve-plume'
  | 'export'
  | 'studio-audio'
  | 'discotheque'
  | 'banc-epreuve'
  | 'lecteur'
  | 'salon';

export interface SalonTarget {
  bookId: string;
  file: { path: string; format: 'epub' | 'pdf' | 'docx' };
}

/** Disque (et piste) posé sur la platine du Lecteur. */
export interface DeckSelection {
  bookId: string;
  chapterIndex?: number;
  autoPlay: boolean;
}

export type NavPole = 'ecritoire' | 'presse' | 'oratoire' | 'bibliotheque';

export type ShelfId = string;

export interface Shelf {
  id: ShelfId;
  label: string;
  isCustom: boolean;
  isVisible: boolean;
}

export interface Book {
  id: string;
  title: string;
  tome?: string;
  shelfId: ShelfId;
  colorHex?: string;
  files?: LibraryFile[];
  coverPath?: string;
  sourceDirectory?: string;
  pageCount?: number | null;
  chapterCount: number;
  chapterCountAvailable?: boolean;
  lastModified?: number | null;
  fileStatistics?: Record<string, LibraryFileStatistics>;
  audio?: AudioEdition;
}

export interface AudioEdition {
  engine: string;
  voiceId: string;
  voiceName: string;
  generatedAt: number;
  chapters: AudioChapter[];
  casting?: VoiceCasting;
  adaptations?: ChapterAdaptation[];
}

/** Rôle de la distribution : texte courant, dialogues par défaut, ou personnage créé par l'auteur. */
export type CastingRoleKind = "narrator" | "unattributed-dialogue" | "character";

export interface CharacterVoiceMapping {
  role: string;
  kind: CastingRoleKind;
  voiceId: string;
}

export interface VoiceCasting {
  mappings: CharacterVoiceMapping[];
  updatedAt?: number;
}

export type ScriptRuleId = "strip-incises" | "breath-pauses" | "proper-nouns";

/** Prononciation de substitution d'un nom propre (« Aldus » → « Aldusse »). */
export interface PronunciationEntry {
  name: string;
  spoken: string;
}

export interface ScriptRule {
  id: ScriptRuleId;
  enabled: boolean;
  /** Table de substitution, propre à la règle `proper-nouns`. */
  substitutions?: PronunciationEntry[];
}

export interface PodcastLine {
  /** Nom du rôle de la distribution (Narrateur, Dialogues ou personnage). */
  role: string;
  kind: CastingRoleKind;
  text: string;
  /** Indication de jeu à l'attention du moteur vocal. */
  direction?: string;
  /** Rang du paragraphe d'origine dans le chapitre. */
  source: number;
}

/** Retouche de l'auteur sur une réplique, repérée par son rang source. */
export interface LineEdit {
  source: number;
  text?: string;
  role?: string;
  kind?: CastingRoleKind;
  /** Réplique écartée du script par l'auteur. */
  removed?: boolean;
}

/** État persisté de l'adaptation d'un chapitre : règles, table phonétique et retouches. */
export interface ChapterAdaptation {
  chapterIndex: number;
  rules: ScriptRule[];
  edits: LineEdit[];
  /** Le chapitre a été transcrit en script podcast. */
  transcribed?: boolean;
  updatedAt?: number;
}

export interface BurnRole {
  role: string;
  kind: CastingRoleKind;
  voiceId: string;
  lines: number;
}

/** Métadonnées de gravure d'une piste : date, durée, mode et distribution employée. */
export interface TrackBurn {
  burnedAt: number;
  durationSeconds?: number;
  mode: "mono" | "polyphonic";
  roles: BurnRole[];
}

export interface PodcastScript {
  chapterIndex: number;
  lines: PodcastLine[];
  rules: ScriptRule[];
}

export interface AudioChapter {
  index: number;
  title: string;
  path: string;
  burn?: TrackBurn;
}

export interface AudioChapterChoice {
  index: number;
  title: string;
  wordCount: number;
  pageCount: number;
  estimatedDurationSeconds: number;
}

export type VoiceGender = "male" | "female" | "neutral";

export interface AudioVoice {
  id: string;
  name: string;
  language?: string | null;
  gender?: VoiceGender;
}

export interface AudioConfig {
  cpml_accepted: boolean;
  cpml_accepted_at?: string | null;
  engine_mode: "integrated" | "external";
}

export interface AudioInitProgressPayload {
  percent: number;
  stage: string;
  isReady: boolean;
  error?: string;
}

export interface AudioEngineDownloadProgress {
  percent: number;
  downloadedBytes: number;
  totalBytes: number;
}

export interface UpdateStatus {
  available: boolean;
  latestVersion: string;
  releaseUrl: string | null;
  notes: string | null;
}

export interface AudioGenerationProgress {
  bookId: string;
  chapterIndex: number;
  chapterCount: number;
  chapterTitle: string;
  progress: number;
  status: string;
  segmentIndex?: number;
  segmentCount?: number;
}

export interface LibraryFileStatistics {
  pageCount?: number | null;
  chapterCount?: number | null;
  wordCount?: number | null;
  metadataModified?: string | null;
  lastModified?: number | null;
  fileSize?: number | null;
}

export interface LibraryFile {
  path: string;
  format: "epub" | "pdf" | "docx" | "audio";
}

export interface ScannedBook {
  title: string;
  files: LibraryFile[];
  coverPath?: string | null;
  existingBookId?: string | null;
}

export interface LibraryConfig {
  shelves: Shelf[];
  books: Book[];
}

export type LogLevel = 'info' | 'success' | 'warning' | 'error';

export interface LogEntry {
  id: string;
  time: string;
  level: LogLevel;
  message: string;
}

export interface PaginationResult {
  pageCount: number;
  isMeasured: boolean;
}

export interface SnapshotEntry {
  filename: string;
  createdAt: string;
  sizeBytes: number;
}

/** Correction appliquée pendant une session de relecture (journal du correcteur). */
export interface AppliedCorrection {
  id: string;
  original: string;
  replacement: string;
  timestamp: Date;
}

/** Unité de mesure d'un format de coupe. */
export type TrimUnit = 'in' | 'mm';

/**
 * Configuration de mise en page du manuscrit EXPORTÉ (Word / PDF KDP).
 *
 * Portée stricte : ces valeurs ne décrivent que le gabarit du document final
 * généré (métadonnées + règles de mise en page pour les moteurs d'export).
 * Elles ne modifient en aucun cas la typographie de l'interface logicielle
 * ni les styles CSS globaux du studio.
 */
export interface ManuscriptLayoutConfig {
  /** Format physique (trim size), ex. « 6x9 ». */
  trimSize: string;

  // Corps de texte
  /** Police du corps de texte, ex. « Garamond ». */
  bodyFont: string;
  /** Taille du corps : 9 | 10 | 10.5 | 11 | 12 | 13 | 14. */
  bodySize: number;
  /** Interligne : 1 | 1.15 | 1.25 | 1.5 | 2. */
  lineSpacing: number;
  /** Justification : 'left' (gauche) ou 'justify' (justifié). */
  textAlignment: 'left' | 'justify';
  /** Lettrine (grand D initial en tête de chapitre). */
  dropCap: boolean;

  // Titres et sous-titres
  /** Police du titre de chapitre ('body' = identique au corps de texte). */
  chapterTitleFont: string;
  /** Taille du titre de chapitre : 12 | 14 | 16 | 18 | 20. */
  chapterTitleSize: number;
  /** Police des sous-titres ('body' = identique au corps de texte). */
  subtitleFont: string;
  /** Taille des sous-titres : 11 | 12 | 14 | 16. */
  subtitleSize: number;
}

/** Traitement colorimétrique des images pour l'export PDF. */
export type ImageColorMode = 'color' | 'grayscale';

/**
 * Configuration des sources brutes du roman (dossier unique « Mes sources »).
 *
 * Un **dossier unique (Workspace)** centralise l'intégralité des fichiers du
 * projet : chapitres et illustrations y cohabitent et sont répartis
 * automatiquement par le moteur de tri selon leur extension (voir
 * `utils/sources.ts`).
 *
 * Portée « configuration de projet » : ne modifie pas l'interface du studio.
 */
export interface SourcesConfig {
  /** Chemin du dossier unique contenant tous les fichiers (null si non défini). */
  directory: string | null;
  /** Traitement des images pour le PDF (couleur ou niveaux de gris). */
  colorMode: ImageColorMode;
}

/** Niveau de verbosité du journal de diagnostic. */
export type LogDiagnosticLevel = 'standard' | 'diagnostic';

/**
 * Configuration du journal des erreurs.
 * Portée « configuration de projet » : ne modifie pas l'interface du studio.
 */
export interface ErrorLogConfig {
  /** Niveau de diagnostic : 'standard' (alertes) ou 'diagnostic' (tout). */
  level: LogDiagnosticLevel;
  /** Dossier du fichier journal (null → dossier système par défaut). */
  directory: string | null;
}

/**
 * Métadonnées du roman (onglet « Informations »).
 * Portée « configuration de projet » : utilisées pour la génération du livre
 * (page de copyright, métadonnées EPUB/Word). Ne modifient pas l'interface.
 */
export interface BookInfoConfig {
  // --- Section A : Identité de l'œuvre ---
  /** Titre du livre (obligatoire). */
  title: string;
  /** Sous-titre. */
  subtitle: string;
  /** Nom de la série / saga (optionnel). */
  sagaTitle: string;
  /** Numéro de tome (champ numérique, conservé en texte). */
  volumeNumber: string;

  // --- Section B : Auteurs et contributeurs ---
  /** Nom de l'auteur principal. */
  author: string;
  /** Traducteur ou illustrateur (optionnel). */
  contributor: string;

  // --- Section C : Édition et mentions légales ---
  /** Nom de l'éditeur (vide → « Autoédition »). */
  publisher: string;
  /** Code ISBN. */
  isbn: string;
  /** Date de parution (ex. « Octobre 2026 »). */
  year: string;
  /** Lieu d'impression (achevé d'imprimer — conformité légale). */
  printLocation: string;

  // --- Section D : Éléments annexes ---
  /** Autres œuvres du même auteur (page « Du même auteur » si renseigné). */
  otherBooks: string;

  // --- Champs hérités (conservés pour compatibilité de persistance) ---
  /** Mention de copyright (vide → standard légal calculé à l'export). */
  copyright: string;
  /** Site web de l'auteur. */
  website: string;
}

/** Type d'élément de la structure du roman (onglet Organisation). */
export type StructureItemType = 'act' | 'chapter' | 'image' | 'special';

/**
 * Rôle éditorial d'une **page spéciale** (page modulaire rédigée par l'auteur).
 * Le rôle oriente le moteur de compilation (mise en forme, saut de page impaire…).
 */
export type SpecialPageRole =
  | 'dedication'
  | 'epigraph'
  | 'prologue'
  | 'epilogue'
  | 'authorNote'
  | 'acknowledgements'
  | 'glossary';

/**
 * Élément de la structure du roman (« chemin de fer »).
 *
 * Le tableau `StructureItem[]` est **plat et ordonné** ; la hiérarchie est
 * déduite de l'ordre : les éléments qui suivent un `act` lui appartiennent
 * (visuellement indentés) jusqu'au prochain `act`.
 */
export interface StructureItem {
  /** Identifiant unique. */
  id: string;
  /** Nature de l'élément. */
  type: StructureItemType;
  /** Nom affiché (nom de l'acte, ou nom renommé du chapitre). */
  displayName?: string;
  /** Nom du fichier source lié (chapitres, images et pages spéciales). */
  sourceFileName?: string;
  /** Rôle éditorial (uniquement renseigné pour les pages spéciales). */
  role?: SpecialPageRole;
  /** Nombre de mots du fichier lié (détection de dérive de volume — Cover Studio §8/§10). */
  wordCount?: number;
}

/** Type de papier KDP de la couverture (détermine l'épaisseur de tranche). */
export type CoverPaperType = 'white' | 'cream' | 'color';

/** Pelliculage de couverture (mat velouté / brillant éclatant). */
export type CoverFinish = 'mat' | 'glossy';

/**
 * État persistant du **module Couverture** (Cover Studio).
 *
 * Sérialisé dans le fichier projet `.danoe` (champ optionnel `cover`). Seuls les
 * paramètres d'auteur sont conservés ; la géométrie et les rapports d'inspection
 * sont recalculés à la volée.
 */
export interface CoverStudioState {
  /** Chemin du plat 1 (couverture avant), ou `null`. */
  frontPath: string | null;
  /** Chemin du plat 4 (couverture arrière / dos), ou `null`. */
  backPath: string | null;
  /** Pagination saisie (nombre de pages). */
  pageCount: number;
  /** Type de papier KDP. */
  paperType: CoverPaperType;
  /** Texte de la tranche (« Titre — Auteur »). */
  spineText: string;
  /** Couleur de tranche côté plat 1 (`#rrggbb`), ou `null`. */
  spineColorFront: string | null;
  /** Couleur de tranche côté plat 4 (`#rrggbb`), ou `null`. */
  spineColorBack: string | null;
  /** Dégradé de tranche activé. */
  gradient: boolean;
  /**
   * Snapshot de pagination au moment de la validation de la tranche — sert à la
   * **détection de dérive** (§10).
   */
  pageCountSnapshot: number;
  /** Signature de structure au moment de la validation de la tranche. */
  structureSignature: string;
  /**
   * Plat IV — prière d'insérer (résumé accroche de la 4e de couverture).
   * Absent des fichiers de projet antérieurs à la v1.1.
   */
  blurb?: string;
  /** Pelliculage retenu (`mat` par défaut) — absent des anciens fichiers. */
  finish?: CoverFinish;
  /**
   * Plat IV — code-barres ISBN ou logo d'éditeur optionnel (chemin image),
   * plaqué dans la réserve code-barres. Absent des anciens fichiers.
   */
  backLogoPath?: string | null;
}

/** Nœud hiérarchique d'un élément de structure (forme sérialisée). */
export interface StructureNode {
  id: string;
  type: StructureItemType;
  displayName?: string;
  sourceFileName?: string;
  /** Rôle éditorial (pages spéciales). */
  role?: SpecialPageRole;
  /** Enfants (chapitres, images et pages spéciales placés sous un Acte). */
  children?: StructureNode[];
}

/** Métadonnées du roman telles que sérialisées dans le fichier de projet. */
export interface ProjectMetadata {
  sagaTitle: string;
  bookTitle: string;
  subtitle: string;
  /** Numéro de tome (absent des anciens fichiers). */
  volumeNumber?: string;
  authorName: string;
  /** Traducteur ou illustrateur (absent des anciens fichiers). */
  contributor?: string;
  year: string;
  isbn: string;
  publisher: string;
  /** Lieu d'impression (absent des anciens fichiers). */
  printLocation?: string;
  copyrightText: string;
  website: string;
  otherBooks: string;
}

/** Dossiers de travail du projet. */
export interface ProjectDirectories {
  /** Dossier unique « Mes sources » (workspace — tous les fichiers). */
  sources: string | null;
  logs: string | null;
  /** (obsolète) Ancien dossier des chapitres — lu uniquement pour migration. */
  chapters?: string | null;
  /** (obsolète) Ancien dossier des images — lu uniquement pour migration. */
  images?: string | null;
}

/** Options annexes du projet. */
export interface ProjectOptions {
  imageColorMode: ImageColorMode;
  logLevel: LogDiagnosticLevel;
}

/**
 * Racine du **fichier de projet** (JSON, extension `.danoe`).
 * Sérialise l'intégralité du store de l'application (métadonnées, réglages KDP,
 * dossiers, options et structure/organisation).
 */
export interface ProjectFile {
  lastCompiledPageCount?: number | null;
  compiledPaginationSignature?: string | null;
  /** Version du format de fichier. */
  projectVersion: string;
  metadata: ProjectMetadata;
  layoutConfig: ManuscriptLayoutConfig;
  directories: ProjectDirectories;
  options: ProjectOptions;
  organization: StructureNode[];
  /**
   * Cache des fichiers détectés (extension) : permet de repeupler les menus
   * sources au rechargement lorsqu'on est hors Tauri (où l'énumération d'un
   * dossier n'est pas possible après coup).
   */
  fileCache?: {
    chapters: string[];
    images: string[];
  };
  /** État persistant du module Couverture (Cover Studio). */
  cover?: CoverStudioState;
}

export interface ReaderRun {
  text: string;
  italic?: boolean;
  bold?: boolean;
}

export interface ReaderBlock {
  kind: "heading" | "paragraph" | "dialogue" | "quote" | "rule";
  level: number;
  runs: ReaderRun[];
}

export interface ReaderChapter {
  title: string;
  blocks: ReaderBlock[];
}

export interface ReaderContent {
  format: "epub" | "docx";
  chapters: ReaderChapter[];
}

export interface ReaderBookmark {
  id: string;
  bookId: string;
  format: "epub" | "pdf" | "docx";
  /** Chapitre (EPUB, DOCX) ou page (PDF) à partir de 0. */
  chapter: number;
  chapterTitle: string;
  /** Avancement dans le chapitre, de 0 à 1. */
  position: number;
  excerpt: string;
  createdAt: number;
}
