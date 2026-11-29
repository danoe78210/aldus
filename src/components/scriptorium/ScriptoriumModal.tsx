/**
 * Scriptorium — Mode Plein Écrit (Banc III).
 *
 * Conteneur plein écran portalisé dans `document.body` (`createPortal`),
 * transition 250 ms, même état `writingText` que l'Écritoire (chaque frappe
 * préserve `dirty`, l'auto-sauvegarde et la compilation AST). Le texte reste
 * **affiché directement dans la `<textarea>`** avec un caret doré natif.
 * Le mode Machine à Écrire est entier : mesure `(cursorX, cursorY)` au pixel près
 * via un miroir DOM (`#caret-marker`), interligne 2.5, double tringle de laiton
 * (fleurons ❖) + chariot-astrolabe 76×44 d'orfèvrerie déployé sous la ligne,
 * cône de lanterne à flamme vivante (pénombre 0.34 / faisceau chaud), cadran de
 * marge rotatif or/braise/carmin avec clochette laiton (`playBell`) et bascule
 * « Aperçu Composé » (rendu typographique interprété de la Feuille Composée,
 * double-clic pour rééditer le Markdown brut).
 * Le gabarit est réglable (Grand Feuillet 1060 px / Colonne 760 px) et le Focus
 * Paragraphe estompe les lignes voisines via un calque miroir synchrone.
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ChangeEvent as ReactChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type SyntheticEvent as ReactSyntheticEvent,
} from "react";
import { createPortal } from "react-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { BookOpen } from "lucide-react";
import { ScriptoriumToolbar, type ScriptoriumAmbiance } from "./ScriptoriumToolbar";
import { useMechanicalSound } from "./useMechanicalSound";
import { useTypewriterScroll } from "./useTypewriterScroll";

export interface ScriptoriumModalProps {
  /** Texte du manuscrit (même état que l'éditeur principal de l'Écritoire). */
  value: string;
  /** Propager la frappe à l'Écritoire (préserve `dirty`, auto-sauvegarde, AST). */
  onChange: (text: string) => void;
  /** Nom du chapitre en cours (bandeau supérieur). */
  chapterName: string;
  /** Appelé après l'animation de sortie. */
  onClose: () => void;
}

/** Durée de la transition d'entrée / sortie (spec : 250 ms ease-in-out). */
const EXIT_DURATION_MS = 250;

/** Palette d'une ambiance — appliquée à la virgule près, selon la charte Aldus. */
interface Palette {
  backdropClass: string;
  sheetClass: string;
  headerClass: string;
  textColor: string;
  cursorColor: string;
  heading1: string;
  heading2: string;
  heading3: string;
  mutedColor: string;
  sheetShadow: string;
}

const PALETTES: Record<ScriptoriumAmbiance, Palette> = {
  nuit: {
    backdropClass: "bg-[#0d0c0b]",
    sheetClass: "bg-[#181614]",
    headerClass: "border-b border-[#2f2a20] bg-linear-to-b from-[#0b0a09]/80 to-transparent",
    textColor: "#e2dbce",
    cursorColor: "#d4af37",
    heading1: "#f3e5ab",
    heading2: "#f3e5ab",
    heading3: "#d4af37",
    mutedColor: "#8b8274",
    sheetShadow: "0 0 40px rgba(0,0,0,0.8)",
  },
  velin: {
    backdropClass: "bg-[#f0ece1]",
    sheetClass: "bg-[#faf8f4]",
    headerClass: "border-b border-[#e0d8c6] bg-linear-to-b from-[#e9e2d2]/70 to-transparent",
    textColor: "#1c1917",
    cursorColor: "#8f6e2b",
    heading1: "#70531c",
    heading2: "#70531c",
    heading3: "#8f6e2b",
    mutedColor: "#7c7364",
    sheetShadow: "0 10px 30px rgba(0,0,0,0.08)",
  },
};

/** Typographie commune à la zone de texte (alignement texte/caret). */
const WRITING_FONT: CSSProperties = {
  fontFamily: '"Cormorant Garamond", Georgia, "Times New Roman", serif',
  fontSize: "20px",
  lineHeight: 1.9,
  letterSpacing: "0.01em",
};

/** Jauge de fin de ligne du chariot (or ≥15 restants, braise <15, carmin ≤8). */
type CarriageGauge = "gold" | "ember" | "carmine";

const CARRIAGE_GAUGE_COLORS: Record<CarriageGauge, string> = {
  gold: "#d4af37",
  ember: "#ff6600",
  carmine: "#c83232",
};

const PREVIEW_SERIF = '"Cormorant Garamond", "Cinzel", Georgia, serif';

/**
 * Aperçu Composé — rendu typographique interprété de la Feuille Composée :
 * titres d'apparat (or/bronze), italiques/gras Markdown, filet ornemental,
 * exergues à filet latéral et paragraphes justifiés avec retrait de première
 * ligne. Double-clic pour rééditer le Markdown brut.
 */
const RenderedChapterPreview = ({
  value,
  palette,
  onExitPreview,
}: {
  value: string;
  palette: Palette;
  onExitPreview: () => void;
}) => (
  <article
    aria-label="Aperçu composé du chapitre"
    className="hide-scrollbar absolute inset-0 z-20 h-full w-full overflow-y-auto bg-transparent"
    style={{
      fontFamily: '"Cormorant Garamond", Georgia, "Times New Roman", serif',
      fontSize: "20px",
      lineHeight: 1.9,
      letterSpacing: "0.01em",
      padding: "2.5rem 3.5rem",
      color: palette.textColor,
      textAlign: "justify",
    }}
    onDoubleClick={onExitPreview}
  >
    {value.trim() === "" ? (
      <p style={{ color: palette.mutedColor, fontStyle: "italic", textAlign: "left" }}>
        Le chapitre est encore vierge.
      </p>
    ) : (
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1
              className="mb-7 text-center"
              style={{
                fontFamily: PREVIEW_SERIF,
                color: palette.heading1,
                fontSize: "1.7rem",
                fontWeight: 600,
                letterSpacing: "0.05em",
                lineHeight: 1.35,
              }}
            >
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2
              className="mb-4 mt-8 text-center"
              style={{
                fontFamily: PREVIEW_SERIF,
                color: palette.heading1,
                fontSize: "1.3rem",
                fontWeight: 600,
                letterSpacing: "0.04em",
              }}
            >
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3
              className="mb-3 mt-6"
              style={{
                fontFamily: PREVIEW_SERIF,
                color: palette.heading3,
                fontSize: "1.05rem",
                fontWeight: 600,
                letterSpacing: "0.03em",
              }}
            >
              {children}
            </h3>
          ),
          p: ({ children }) => (
            <p
              style={{
                textIndent: "1.5rem",
                margin: "0 0 0.9rem",
                textAlign: "justify",
              }}
            >
              {children}
            </p>
          ),
          blockquote: ({ children }) => (
            <blockquote
              style={{
                margin: "1.2rem 0 1.2rem 1.5rem",
                paddingLeft: "1rem",
                borderLeft: "2px solid rgba(212, 175, 55, 0.7)",
                color: palette.mutedColor,
                fontStyle: "italic",
              }}
            >
              {children}
            </blockquote>
          ),
          hr: () => (
            <div
              aria-label="Filet ornemental de séparation de scène"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.75rem",
                margin: "2rem 0",
                color: "rgba(212, 175, 55, 0.8)",
              }}
            >
              <span
                style={{
                  flex: 1,
                  height: "1px",
                  background:
                    "linear-gradient(90deg, transparent, rgba(212, 175, 55, 0.6))",
                }}
              />
              <span style={{ fontSize: "0.85rem" }}>✦</span>
              <span
                style={{
                  flex: 1,
                  height: "1px",
                  background:
                    "linear-gradient(90deg, rgba(212, 175, 55, 0.6), transparent)",
                }}
              />
            </div>
          ),
          strong: ({ children }) => (
            <strong style={{ fontWeight: 600 }}>{children}</strong>
          ),
          em: ({ children }) => <em>{children}</em>,
        }}
      >
        {value}
      </ReactMarkdown>
    )}
  </article>
);

export const ScriptoriumModal = ({
  value,
  onChange,
  chapterName,
  onClose,
}: ScriptoriumModalProps) => {
  const [ambiance, setAmbiance] = useState<ScriptoriumAmbiance>("nuit");
  const [typewriterEnabled, setTypewriterEnabled] = useState(false);
  const [focusEnabled, setFocusEnabled] = useState(false);
  /** Gabarit de feuille : par défaut Grand Feuillet (1060 px). */
  const [wideSheet, setWideSheet] = useState(true);
  const [closing, setClosing] = useState(false);
  /** Position du caret — pilote le paragraphe actif du Focus Paragraphe. */
  const [caret, setCaret] = useState(value.length);
  /** Lampe de chariot (faisceau conique) — active par défaut avec le rouleau. */
  const [lampEnabled, setLampEnabled] = useState(true);
  /** Aperçu Composé : rendu typographique interprété (vs édition Markdown brute). */
  const [isRenderedView, setRenderedView] = useState(false);
  /** Coordonnées pixel réelles du caret dans la feuille (mesure miroir DOM). */
  const [cursorX, setCursorX] = useState(0);
  const [cursorY, setCursorY] = useState(0);
  const [cursorLineHeightPx, setCursorLineHeightPx] = useState(43);
  /** Transition du chariot : 55 ms en frappe, 280 ms pour un retour chariot. */
  const [carriageTransition, setCarriageTransition] = useState("left 55ms ease-out");
  /** Jauge de fin de ligne du chariot (or / braise / carmin). */
  const [carriageGauge, setCarriageGauge] = useState<CarriageGauge>("gold");
  /** Caractères restants avant la marge (pilote le cadran rotatif du chariot). */
  const [remainingChars, setRemainingChars] = useState(40);
  /** Marteau-poinçon en bascule : 60 ms après chaque frappe. */
  const [isStriking, setIsStriking] = useState(false);

  const sound = useMechanicalSound();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const focusMirrorRef = useRef<HTMLDivElement>(null);
  /** Miroirs de pénombre/lumière de la lampe (contenus translatés du scroll). */
  const typewriterDimRef = useRef<HTMLDivElement>(null);
  const typewriterBrightRef = useRef<HTMLDivElement>(null);
  const measurerRef = useRef<HTMLDivElement | null>(null);
  const carriageRef = useRef<{ lineNo: number; x: number } | null>(null);
  const carriageGaugeRef = useRef<CarriageGauge>("gold");
  const strikeTimerRef = useRef<number | null>(null);
  const palette = PALETTES[ambiance];

  /**
   * Padding de la feuille, partagé au millimètre près entre la `<textarea>` et le
   * calque miroir du Focus Paragraphe. En Machine à Écrire, les marges 48vh
   * permettent à la première et à la dernière ligne d'atteindre le centre
   * vertical de l'écran (50vh). Marges horizontales généreuses px-14 (3.5rem).
   */
  const sheetPaddingStyle: CSSProperties = typewriterEnabled
    ? {
        paddingTop: "48vh",
        paddingBottom: "48vh",
        paddingLeft: "3.5rem",
        paddingRight: "3.5rem",
      }
    : {
        paddingTop: "3rem",
        paddingBottom: "3rem",
        paddingLeft: "3.5rem",
        paddingRight: "3.5rem",
      };

  /** Fondu doux de rouleau (Machine à Écrire) — textarea et miroir confondus. */
  const rollerMaskStyle: CSSProperties | undefined = typewriterEnabled
    ? {
        maskImage:
          "linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)",
        WebkitMaskImage:
          "linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)",
      }
    : undefined;

  /** Typographie partagée textarea + miroirs — interligne dégagé 2.5 en MT. */
  const editorFont: CSSProperties = {
    ...WRITING_FONT,
    lineHeight: typewriterEnabled ? 2.5 : 1.9,
  };

  /** Fermeture animée : bascule `closing`, puis appelle `onClose` après 250 ms. */
  const requestClose = useCallback(() => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(() => onClose(), EXIT_DURATION_MS);
  }, [closing, onClose]);

  // Raccourcis clavier du Scriptorium (preventDefault systématique).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        requestClose();
      } else if (
        (event.ctrlKey || event.metaKey) &&
        event.shiftKey &&
        (event.key === "F" || event.key === "f")
      ) {
        event.preventDefault();
        requestClose();
      } else if (event.ctrlKey && event.altKey && (event.key === "T" || event.key === "t")) {
        event.preventDefault();
        setTypewriterEnabled((current) => !current);
      } else if (event.ctrlKey && (event.key === "M" || event.key === "m")) {
        event.preventDefault();
        sound.toggleMuted();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [requestClose, sound]);

  // Verrouille le défilement du livre sous-jacent pendant le plein écrit.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  // Focus immédiat, caret en fin de texte, pied de page visible.
  useEffect(() => {
    const area = textareaRef.current;
    if (!area) return;
    const end = area.value.length;
    area.focus();
    area.setSelectionRange(end, end);
    setCaret(end);
    area.scrollTop = area.scrollHeight;
  }, []);

  // Machine à Écrire : verrouillage de la ligne active au centre du rouleau.
  useTypewriterScroll({ value, scrollRef: textareaRef, enabled: typewriterEnabled });

  /** Aligne le calque Focus Paragraphe sur la fenêtre défilante de la textarea. */
  const syncFocusMirror = useCallback(() => {
    const area = textareaRef.current;
    const mirror = focusMirrorRef.current;
    if (!area || !mirror) return;
    mirror.style.transform = `translateY(${-area.scrollTop}px)`;
  }, []);

  // Resynchronisation du miroir immédiatement après chaque commit (montage,
  // bascule du gabarit ou du rouleau, édition).
  useLayoutEffect(() => {
    syncFocusMirror();
  }, [syncFocusMirror, focusEnabled, wideSheet, typewriterEnabled, value]);

  /**
   * Mesure la position réelle `(x, y)` du caret au pixel près via un miroir DOM
   * invisibilisé (`visibility: hidden`, `position: absolute`, `pointer-events:
   * none`) partageant strictement les styles de la textarea (largeur
   * `clientWidth`, paddings, police, corps, interligne, letter-spacing,
   * pre-wrap, word-break). Un `<span id="caret-marker">&#8203;</span>` inséré à
   * `selectionStart` fournit ses `offsetLeft`/`offsetTop`, calés sur le
   * `scrollTop` courant.
   */
  const measureCaret = useCallback((): {
    x: number;
    y: number;
    lineHeightPx: number;
    avgCharPx: number;
  } => {
    const area = textareaRef.current;
    if (!area || typeof document === "undefined" || typeof window === "undefined") {
      return { x: 0, y: 0, lineHeightPx: 43, avgCharPx: 10 };
    }
    const styles = window.getComputedStyle(area);
    const padLeft = parseFloat(styles.paddingLeft) || 0;
    const padRight = parseFloat(styles.paddingRight) || 0;
    const lineHeightPx = parseFloat(styles.lineHeight) || 43;

    let measurer = measurerRef.current;
    if (!measurer) {
      measurer = document.createElement("div");
      measurer.style.position = "absolute";
      measurer.style.top = "0";
      measurer.style.left = "-99999px";
      measurer.style.visibility = "hidden";
      measurer.style.pointerEvents = "none";
      measurer.style.boxSizing = "content-box";
      measurer.style.whiteSpace = "pre-wrap";
      measurer.style.overflowWrap = "break-word";
      measurer.style.wordBreak = "break-word";
      document.body.appendChild(measurer);
      measurerRef.current = measurer;
    }
    measurer.style.fontFamily = styles.fontFamily;
    measurer.style.fontSize = styles.fontSize;
    measurer.style.fontWeight = styles.fontWeight;
    measurer.style.lineHeight = styles.lineHeight;
    measurer.style.letterSpacing = styles.letterSpacing;
    measurer.style.paddingTop = styles.paddingTop;
    measurer.style.paddingRight = styles.paddingRight;
    measurer.style.paddingBottom = styles.paddingBottom;
    measurer.style.paddingLeft = styles.paddingLeft;
    measurer.style.width = `${Math.max(0, area.clientWidth - padLeft - padRight)}px`;

    const caretPos = area.selectionStart;
    measurer.textContent = "";
    measurer.appendChild(document.createTextNode(area.value.slice(0, caretPos)));
    const marker = document.createElement("span");
    marker.id = "caret-marker";
    marker.textContent = "\u200B"; // &#8203; — jalon de mesure à la colonne du caret.
    measurer.appendChild(marker);
    const x = Math.max(0, Math.round(marker.offsetLeft));
    const y = Math.max(0, Math.round(marker.offsetTop - area.scrollTop));

    // Largeur moyenne d'un glyphe à la même graisse/corps (calcul des témoins).
    measurer.textContent = "";
    const sample = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ";
    const sampleSpan = document.createElement("span");
    sampleSpan.textContent = sample;
    measurer.appendChild(sampleSpan);
    const avgCharPx = Math.max(
      4,
      sampleSpan.getBoundingClientRect().width / sample.length,
    );

    return { x, y, lineHeightPx, avgCharPx };
  }, []);

  /** Aligne les miroirs de pénombre/lumière sur la fenêtre défilante. */
  const syncTypewriterMirrors = useCallback(() => {
    const area = textareaRef.current;
    const dim = typewriterDimRef.current;
    const bright = typewriterBrightRef.current;
    const shift = area ? -area.scrollTop : 0;
    if (dim) dim.style.transform = `translateY(${shift}px)`;
    if (bright) bright.style.transform = `translateY(${shift}px)`;
  }, []);

  /**
   * Recalcule `(cursorX, cursorY)`, la transition du chariot (55 ms / retour
   * 280 ms), la hauteur d'interligne et le témoin de marge (vert/ambre/rouge)
   * avec clochette laiton lorsque 8 caractères avant la marge sont atteints.
   */
  const refreshCursor = useCallback(() => {
    const area = textareaRef.current;
    if (!area) return;
    const { x, y, lineHeightPx, avgCharPx } = measureCaret();
    const lineNo = area.value.slice(0, area.selectionStart).split("\n").length - 1;
    const previous = carriageRef.current;
    const isReturn = previous !== null && lineNo > previous.lineNo && x < previous.x - 1;
    setCarriageTransition(
      isReturn
        ? "left 280ms cubic-bezier(0.22, 1, 0.36, 1)"
        : "left 55ms ease-out",
    );
    carriageRef.current = { lineNo, x };
    setCursorX(x);
    setCursorY(y);
    setCursorLineHeightPx(lineHeightPx);

    const styles = window.getComputedStyle(area);
    const padLeft = parseFloat(styles.paddingLeft) || 0;
    const padRight = parseFloat(styles.paddingRight) || 0;
    const contentWidth = Math.max(0, area.clientWidth - padLeft - padRight);
    const remainingChars = Math.max(
      0,
      Math.floor((contentWidth - Math.max(0, x - padLeft)) / avgCharPx),
    );
    const nextGauge: CarriageGauge =
      remainingChars <= 8 ? "carmine" : remainingChars < 15 ? "ember" : "gold";
    if (nextGauge === "carmine" && carriageGaugeRef.current !== "carmine") {
      sound.playBell();
    }
    setRemainingChars(remainingChars);
    carriageGaugeRef.current = nextGauge;
    setCarriageGauge(nextGauge);
  }, [measureCaret, sound]);

  // Recalcule le chariot / le faisceau à chaque frappe, clic, flèche, sélection
  // (via `caret`), commit de `value` et changement de gabarit.
  useEffect(() => {
    if (!typewriterEnabled) return;
    const raf = window.requestAnimationFrame(refreshCursor);
    return () => window.cancelAnimationFrame(raf);
  }, [typewriterEnabled, caret, value, wideSheet, refreshCursor]);

  // Défilement & redimensionnement : re-mesure du `cursorY` et du rail.
  useEffect(() => {
    if (!typewriterEnabled) return;
    const onResize = () => window.requestAnimationFrame(refreshCursor);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [typewriterEnabled, refreshCursor]);

  /** Sync des miroirs + recalc du rail pendant le défilement natif. */
  const handleScroll = useCallback(() => {
    syncFocusMirror();
    syncTypewriterMirrors();
    window.requestAnimationFrame(refreshCursor);
  }, [refreshCursor, syncFocusMirror, syncTypewriterMirrors]);

  // Resynchronise les miroirs de pénombre/lumière après chaque commit de layout.
  useLayoutEffect(() => {
    syncTypewriterMirrors();
  }, [syncTypewriterMirrors, typewriterEnabled, lampEnabled, wideSheet, value]);

  // Retrait du mesureur hors écran et du minuteur de frappe au démontage.
  useEffect(() => {
    return () => {
      measurerRef.current?.remove();
      if (strikeTimerRef.current !== null) window.clearTimeout(strikeTimerRef.current);
    };
  }, []);

  /** Marteau-poinçon : 60 ms de bascule après chaque frappe (levier mécanique). */
  const triggerStrike = useCallback(() => {
    setIsStriking(true);
    if (strikeTimerRef.current !== null) window.clearTimeout(strikeTimerRef.current);
    strikeTimerRef.current = window.setTimeout(() => setIsStriking(false), 60);
  }, []);

  const handleChange = (event: ReactChangeEvent<HTMLTextAreaElement>) => {
    onChange(event.target.value);
    setCaret(event.target.selectionStart);
    triggerStrike();
  };

  const syncCaret = (event: ReactSyntheticEvent<HTMLTextAreaElement>) => {
    setCaret(event.currentTarget.selectionStart);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    const area = event.currentTarget;
    if (event.key === "Tab") {
      event.preventDefault();
      const start = area.selectionStart;
      const end = area.selectionEnd;
      onChange(`${value.slice(0, start)}  ${value.slice(end)}`);
      setCaret(start + 2);
      window.requestAnimationFrame(() => {
        area.focus();
        area.setSelectionRange(start + 2, start + 2);
      });
      sound.playKeystroke("Tab");
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    sound.playKeystroke(event.key);
  };

  const handleBackdropMouseDown = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) requestClose();
  };

  const wordCount = useMemo(() => {
    const trimmed = value.trim();
    return trimmed === "" ? 0 : trimmed.split(/\s+/).length;
  }, [value]);

  /** Index (par ligne `\n`) du paragraphe contenant le caret — Focus Paragraphe. */
  const activeParagraphIndex = useMemo(() => {
    const lines = value.split("\n");
    let offset = 0;
    for (let index = 0; index < lines.length; index += 1) {
      offset += lines[index].length;
      if (caret <= offset) return index;
      offset += 1;
    }
    return Math.max(0, lines.length - 1);
  }, [value, caret]);

  /** Gabarit de la feuille : Grand Feuillet 1060 px (90vw) ou Colonne 760 px. */
  const sheetWidthClass = wideSheet ? "w-[90vw] max-w-[1060px]" : "w-full max-w-[760px]";

  /**
   * Tringle de guidage au milieu de l'interligne vide sous la ligne active
   * (`cursorY + lineHeightPx * 0.72`) : le corps du chariot se déploie vers le
   * bas sous la tringle — seule l'aiguille-poinçon s'élève vers le caractère.
   */
  const railTop = cursorY + cursorLineHeightPx * 0.72;

  /** Angle de l'aiguille du cadran de marge (-90° début de ligne → +90° sonnette). */
  const dialAngle =
    -90 + (Math.max(0, Math.min(40, remainingChars)) * 180) / 40;

  /** Restitue le focus au manuscrit après une action discrète de la barre. */
  const refocusAfterAction = () => {
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  };

  return createPortal(
    <div
      className={`fixed inset-0 z-[9999] backdrop-blur-[2px] transition-colors duration-[250ms] ${palette.backdropClass}`}
      role="dialog"
      aria-modal="true"
      aria-label="Scriptorium — Plein Écrit"
      onMouseDown={handleBackdropMouseDown}
    >
      <div
        className={`flex h-full w-full flex-col ${
          closing ? "animate-scriptorium-exit" : "animate-scriptorium-enter"
        }`}
      >
        <header className={`flex shrink-0 items-center gap-3 px-6 py-3 ${palette.headerClass}`}>
          <BookOpen size={16} style={{ color: palette.cursorColor }} />
          <span
            className="truncate font-serif text-sm uppercase tracking-[0.14em]"
            style={{ color: palette.textColor }}
          >
            {chapterName || "Manuscrit sans nom"}
          </span>
          <span className="ml-auto font-mono text-[11px]" style={{ color: palette.mutedColor }}>
            {wordCount} mot{wordCount > 1 ? "s" : ""}
          </span>
          <span
            className="hidden font-mono text-[11px] sm:inline"
            style={{ color: palette.mutedColor }}
          >
            Échap pour quitter
          </span>
        </header>

        <main className="relative min-h-0 flex-1 px-4 pb-4 pt-1">
          <div
            className={`relative z-0 mx-auto h-full ${sheetWidthClass} overflow-hidden rounded-sm ${palette.sheetClass}`}
            style={{ boxShadow: palette.sheetShadow }}
          >
            {isRenderedView ? (
              <RenderedChapterPreview
                value={value}
                palette={palette}
                onExitPreview={() => {
                  setRenderedView(false);
                  refocusAfterAction();
                }}
              />
            ) : (
              <>
            <textarea
              ref={textareaRef}
              value={value}
              onChange={handleChange}
              onSelect={syncCaret}
              onClick={syncCaret}
              onKeyUp={syncCaret}
              onKeyDown={handleKeyDown}
              onScroll={handleScroll}
              spellCheck={false}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              placeholder="Commencez votre chapitre…"
              aria-label="Manuscrit en plein écrit"
              className="scriptorium-textarea hide-scrollbar absolute inset-0 z-20 h-full w-full resize-none overflow-y-auto overflow-x-hidden border-0 bg-transparent opacity-100 outline-none"
              style={{
                ...editorFont,
                ...sheetPaddingStyle,
                ...(rollerMaskStyle ?? {}),
                whiteSpace: "pre-wrap",
                overflowWrap: "break-word",
                wordBreak: "break-word",
                // En Focus Paragraphe, ou en Machine à Écrire avec lampe allumée,
                // le texte est porté par les calques miroirs (le caret natif doré
                // reste visible) ; sinon affichage direct pleine couleur.
                color:
                  focusEnabled || (typewriterEnabled && lampEnabled)
                    ? "transparent"
                    : palette.textColor,
                caretColor: palette.cursorColor,
              }}
            />

            {focusEnabled && (
              <div
                ref={focusMirrorRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 m-0 overflow-hidden"
                style={{
                  ...editorFont,
                  ...sheetPaddingStyle,
                  ...(rollerMaskStyle ?? {}),
                  whiteSpace: "pre-wrap",
                  overflowWrap: "break-word",
                  wordBreak: "break-word",
                  color: palette.textColor,
                }}
              >
                {value.split("\n").map((paragraph, index) => (
                  <div
                    key={index}
                    style={{
                      color: palette.textColor,
                      opacity: index === activeParagraphIndex ? 1 : 0.28,
                      transition: "opacity 200ms ease",
                    }}
                  >
                    {paragraph}
                  </div>
                ))}
              </div>
            )}

            {typewriterEnabled && (
              <>
                {/* Miroir de pénombre : texte hors faisceau (34 % / 38 % d'opacité) */}
                {lampEnabled && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-[15] overflow-hidden"
                    style={{
                      maskImage:
                        "linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)",
                      WebkitMaskImage:
                        "linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)",
                    }}
                  >
                    <div
                      ref={typewriterDimRef}
                      style={{
                        ...editorFont,
                        ...sheetPaddingStyle,
                        whiteSpace: "pre-wrap",
                        overflowWrap: "break-word",
                        wordBreak: "break-word",
                        color:
                          ambiance === "nuit"
                            ? "rgba(226, 219, 206, 0.34)"
                            : "rgba(28, 25, 23, 0.38)",
                      }}
                    >
                      {value}
                    </div>
                  </div>
                )}

                {/* Miroir lumineux : la zone du faisceau repasse en pleine netteté */}
                {lampEnabled && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-[16] overflow-hidden"
                    style={{
                      maskImage: `radial-gradient(ellipse 38% 40% at ${Math.round(
                        cursorX,
                      )}px ${Math.round(cursorY)}px, black 35%, transparent 78%)`,
                      WebkitMaskImage: `radial-gradient(ellipse 38% 40% at ${Math.round(
                        cursorX,
                      )}px ${Math.round(cursorY)}px, black 35%, transparent 78%)`,
                    }}
                  >
                    <div
                      ref={typewriterBrightRef}
                      style={{
                        ...editorFont,
                        ...sheetPaddingStyle,
                        whiteSpace: "pre-wrap",
                        overflowWrap: "break-word",
                        wordBreak: "break-word",
                        color: palette.textColor,
                      }}
                    >
                      {value}
                    </div>
                  </div>
                )}

                {/* Lueur de lanterne à huile : cône chaud façon flamme vivante (4 s). */}
                {lampEnabled && (
                  <div
                    className="pointer-events-none absolute"
                    style={{
                      zIndex: 30,
                      top: railTop - 374,
                      left: cursorX,
                      width: "640px",
                      height: "360px",
                      transform: "translateX(-50%)",
                      transition: carriageTransition,
                      animation: "aldus-lamp-flicker 4s ease-in-out infinite",
                      background:
                        "conic-gradient(from 145deg at 50% 100%, transparent 0deg, rgba(255, 102, 0, 0.04) 14deg, rgba(212, 175, 55, 0.14) 30deg, rgba(243, 229, 171, 0.36) 46deg, rgba(212, 175, 55, 0.14) 62deg, rgba(255, 102, 0, 0.04) 78deg, transparent 92deg)",
                      maskImage:
                        "radial-gradient(ellipse 68% 92% at 50% 100%, black 30%, transparent 80%)",
                      WebkitMaskImage:
                        "radial-gradient(ellipse 68% 92% at 50% 100%, black 30%, transparent 80%)",
                      mixBlendMode: ambiance === "nuit" ? "screen" : "overlay",
                    }}
                    aria-hidden="true"
                  />
                )}

                {/* Double tringle de guidage en laiton poli (deux fils parallèles, gap 3px). */}
                <div
                  className="pointer-events-none absolute"
                  style={{
                    zIndex: 14,
                    top: railTop,
                    left: "3.5rem",
                    right: "3.5rem",
                    height: "1px",
                    background: "#8f6e2b",
                  }}
                  aria-hidden="true"
                />
                <div
                  className="pointer-events-none absolute"
                  style={{
                    zIndex: 14,
                    top: railTop + 3,
                    left: "3.5rem",
                    right: "3.5rem",
                    height: "1px",
                    background: "rgba(212, 175, 55, 0.6)",
                  }}
                  aria-hidden="true"
                />
                {/* Fleurons d'arrêt en fer de reliure (trèfle gravé) aux taquets. */}
                <span
                  className="pointer-events-none absolute"
                  style={{
                    zIndex: 14,
                    top: railTop - 6,
                    left: "calc(3.5rem - 10px)",
                    fontSize: "14px",
                    lineHeight: 1,
                    color: "#8f6e2b",
                    textShadow: "0 0 3px rgba(212, 175, 55, 0.5)",
                  }}
                  aria-hidden="true"
                >
                  ❖
                </span>
                <span
                  className="pointer-events-none absolute"
                  style={{
                    zIndex: 14,
                    top: railTop - 6,
                    right: "calc(3.5rem - 10px)",
                    fontSize: "14px",
                    lineHeight: 1,
                    color: "#8f6e2b",
                    textShadow: "0 0 3px rgba(212, 175, 55, 0.5)",
                  }}
                  aria-hidden="true"
                >
                  ❖
                </span>
                {/* Chariot-Astrolabe : assemblage 76×44 d'orfèvrerie et d'horlogerie. */}
                <div
                  className="pointer-events-none absolute"
                  style={{
                    zIndex: 14,
                    top: railTop,
                    left: cursorX,
                    transform: "translateX(-50%)",
                    transition: carriageTransition,
                  }}
                  aria-hidden="true"
                >
                  <svg width="76" height="44" viewBox="0 0 76 44" style={{ overflow: "visible" }}>
                    <defs>
                      <radialGradient id="aldus-brass-wheel" cx="50%" cy="40%" r="65%">
                        <stop offset="0%" stopColor="#f3e5ab" />
                        <stop offset="55%" stopColor="#d4af37" />
                        <stop offset="100%" stopColor="#8f6e2b" />
                      </radialGradient>
                      <linearGradient id="aldus-gold-rod" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#f3e5ab" />
                        <stop offset="100%" stopColor="#8f6e2b" />
                      </linearGradient>
                    </defs>
                    {/* Volutes latérales en S (orfèvrerie de reliure vénitienne). */}
                    <path d="M7 25 c-3 0 -4 3 -1.5 5 c2.5 2 5 1 5 -2.5 c0 -3 -2.5 -3.5 -3.5 -3" stroke="#8f6e2b" strokeWidth="1" fill="none" strokeLinecap="round" />
                    <path d="M69 25 c3 0 4 3 1.5 5 c-2.5 2 -5 1 -5 -2.5 c0 -3 2.5 -3.5 3.5 -3" stroke="#8f6e2b" strokeWidth="1" fill="none" strokeLinecap="round" />
                    {/* Pignon gauche : roue crantée qui tourne avec le coulissement. */}
                    <g style={{ transformBox: "view-box", transformOrigin: "12px 30px", transform: `rotate(${cursorX * 3}deg)`, transition: "transform 120ms linear" }}>
                      <circle cx="12" cy="30" r="7" fill="none" stroke="url(#aldus-brass-wheel)" strokeWidth="2.4" strokeDasharray="3 1.8" />
                      <circle cx="12" cy="30" r="3.1" fill="#1f1b16" stroke="#d4af37" strokeWidth="0.8" />
                      <line x1="12" y1="25.2" x2="12" y2="34.8" stroke="#d4af37" strokeWidth="0.7" />
                      <line x1="7.2" y1="30" x2="16.8" y2="30" stroke="#d4af37" strokeWidth="0.7" />
                    </g>
                    {/* Pignon droit : même horlogerie, même rotation. */}
                    <g style={{ transformBox: "view-box", transformOrigin: "64px 30px", transform: `rotate(${cursorX * 3}deg)`, transition: "transform 120ms linear" }}>
                      <circle cx="64" cy="30" r="7" fill="none" stroke="url(#aldus-brass-wheel)" strokeWidth="2.4" strokeDasharray="3 1.8" />
                      <circle cx="64" cy="30" r="3.1" fill="#1f1b16" stroke="#d4af37" strokeWidth="0.8" />
                      <line x1="64" y1="25.2" x2="64" y2="34.8" stroke="#d4af37" strokeWidth="0.7" />
                      <line x1="59.2" y1="30" x2="68.8" y2="30" stroke="#d4af37" strokeWidth="0.7" />
                    </g>
                    {/* Balancier-poinçon : tige d'orfèvre + ✦ + micro-étincelle fugace. */}
                    <g style={{ transformBox: "view-box", transformOrigin: "38px 14px", transform: isStriking ? "rotate(-12deg) translateY(-2px)" : "rotate(0deg) translateY(0px)", transition: "transform 55ms ease-out" }}>
                      <line x1="38" y1="14" x2="38" y2="0.5" stroke="url(#aldus-gold-rod)" strokeWidth="1.6" strokeLinecap="round" />
                      <path d="M38 -4 39.7 -1 43 0.4 40 1.9 38 5 36 1.9 33 0.4 36.3 -1 Z" fill={CARRIAGE_GAUGE_COLORS[carriageGauge]} stroke="#3a3226" strokeWidth="0.4" />
                      {/* Étincelle dorée au point d'impact (fugace). */}
                      <g opacity={isStriking ? 0.95 : 0} style={{ transition: "opacity 55ms ease-out" }}>
                        <path d="M38 -7.5 38.8 -5.7 40.6 -4.5 38.9 -3.9 38 -2 37.1 -3.9 35.4 -4.5 37.2 -5.7 Z" fill="#f3e5ab" />
                        <circle cx="38" cy="-4.6" r="1.1" fill="#fff3a0" />
                      </g>
                    </g>
                    {/* Écusson-Astrolabe : médaillon ogival à double filet or. */}
                    <path
                      d="M38 13 Q 44 15 48 19 Q 53 23 53 29 Q 53 36 46 39.5 Q 38 42 38 42 Q 38 42 30 39.5 Q 23 36 23 29 Q 23 23 28 19 Q 32 15 38 13 Z"
                      fill="#1f1b16"
                      stroke="#d4af37"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M38 15.5 Q 43 17 46.5 20.5 Q 50 24.5 50 29.5 Q 50 34.5 45 37 Q 38 39.5 38 39.5 Q 38 39.5 31 37 Q 26 34.5 26 29.5 Q 26 24.5 29.5 20.5 Q 33 17 38 15.5 Z"
                      fill="none"
                      stroke="#d4af37"
                      strokeOpacity="0.5"
                      strokeWidth="0.7"
                    />
                    {/* Cadran de marge rotatif : graduations, zone carmin, aiguille. */}
                    <circle cx="38" cy="30" r="9" fill="#14120f" stroke="#8f6e2b" strokeWidth="1" />
                    <circle
                      cx="38"
                      cy="30"
                      r="7"
                      fill="none"
                      stroke={CARRIAGE_GAUGE_COLORS[carriageGauge]}
                      strokeOpacity={carriageGauge === "carmine" ? 0.9 : 0.55}
                      strokeWidth="1.1"
                      style={
                        carriageGauge === "carmine"
                          ? { animation: "aldus-beacon-pulse 1.15s ease-in-out infinite" }
                          : undefined
                      }
                    />
                    {/* Graduations — la zone droite (0/45/90°) est carmin. */}
                    <g stroke="#8f6e2b" strokeWidth="0.7">
                      <line x1="43.5" y1="30" x2="45" y2="30" stroke="#c83232" />
                      <line x1="41.9" y1="33.9" x2="42.95" y2="34.95" stroke="#c83232" />
                      <line x1="38" y1="35.5" x2="38" y2="37" stroke="#c83232" />
                      <line x1="34.1" y1="33.9" x2="33.05" y2="34.95" />
                      <line x1="32.5" y1="30" x2="31" y2="30" />
                      <line x1="34.1" y1="26.1" x2="33.05" y2="25.05" />
                      <line x1="38" y1="24.5" x2="38" y2="23" />
                      <line x1="41.9" y1="26.1" x2="42.95" y2="25.05" />
                    </g>
                    {/* Aiguille : pivote vers le carmin dans les 8 derniers caractères. */}
                    <g
                      style={{
                        transformBox: "view-box",
                        transformOrigin: "38px 30px",
                        transform: `rotate(${dialAngle}deg)`,
                        transition: "transform 250ms cubic-bezier(0.22, 1, 0.36, 1)",
                      }}
                    >
                      <line x1="38" y1="30" x2="38" y2="23.4" stroke={CARRIAGE_GAUGE_COLORS[carriageGauge]} strokeWidth="1.5" strokeLinecap="round" />
                      <circle cx="38" cy="30" r="1.4" fill={CARRIAGE_GAUGE_COLORS[carriageGauge]} />
                    </g>
                  </svg>
                </div>
              </>
            )}
              </>
            )}
          </div>

          <ScriptoriumToolbar
            ambiance={ambiance}
            onAmbianceChange={(next) => {
              setAmbiance(next);
              refocusAfterAction();
            }}
            typewriterEnabled={typewriterEnabled}
            onTypewriterToggle={() => {
              setTypewriterEnabled((current) => !current);
              refocusAfterAction();
            }}
            focusEnabled={focusEnabled}
            onFocusToggle={() => {
              setFocusEnabled((current) => !current);
              refocusAfterAction();
            }}
            wideSheet={wideSheet}
            onWideSheetToggle={() => {
              setWideSheet((current) => !current);
              refocusAfterAction();
            }}
            lampEnabled={lampEnabled}
            onLampToggle={() => {
              setLampEnabled((current) => !current);
              refocusAfterAction();
            }}
            isRenderedView={isRenderedView}
            onRenderedViewToggle={() => {
              setRenderedView((current) => !current);
              refocusAfterAction();
            }}
            muted={sound.muted}
            onMuteToggle={() => {
              sound.toggleMuted();
              refocusAfterAction();
            }}
            volume={sound.volume}
            onVolumeChange={sound.setVolume}
            onClose={requestClose}
          />
        </main>
      </div>
    </div>,
    document.body,
  );
};