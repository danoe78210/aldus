import { useCallback, useEffect, useRef, useState } from "react";
import type { AudioConfig, AudioVoice } from "../../types";
import { downloadAudioEngine, getAudioConsent, isAudioEngineInstalled, libraryCoverUrl, listenAudioEngineDownloadProgress, listAudioVoices, listenAudioInitProgress, previewVoice, saveAudioConsent, startAudioEngine } from "../../utils/libraryApi";

export const INACTIVE_TTS_MESSAGE = "Le moteur vocal local est inactif. Veuillez lancer le wrapper TTS sur le port 8020 ou configurer ALDUS_TTS_URL.";

export const WITNESS_PHRASE = "D'or et d'encre, Aldus prête voix aux feuillets silencieux.";

const messageOf = (reason: unknown): string => (reason instanceof Error ? reason.message : INACTIVE_TTS_MESSAGE);

export const useAudioEngine = () => {
  const [voices, setVoices] = useState<AudioVoice[]>([]);
  const [voiceId, setVoiceId] = useState("");
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [initPercent, setInitPercent] = useState<number | null>(null);
  const [engineMode, setEngineMode] = useState<AudioConfig["engine_mode"]>("external");
  const [cpmlAccepted, setCpmlAccepted] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  /** Le moteur audio autonome est-il présent localement (`engine/`) ou en sidecar ? */
  const [engineInstalled, setEngineInstalled] = useState<boolean | null>(null);
  const [installing, setInstalling] = useState(false);
  const [installPercent, setInstallPercent] = useState<number | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => player.current?.pause(), []);

  useEffect(() => {
    let active = true;
    let unlisten: (() => void) | null = null;
    const initialize = async () => {
      setChecking(true);
      setInitPercent(0);
      let shouldOfferSetup = true;
      try {
        const stopProgress = await listenAudioInitProgress((progress) => {
          if (!active) return;
          setInitPercent(progress.isReady ? 100 : progress.error ? null : progress.percent);
          if (progress.error) setVoiceError(progress.error);
        });
        if (!active) {
          stopProgress?.();
          return;
        }
        unlisten = stopProgress;
        const config = await getAudioConsent();
        if (!active) return;
        setEngineMode(config.engine_mode);
        setCpmlAccepted(config.cpml_accepted);
        if (config.engine_mode === "integrated" && !config.cpml_accepted) {
          setVoiceId("");
          setVoiceError("L'accord CPML est requis pour télécharger et utiliser XTTS v2.");
          setSetupOpen(true);
          return;
        }
        shouldOfferSetup = config.engine_mode === "external";
        let available: AudioVoice[] = [];
        if (config.engine_mode === "integrated") {
          const installed = await isAudioEngineInstalled();
          if (!active) return;
          setEngineInstalled(installed);
          if (!installed) {
            setVoices([]);
            setVoiceId("");
            setVoiceError("Le moteur audio n'est pas encore installé sur cette machine.");
            setInitPercent(null);
            return;
          }
          available = await startAudioEngine();
        } else {
          available = await listAudioVoices();
        }
        if (!active) return;
        if (available.length === 0) {
          setVoices([]);
          setVoiceId("");
          setVoiceError(INACTIVE_TTS_MESSAGE);
          if (config.engine_mode === "external") setSetupOpen(true);
          return;
        }
        setVoices(available);
        setVoiceId((current) => current || available[0]?.id || "");
        setVoiceError(null);
      } catch (reason: unknown) {
        if (active) {
          setVoiceError(messageOf(reason));
          if (shouldOfferSetup) setSetupOpen(true);
        }
      } finally {
        if (active) {
          setChecking(false);
          setInitPercent(null);
        }
      }
    };
    void initialize();
    return () => {
      active = false;
      unlisten?.();
    };
  }, []);

  const adopt = useCallback((available: AudioVoice[]) => {
    if (available.length === 0) throw new Error(INACTIVE_TTS_MESSAGE);
    setVoices(available);
    setVoiceId((current) => (available.some((voice) => voice.id === current) ? current : available[0].id));
    setVoiceError(null);
  }, []);

  const retry = useCallback(async () => {
    setChecking(true);
    try {
      if (engineMode === "integrated") {
        const installed = await isAudioEngineInstalled();
        setEngineInstalled(installed);
        if (!installed) {
          setVoiceError("Le moteur audio n'est pas encore installé. Utilisez « Télécharger et installer le moteur audio » (~500 Mo).");
          setSetupOpen(false);
          return;
        }
        adopt(await startAudioEngine());
      } else {
        adopt(await listAudioVoices());
      }
      setSetupOpen(false);
    } catch (reason) {
      setVoiceError(messageOf(reason));
    } finally {
      setChecking(false);
    }
  }, [adopt, engineMode]);

  const acceptAndStart = useCallback(async () => {
    setSetupOpen(false);
    setChecking(true);
    try {
      await saveAudioConsent(true);
      setCpmlAccepted(true);
      setEngineMode("integrated");
      setVoiceError(null);
      const installed = await isAudioEngineInstalled();
      setEngineInstalled(installed);
      if (!installed) {
        return;
      }
      adopt(await startAudioEngine());
    } catch (reason) {
      setVoiceError(messageOf(reason));
    } finally {
      setChecking(false);
    }
  }, [adopt]);

  /** Télécharge le moteur audio autonome (XTTS v2 + FFmpeg) avec progression temps réel. */
  const installEngine = useCallback(async () => {
    setInstalling(true);
    setInstallPercent(0);
    setVoiceError(null);
    try {
      const stopProgress = await listenAudioEngineDownloadProgress((progress) => {
        setInstallPercent(progress.percent);
      });
      try {
        await downloadAudioEngine();
      } finally {
        stopProgress?.();
      }
      setEngineInstalled(true);
      adopt(await startAudioEngine());
    } catch (reason) {
      setVoiceError(messageOf(reason));
    } finally {
      setInstalling(false);
      setInstallPercent(null);
    }
  }, [adopt]);

  const preview = useCallback(async (id: string) => {
    player.current?.pause();
    setPreviewingId(id);
    setPreviewError(null);
    try {
      const url = libraryCoverUrl(await previewVoice(id, WITNESS_PHRASE));
      if (!url) throw new Error("La pré-écoute nécessite l'application Aldus de bureau.");
      const audio = new Audio(url);
      player.current = audio;
      audio.onended = () => setPreviewingId((current) => (current === id ? null : current));
      await audio.play();
    } catch (reason: unknown) {
      setPreviewError(typeof reason === "string" ? reason : reason instanceof Error ? reason.message : "Pré-écoute impossible.");
      setPreviewingId(null);
    }
  }, []);

  return { voices, voiceId, setVoiceId, voiceError, setVoiceError, checking, initPercent, engineMode, cpmlAccepted, setupOpen, setSetupOpen, retry, acceptAndStart, installEngine, engineInstalled, installing, installPercent, preview, previewingId, previewError };
};
