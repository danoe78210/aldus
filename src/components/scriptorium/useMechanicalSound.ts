/**
 * Moteur sonore mécanique du Scriptorium — Machine à Écrire Vénitienne.
 *
 * Fonctionnement **100 % hors-ligne** (aucun appel réseau externe) :
 *  1. Il tente de précharger de légers WAV locaux décrits par
 *     `public/sounds/manifest.json` (6 variations de frappe, 1 échappement feutré
 *     d'Espace, 1 son de sonnette + retour chariot pour Entrée). Un fichier absent
 *     répond `!response.ok` sans lever d'exception : le repli est donc silencieux.
 *  2. À défaut (fichiers non présents sur le disque), les buffers sont **synthétisés
 *     procéduralement** en mémoire (bruit filtré + enveloppe percussive courte +
 *     harmoniques métalliques pour la sonnette) via `OfflineAudioContext`.
 *  3. Avant la fin du chargement asynchrone, une frappe joue un claquement
 *     synchrone immédiat : le son est toujours plausible, jamais « muet ».
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/** Contrôle exposé par le moteur sonore aux composants du Scriptorium. */
export interface MechanicalSoundApi {
  /** Son coupé (`Ctrl+M` dans le Scriptorium). */
  muted: boolean;
  /** Volume courant, de 0 à 100 %. */
  volume: number;
  /** Inverse l'état mue. */
  toggleMuted: () => void;
  /** Impose l'état mue. */
  setMuted: (muted: boolean) => void;
  /** Règle le volume (0–100). */
  setVolume: (volume: number) => void;
  /**
   * Joue l'effet correspondant à une touche : `Enter` (sonnette + chariot),
   * ` ` / `Spacebar` (échappement feutré), `Backspace` / `Delete` / flèches
   * (feutré doux) et tout caractère imprimable (frappe mécanique variée).
   */
  playKeystroke: (key: string) => void;
  /** Sonne la clochette laiton de fin de ligne (8 caractères avant la marge). */
  playBell: () => void;
}

/** Banque de buffers prêts à l'emploi (présents sauf moteur audio indisponible). */
interface SoundBank {
  keystrokes: (AudioBuffer | null)[];
  space: AudioBuffer | null;
  enter: AudioBuffer | null;
  bell: AudioBuffer | null;
}

/** Contrat du `manifest.json` optionnel placé dans `public/sounds/`. */
type SoundManifest = {
  keystrokes?: string[];
  space?: string;
  enter?: string;
  bell?: string;
};

const SOUNDS_BASE = `${import.meta.env.BASE_URL}sounds/`;
const SOUNDS_MANIFEST = `${SOUNDS_BASE}manifest.json`;
const KEYSTROKE_COUNT = 6;
const SYNTH_SAMPLE_RATE = 44100;
const QUICK_CLICK_SECONDS = 0.06;

/** Contexte audio partagé (lazy) — identique au motif de `useVuMeters.ts`. */
let sharedContext: AudioContext | null = null;
let bankPromise: Promise<SoundBank | null> | null = null;

const getSharedContext = (): AudioContext | null => {
  if (typeof window === "undefined" || typeof AudioContext === "undefined") {
    return null;
  }
  sharedContext ??= new AudioContext();
  return sharedContext;
};

/** Décode un WAV local ; `null` en cas d'absence ou d'échec (jamais d'exception). */
const decodeBuffer = async (url: string): Promise<AudioBuffer | null> => {
  const context = getSharedContext();
  if (!context) return null;
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const raw = await response.arrayBuffer();
    return await context.decodeAudioData(raw);
  } catch {
    return null;
  }
};

/** Rendu hors-ligne d'un buffer synthétique (0 bruit réseau, pure computation). */
const renderSynthesis = (
  duration: number,
  compose: (context: OfflineAudioContext) => void,
): Promise<AudioBuffer | null> => {
  if (typeof OfflineAudioContext === "undefined") return Promise.resolve(null);
  try {
    const context = new OfflineAudioContext(
      1,
      Math.max(1, Math.ceil(duration * SYNTH_SAMPLE_RATE)),
      SYNTH_SAMPLE_RATE,
    );
    compose(context);
    return context.startRendering();
  } catch {
    return Promise.resolve(null);
  }
};

/** Frappe mécanique : bruit filtré + harmonique métallique, enveloppe percussive. */
const synthesizeKeystroke = (variant: number): Promise<AudioBuffer | null> => {
  const duration = 0.09 + (variant % 3) * 0.016;
  return renderSynthesis(duration + 0.04, (context) => {
    const master = context.createGain();
    master.connect(context.destination);
    master.gain.setValueAtTime(0.9, 0);
    master.gain.exponentialRampToValueAtTime(0.001, duration + 0.02);

    // Corps de frappe : bruit blanc filtré passe-bas, décroissance rapide.
    const noise = context.createBufferSource();
    const noiseBuffer = context.createBuffer(
      1,
      Math.ceil(duration * context.sampleRate),
      context.sampleRate,
    );
    const noiseData = noiseBuffer.getChannelData(0);
    for (let index = 0; index < noiseData.length; index += 1) {
      noiseData[index] = Math.random() * 2 - 1;
    }
    noise.buffer = noiseBuffer;
    const lowpass = context.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = 1500 + variant * 240;
    lowpass.Q.value = 0.8;
    const noiseGain = context.createGain();
    noiseGain.gain.setValueAtTime(0.5, 0);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, duration);
    noise.connect(lowpass);
    lowpass.connect(noiseGain);
    noiseGain.connect(master);
    noise.start(0);
    noise.stop(duration + 0.01);

    // Harmonique métallique courte (l'âme du marteau de machine à écrire).
    const click = context.createOscillator();
    click.type = "triangle";
    click.frequency.setValueAtTime(920 + variant * 130, 0);
    click.frequency.exponentialRampToValueAtTime(430, 0.03);
    const clickGain = context.createGain();
    clickGain.gain.setValueAtTime(0.24, 0);
    clickGain.gain.exponentialRampToValueAtTime(0.001, 0.048);
    click.connect(clickGain);
    clickGain.connect(master);
    click.start(0);
    click.stop(0.055);
  });
};

/** Échappement feutré de la barre d'Espace : bruit très atténué, passe-bas grave. */
const synthesizeSpace = (): Promise<AudioBuffer | null> => {
  const duration = 0.18;
  return renderSynthesis(duration + 0.06, (context) => {
    const master = context.createGain();
    master.connect(context.destination);
    master.gain.setValueAtTime(0.48, 0);
    master.gain.exponentialRampToValueAtTime(0.001, duration + 0.04);

    const noise = context.createBufferSource();
    const noiseBuffer = context.createBuffer(
      1,
      Math.ceil(duration * context.sampleRate),
      context.sampleRate,
    );
    const noiseData = noiseBuffer.getChannelData(0);
    for (let index = 0; index < noiseData.length; index += 1) {
      noiseData[index] = Math.random() * 2 - 1;
    }
    noise.buffer = noiseBuffer;
    const lowpass = context.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = 720;
    lowpass.Q.value = 0.4;
    const feltGain = context.createGain();
    feltGain.gain.setValueAtTime(0.55, 0);
    feltGain.gain.exponentialRampToValueAtTime(0.001, duration);
    noise.connect(lowpass);
    lowpass.connect(feltGain);
    feltGain.connect(master);
    noise.start(0);
    noise.stop(duration + 0.01);
  });
};

/**
 * Retour chariot : son de sonnette (partiels métalliques inharmoniques) puis
 * claquement mécanique du chariot (~160 ms) avec craquement de bruit aigu.
 */
const synthesizeEnter = (): Promise<AudioBuffer | null> => {
  const duration = 0.9;
  return renderSynthesis(duration, (context) => {
    const master = context.createGain();
    master.connect(context.destination);

    const partials: { frequency: number; amplitude: number; decay: number }[] = [
      { frequency: 880, amplitude: 0.5, decay: 0.55 },
      { frequency: 1764, amplitude: 0.26, decay: 0.4 },
      { frequency: 2210, amplitude: 0.15, decay: 0.3 },
      { frequency: 3520, amplitude: 0.07, decay: 0.2 },
    ];
    for (const partial of partials) {
      const osc = context.createOscillator();
      osc.type = "sine";
      osc.frequency.value = partial.frequency;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, 0);
      gain.gain.exponentialRampToValueAtTime(partial.amplitude, 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, partial.decay);
      osc.connect(gain);
      gain.connect(master);
      osc.start(0);
      osc.stop(partial.decay + 0.02);
    }

    const carriageAt = 0.16;
    const thud = context.createOscillator();
    thud.type = "sine";
    thud.frequency.setValueAtTime(180, carriageAt);
    thud.frequency.exponentialRampToValueAtTime(68, carriageAt + 0.09);
    const thudGain = context.createGain();
    thudGain.gain.setValueAtTime(0.0001, carriageAt);
    thudGain.gain.exponentialRampToValueAtTime(0.5, carriageAt + 0.012);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, carriageAt + 0.11);
    thud.connect(thudGain);
    thudGain.connect(master);
    thud.start(carriageAt);
    thud.stop(carriageAt + 0.12);

    const crackle = context.createBufferSource();
    const crackleBuffer = context.createBuffer(
      1,
      Math.ceil(0.08 * context.sampleRate),
      context.sampleRate,
    );
    const crackleData = crackleBuffer.getChannelData(0);
    for (let index = 0; index < crackleData.length; index += 1) {
      crackleData[index] = Math.random() * 2 - 1;
    }
    crackle.buffer = crackleBuffer;
    const highpass = context.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = 2400;
    const crackleGain = context.createGain();
    crackleGain.gain.setValueAtTime(0.0001, carriageAt);
    crackleGain.gain.exponentialRampToValueAtTime(0.3, carriageAt + 0.005);
    crackleGain.gain.exponentialRampToValueAtTime(0.0001, carriageAt + 0.07);
    crackle.connect(highpass);
    highpass.connect(crackleGain);
    crackleGain.connect(master);
    crackle.start(carriageAt);
    crackle.stop(carriageAt + 0.08);
  });
};

/** Clochette laiton de fin de ligne : partiels métalliques inharmoniques longs. */
const synthesizeBell = (): Promise<AudioBuffer | null> => {
  const duration = 0.8;
  return renderSynthesis(duration, (context) => {
    const master = context.createGain();
    master.connect(context.destination);
    const partials: { frequency: number; amplitude: number; decay: number }[] = [
      { frequency: 880, amplitude: 0.55, decay: 0.7 },
      { frequency: 1764, amplitude: 0.3, decay: 0.5 },
      { frequency: 2210, amplitude: 0.18, decay: 0.4 },
      { frequency: 3520, amplitude: 0.08, decay: 0.28 },
    ];
    for (const partial of partials) {
      const osc = context.createOscillator();
      osc.type = "sine";
      osc.frequency.value = partial.frequency;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, 0);
      gain.gain.exponentialRampToValueAtTime(partial.amplitude, 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, partial.decay);
      osc.connect(gain);
      gain.connect(master);
      osc.start(0);
      osc.stop(partial.decay + 0.02);
    }
  });
};

/** Claquement synchrone de secours (frappe avant la fin du chargement de la banque). */
const makeQuickClick = (context: AudioContext): AudioBuffer => {
  const length = Math.max(16, Math.floor(context.sampleRate * QUICK_CLICK_SECONDS));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) {
    data[index] = (Math.random() * 2 - 1) * Math.exp(-index / (context.sampleRate * 0.018));
  }
  return buffer;
};

/** Construit la banque : WAV du manifeste, sinon synthèse procédurale par rôle. */
const loadBank = async (): Promise<SoundBank | null> => {
  const context = getSharedContext();
  if (!context || typeof OfflineAudioContext === "undefined") return null;

  let manifest: SoundManifest | null = null;
  try {
    const response = await fetch(SOUNDS_MANIFEST);
    if (response.ok) manifest = (await response.json()) as SoundManifest;
  } catch {
    manifest = null;
  }

  const keystrokes: (AudioBuffer | null)[] = [];
  for (let variant = 0; variant < KEYSTROKE_COUNT; variant += 1) {
    const file = manifest?.keystrokes?.[variant];
    const fromDisk = file ? await decodeBuffer(`${SOUNDS_BASE}${file}`) : null;
    keystrokes.push(fromDisk ?? (await synthesizeKeystroke(variant)));
  }
  const space =
    (manifest?.space ? await decodeBuffer(`${SOUNDS_BASE}${manifest.space}`) : null) ??
    (await synthesizeSpace());
  const enter =
    (manifest?.enter ? await decodeBuffer(`${SOUNDS_BASE}${manifest.enter}`) : null) ??
    (await synthesizeEnter());
  const bell =
    (manifest?.bell ? await decodeBuffer(`${SOUNDS_BASE}${manifest.bell}`) : null) ??
    (await synthesizeBell());
  return { keystrokes, space, enter, bell };
};

/**
 * Hook du moteur de sons mécaniques. Le volume et l'état mue sont exposés comme
 * état React (pour l'interface), mais leur lecture au sein des callbacks passe
 * par des refs pour garder `playKeystroke` stable et sans fermeture périmée.
 */
export const useMechanicalSound = (): MechanicalSoundApi => {
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(70);
  const mutedRef = useRef(muted);
  const volumeRef = useRef(volume);
  const bankRef = useRef<SoundBank | null>(null);
  const rotationRef = useRef(0);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);

  useEffect(() => {
    let active = true;
    bankPromise ??= loadBank();
    void bankPromise.then((bank) => {
      if (active) bankRef.current = bank;
    });
    return () => {
      active = false;
    };
  }, []);

  const playKeystroke = useCallback((key: string) => {
    const context = getSharedContext();
    if (!context || mutedRef.current || volumeRef.current <= 0) return;

    const bank = bankRef.current;
    let buffer: AudioBuffer | null = null;
    let rate = 1;

    if (bank) {
      if (key === "Enter") {
        buffer = bank.enter;
        rate = 0.97 + Math.random() * 0.05;
      } else if (key === " " || key === "Spacebar") {
        buffer = bank.space;
        rate = 0.94 + Math.random() * 0.1;
      } else if (
        key === "Backspace" ||
        key === "Delete" ||
        key.startsWith("Arrow") ||
        key === "Tab"
      ) {
        buffer = bank.space;
        rate = 0.9 + Math.random() * 0.1;
      } else {
        const index = rotationRef.current % bank.keystrokes.length;
        rotationRef.current += 1;
        buffer = bank.keystrokes[index] ?? bank.keystrokes[0] ?? null;
        rate = 0.92 + Math.random() * 0.16;
      }
    }

    if (!buffer) {
      buffer = makeQuickClick(context);
    }
    const outcome = context.createGain();
    outcome.gain.value = mutedRef.current ? 0 : volumeRef.current / 100;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.connect(outcome);
    outcome.connect(context.destination);
    if (context.state === "suspended") {
      void context.resume();
    }
    source.start();
  }, []);

  const playBell = useCallback(() => {
    const context = getSharedContext();
    if (!context || mutedRef.current || volumeRef.current <= 0) return;
    const volume = volumeRef.current / 100;
    const bank = bankRef.current;
    if (bank?.bell) {
      const source = context.createBufferSource();
      source.buffer = bank.bell;
      source.playbackRate.value = 0.96 + Math.random() * 0.08;
      const outcome = context.createGain();
      outcome.gain.value = volume;
      source.connect(outcome);
      outcome.connect(context.destination);
      if (context.state === "suspended") void context.resume();
      source.start();
      return;
    }
    // Clochette de secours immédiate par oscillateurs (avant la banque chargée).
    const now = context.currentTime;
    const master = context.createGain();
    master.gain.value = volume;
    master.connect(context.destination);
    const partials = [
      { frequency: 880, amplitude: 0.3, decay: 0.65 },
      { frequency: 1764, amplitude: 0.16, decay: 0.48 },
      { frequency: 2210, amplitude: 0.1, decay: 0.38 },
    ];
    for (const partial of partials) {
      const osc = context.createOscillator();
      osc.type = "sine";
      osc.frequency.value = partial.frequency;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(partial.amplitude, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + partial.decay);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + partial.decay + 0.02);
    }
    if (context.state === "suspended") void context.resume();
  }, []);

  const toggleMuted = useCallback(() => setMuted((current) => !current), []);

  return useMemo<MechanicalSoundApi>(
    () => ({
      muted,
      volume,
      toggleMuted,
      setMuted,
      setVolume,
      playKeystroke,
      playBell,
    }),
    [muted, playBell, playKeystroke, toggleMuted, volume],
  );
};