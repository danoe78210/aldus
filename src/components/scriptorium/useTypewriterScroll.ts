/**
 * Verrouillage de la ligne active au centre — Machine à Écrire Vénitienne.
 *
 * Plutôt que de se fier au seul nombre de `\n`, ce hook calcule la **position Y
 * réelle du caret** via un **clone/miroir DOM caché** (`.data-scriptorium-ghost`,
 * déplacé hors écran) qui partage exactement les styles typographiques de la zone
 * éditable mesurée — y compris le *word-wrap* dans la colonne réelle du gabarit
 * (760 px ou 1060 px) — puis verrouille la ligne active au **centre vertical du
 * conteneur défilant** (`clientHeight / 2`) avec `scrollTo({ behavior: "smooth" })`.
 *
 * Déclencheurs : `input` (frappe), `keyup` (déplacement clavier), `click`,
 * `select` et `selectionchange` (sélection / flèches), plus chaque mutation de
 * `value` (frappe) et l'activation du bouton. Respecte `prefers-reduced-motion`
 * (saut direct).
 */
import { useCallback, useEffect, useRef, type RefObject } from "react";

export interface TypewriterScrollOptions {
  /** Texte courant (permet de re-mesurer après chaque commit React). */
  value: string;
  /** Zone défilante réelle — dans le Scriptorium, la `<textarea>` elle-même. */
  scrollRef: RefObject<HTMLTextAreaElement | null>;
  /** Active le verrouillage seulement lorsque la Machine à Écrire est en marche. */
  enabled: boolean;
}

/** Bascule douce selon les préférences de mouvement de l'utilisateur. */
const scrollToLine = (area: HTMLTextAreaElement, top: number): void => {
  const reduced =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) {
    area.scrollTop = top;
    return;
  }
  if (typeof area.scrollTo === "function") {
    area.scrollTo({ top, behavior: "smooth" });
  } else {
    area.scrollTop = top;
  }
};

export const useTypewriterScroll = ({
  value,
  scrollRef,
  enabled,
}: TypewriterScrollOptions): void => {
  const mirrorRef = useRef<HTMLDivElement | null>(null);

  // Garde la dernière valeur/ref accessible depuis les listeners sans re-souscrire
  // (la mise à jour se fait dans un effet : jamais d'accès à une ref au rendu).
  const latestRef = useRef({ value, scrollRef });
  useEffect(() => {
    latestRef.current = { value, scrollRef };
  }, [value, scrollRef]);

  const measure = useCallback(() => {
    const area = latestRef.current.scrollRef.current;
    if (!area || typeof document === "undefined" || typeof window === "undefined") {
      return;
    }

    let mirror = mirrorRef.current;
    if (!mirror) {
      mirror = document.createElement("div");
      mirror.setAttribute("aria-hidden", "true");
      mirror.setAttribute("data-scriptorium-ghost", "true");
      mirror.style.position = "absolute";
      mirror.style.top = "0";
      mirror.style.left = "-99999px";
      mirror.style.visibility = "hidden";
      mirror.style.pointerEvents = "none";
      mirror.style.whiteSpace = "pre-wrap";
      mirror.style.overflow = "hidden";
      document.body.appendChild(mirror);
      mirrorRef.current = mirror;
    }

    try {
      const styles = window.getComputedStyle(area);
      const padLeft = parseFloat(styles.paddingLeft) || 0;
      const padRight = parseFloat(styles.paddingRight) || 0;

      mirror.style.boxSizing = "content-box";
      mirror.style.width = `${Math.max(0, area.clientWidth - padLeft - padRight)}px`;
      mirror.style.fontFamily = styles.fontFamily;
      mirror.style.fontSize = styles.fontSize;
      mirror.style.fontWeight = styles.fontWeight;
      mirror.style.lineHeight = styles.lineHeight;
      mirror.style.letterSpacing = styles.letterSpacing;
      mirror.style.wordSpacing = styles.wordSpacing;
      mirror.style.paddingTop = styles.paddingTop;
      mirror.style.paddingRight = styles.paddingRight;
      mirror.style.paddingBottom = styles.paddingBottom;
      mirror.style.paddingLeft = styles.paddingLeft;
      mirror.style.overflowWrap = "break-word";
      mirror.style.wordBreak = "break-word";
      mirror.textContent = "";

      const caret = area.selectionStart;
      mirror.appendChild(
        document.createTextNode(latestRef.current.value.slice(0, caret)),
      );
      const marker = document.createElement("span");
      mirror.appendChild(marker);

      // `offsetTop` est mesuré depuis le bord du *padding* du miroir : il coïncide
      // donc avec la coordonnée de défilement de la textarea (mêmes paddings).
      const lineTop = marker.offsetTop;
      // La ligne en cours de frappe est maintenue au centre vertical du rouleau.
      const targetTop = area.clientHeight / 2;
      const next = Math.max(0, lineTop - targetTop);
      if (Math.abs(area.scrollTop - next) > 1) {
        scrollToLine(area, next);
      }
    } catch {
      // Mesure impossible (layout indisponible) : ne bloque jamais la frappe.
    }
  }, []);

  // Après chaque commit de `value` (frappe), recale la ligne active.
  useEffect(() => {
    if (!enabled) return;
    const raf = window.requestAnimationFrame(() => measure());
    return () => window.cancelAnimationFrame(raf);
  }, [measure, value, enabled]);

  // Navigation du caret par frappe / flèches / clic / sélection pendant le mode
  // actif. Mesure immédiate dès l'activation du bouton, puis à chaque événement.
  useEffect(() => {
    if (!enabled) return;
    let raf = 0;
    const schedule = () => {
      window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(() => measure());
    };
    document.addEventListener("input", schedule);
    document.addEventListener("keyup", schedule);
    document.addEventListener("click", schedule);
    document.addEventListener("select", schedule);
    document.addEventListener("selectionchange", schedule);
    // Activation du bouton : recale la ligne active avant même la première frappe.
    schedule();
    return () => {
      document.removeEventListener("input", schedule);
      document.removeEventListener("keyup", schedule);
      document.removeEventListener("click", schedule);
      document.removeEventListener("select", schedule);
      document.removeEventListener("selectionchange", schedule);
      window.cancelAnimationFrame(raf);
    };
  }, [enabled, measure]);

  // Retrait du miroir fantôme au démontage (aucune fuite DOM).
  useEffect(() => {
    const mirror = mirrorRef.current;
    return () => {
      mirror?.remove();
    };
  }, []);
};