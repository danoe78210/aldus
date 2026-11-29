/**
 * Barre HUD auto-escamotable du Scriptorium : s'affiche au survol / souris vers
 * le haut et s'estompe 2,5 s après la dernière frappe. Ambiance (Nuit Vénitienne
 * / Grand Vélin), Machine à Écrire (`Ctrl+Alt+T`), Focus Paragraphe, gabarit de
 * feuille (Colonne 760 px / Grand Feuillet 1060 px), lampe de chariot (faisceau
 * conique), bascule Aperçu Composé (rendu typographique interprété),
 * Mute (`Ctrl+M`) + volume, fermeture (`Échap`).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Columns2,
  Eye,
  Keyboard,
  LampDesk,
  Moon,
  ScanText,
  Sun,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

/** Palette d'ambiance du Scriptorium. */
export type ScriptoriumAmbiance = "nuit" | "velin";

export interface ScriptoriumToolbarProps {
  ambiance: ScriptoriumAmbiance;
  onAmbianceChange: (ambiance: ScriptoriumAmbiance) => void;
  typewriterEnabled: boolean;
  onTypewriterToggle: () => void;
  focusEnabled: boolean;
  onFocusToggle: () => void;
  /** Gabarit de feuille actif (Grand Feuillet 1060 px / Colonne 760 px). */
  wideSheet: boolean;
  onWideSheetToggle: () => void;
  /** Faisceau de la lampe de chariot (cône lumineux en Machine à Écrire). */
  lampEnabled: boolean;
  onLampToggle: () => void;
  /** Aperçu Composé : rendu typographique interprété (vs édition Markdown brute). */
  isRenderedView: boolean;
  onRenderedViewToggle: () => void;
  muted: boolean;
  onMuteToggle: () => void;
  volume: number;
  onVolumeChange: (volume: number) => void;
  onClose: () => void;
}

/** Inactivité de frappe avant l'estompage automatique. */
const HIDE_AFTER_MS = 2500;
/** Zone de détection « souris vers le haut » (px depuis le bord supérieur). */
const TOP_HOVER_ZONE = 72;

const CONTROL_BASE =
  "flex h-8 items-center gap-1.5 rounded-sm border px-2 font-sans text-[10px] tracking-wider uppercase transition-colors";
const CONTROL_IDLE =
  "border-[#382f22] text-[#a89f91] hover:border-[#8f6e2b] hover:bg-[#211c15] hover:text-[#e6c878]";
const CONTROL_ACTIVE = "border-[#8f6e2b] bg-[#211c15] text-[#d4af37]";

export const ScriptoriumToolbar = ({
  ambiance,
  onAmbianceChange,
  typewriterEnabled,
  onTypewriterToggle,
  focusEnabled,
  onFocusToggle,
  wideSheet,
  onWideSheetToggle,
  lampEnabled,
  onLampToggle,
  isRenderedView,
  onRenderedViewToggle,
  muted,
  onMuteToggle,
  volume,
  onVolumeChange,
  onClose,
}: ScriptoriumToolbarProps) => {
  const [visible, setVisible] = useState(true);
  const hideTimerRef = useRef<number | null>(null);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const scheduleHide = useCallback(() => {
    clearHideTimer();
    hideTimerRef.current = window.setTimeout(() => setVisible(false), HIDE_AFTER_MS);
  }, [clearHideTimer]);

  const show = useCallback(() => {
    clearHideTimer();
    setVisible(true);
  }, [clearHideTimer]);

  useEffect(() => {
    const onMouseMove = (event: MouseEvent) => {
      if (event.clientY <= TOP_HOVER_ZONE) {
        show();
        scheduleHide();
      }
    };
    const onTypingKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const isTyping =
        event.key.length === 1 ||
        event.key === "Enter" ||
        event.key === "Backspace" ||
        event.key === "Delete";
      if (isTyping) {
        show();
        scheduleHide();
      }
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("keydown", onTypingKeyDown);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("keydown", onTypingKeyDown);
      clearHideTimer();
    };
  }, [clearHideTimer, scheduleHide, show]);

  return (
    <div
      className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-center p-3 transition-all duration-300 ease-in-out ${
        visible ? "translate-y-0 opacity-100" : "-translate-y-3 opacity-0"
      }`}
      aria-hidden={!visible}
    >
      <div
        role="toolbar"
        aria-label="Régisseur du Scriptorium"
        className="pointer-events-auto flex max-w-full flex-wrap items-center gap-1.5 rounded-sm border border-[#382f22] bg-[#14120f]/95 px-2 py-1.5 shadow-[0_6px_24px_rgba(0,0,0,0.45)] backdrop-blur-sm"
        onMouseEnter={show}
        onMouseLeave={scheduleHide}
      >
        <button
          type="button"
          onClick={() => onAmbianceChange(ambiance === "nuit" ? "velin" : "nuit")}
          className={`${CONTROL_BASE} ${CONTROL_ACTIVE}`}
          title={
            ambiance === "nuit"
              ? "Basculer en Grand Vélin d'Atelier (clair)"
              : "Basculer en Nuit Vénitienne (sombre)"
          }
          aria-label={
            ambiance === "nuit"
              ? "Basculer en Grand Vélin d'Atelier"
              : "Basculer en Nuit Vénitienne"
          }
        >
          {ambiance === "nuit" ? <Moon size={13} /> : <Sun size={13} />}
          <span className="hidden sm:inline">
            {ambiance === "nuit" ? "Nuit Vénitienne" : "Grand Vélin"}
          </span>
        </button>

        <button
          type="button"
          onClick={onTypewriterToggle}
          className={`${CONTROL_BASE} ${typewriterEnabled ? CONTROL_ACTIVE : CONTROL_IDLE}`}
          title="Machine à écrire vénitienne — verrouille la ligne active au centre (Ctrl+Alt+T)"
          aria-label="Machine à écrire vénitienne (Ctrl+Alt+T)"
          aria-pressed={typewriterEnabled}
        >
          <Keyboard size={13} />
          <span className="hidden sm:inline">Machine à écrire</span>
        </button>

        <button
          type="button"
          onClick={onFocusToggle}
          className={`${CONTROL_BASE} ${focusEnabled ? CONTROL_ACTIVE : CONTROL_IDLE}`}
          title="Focus paragraphe — estompe les paragraphes inactifs"
          aria-label="Focus paragraphe — estompe les paragraphes inactifs"
          aria-pressed={focusEnabled}
        >
          <ScanText size={13} />
          <span className="hidden md:inline">Focus paragraphe</span>
        </button>

        <button
          type="button"
          onClick={onWideSheetToggle}
          className={`${CONTROL_BASE} ${wideSheet ? CONTROL_ACTIVE : CONTROL_IDLE}`}
          title={
            wideSheet
              ? "Reserrer en colonne étroite (760 px)"
              : "Élargir en Grand Feuillet (1060 px)"
          }
          aria-label={
            wideSheet
              ? "Reserrer en colonne étroite (760 px)"
              : "Élargir en Grand Feuillet (1060 px)"
          }
          aria-pressed={wideSheet}
        >
          <Columns2 size={13} />
          <span className="hidden sm:inline">
            {wideSheet ? "Colonne 760px" : "Grand Feuillet 1060px"}
          </span>
        </button>

        <button
          type="button"
          onClick={onLampToggle}
          disabled={!typewriterEnabled}
          className={`${CONTROL_BASE} ${
            lampEnabled && typewriterEnabled ? CONTROL_ACTIVE : CONTROL_IDLE
          } disabled:opacity-40`}
          title={
            typewriterEnabled
              ? lampEnabled
                ? "Éteindre la lampe de chariot (faisceau conique)"
                : "Allumer la lampe de chariot (faisceau conique)"
              : "Lampe de chariot — disponible en Machine à Écrire"
          }
          aria-label="Lampe de chariot — bascule le faisceau conique"
          aria-pressed={lampEnabled && typewriterEnabled}
        >
          <LampDesk size={13} />
          <span className="hidden sm:inline">Lampe de chariot</span>
        </button>

        <button
          type="button"
          onClick={onRenderedViewToggle}
          className={`${CONTROL_BASE} ${isRenderedView ? CONTROL_ACTIVE : CONTROL_IDLE}`}
          title={
            isRenderedView
              ? "Revenir à l'édition Markdown brute"
              : "Composer la feuille : aperçu typographique interprété"
          }
          aria-label="Aperçu composé — bascule rendu typographique / édition Markdown"
          aria-pressed={isRenderedView}
        >
          <Eye size={13} />
          <span className="hidden sm:inline">Aperçu composé</span>
        </button>

        <div className="mx-1 h-5 w-px bg-[#3a3022]" />

        <button
          type="button"
          onClick={onMuteToggle}
          className={`${CONTROL_BASE} ${muted ? CONTROL_ACTIVE : CONTROL_IDLE}`}
          title={muted ? "Rétablir le son mécanique (Ctrl+M)" : "Couper le son mécanique (Ctrl+M)"}
          aria-label={muted ? "Rétablir le son (Ctrl+M)" : "Couper le son (Ctrl+M)"}
          aria-pressed={muted}
        >
          {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
        </button>

        <label className="flex items-center gap-1.5" title="Volume de la machine à écrire">
          <input
            type="range"
            min={0}
            max={100}
            value={volume}
            onChange={(event) => onVolumeChange(Number(event.target.value))}
            className="tape-slider hidden w-24 sm:block"
            aria-label="Volume de la machine à écrire"
          />
          <span className="w-8 text-right font-mono text-[10px] text-[#a89f91]">{volume}%</span>
        </label>

        <div className="mx-1 h-5 w-px bg-[#3a3022]" />

        <button
          type="button"
          onClick={onClose}
          className={`${CONTROL_BASE} ${CONTROL_IDLE}`}
          title="Fermer le Scriptorium (Échap)"
          aria-label="Fermer le Scriptorium (Échap)"
        >
          <X size={13} />
        </button>
      </div>
    </div>
  );
};