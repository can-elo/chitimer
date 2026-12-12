import type {
  InspectionAudioMode,
  Locale,
} from "@/infrastructure/storage/settings-storage";

let audioContext: AudioContext | null = null;
let cachedVoices: SpeechSynthesisVoice[] = [];
let voicesListenerAttached = false;

function refreshVoices(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    const list = window.speechSynthesis.getVoices();
    if (list.length > 0) {
      cachedVoices = list;
    }
  } catch {
    // Ignore restricted speech synthesis access
  }
}

function selectVoiceForLocale(locale: Locale): SpeechSynthesisVoice | null {
  refreshVoices();
  if (cachedVoices.length === 0) return null;

  const targetPrefix = locale === "es" ? "es" : "en";
  const preferredLang = locale === "es" ? "es-es" : "en-us";

  const matching = cachedVoices.filter((v) =>
    v.lang.toLowerCase().startsWith(targetPrefix)
  );
  if (matching.length === 0) return null;

  // Prefer low-latency local OS voices over remote cloud voices
  const localExact = matching.find(
    (v) => v.localService && v.lang.toLowerCase() === preferredLang
  );
  if (localExact) return localExact;

  const localAny = matching.find((v) => v.localService);
  if (localAny) return localAny;

  const remoteExact = matching.find(
    (v) => v.lang.toLowerCase() === preferredLang
  );
  return remoteExact ?? matching[0] ?? null;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;

  if (!audioContext) {
    audioContext = new Ctx();
  }
  if (audioContext.state === "suspended") {
    void audioContext.resume();
  }
  return audioContext;
}

export function unlockInspectionAudio(): void {
  getAudioContext();
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    refreshVoices();
    if (!voicesListenerAttached) {
      voicesListenerAttached = true;
      window.speechSynthesis.addEventListener?.("voiceschanged", refreshVoices);
    }
  }
}

function playTone(
  ctx: AudioContext,
  frequencyHz: number,
  startOffsetSec: number,
  durationSec: number,
  gainPeak = 0.16
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + startOffsetSec;
  const end = start + durationSec;

  osc.type = "triangle";
  osc.frequency.setValueAtTime(frequencyHz, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(end + 0.01);
}

function speakCue(cue: "8s" | "12s", locale: Locale): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return;
  }

  try {
    const synth = window.speechSynthesis;
    const text =
      locale === "es"
        ? cue === "8s"
          ? "Ocho segundos"
          : "Doce segundos"
        : cue === "8s"
          ? "Eight seconds"
          : "Twelve seconds";

    // Avoid unconditional cancel() when idle, as Chromium adds ~200ms flush delay
    if (synth.speaking || synth.pending) {
      synth.cancel();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    const voice = selectVoiceForLocale(locale);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = locale === "es" ? "es-ES" : "en-US";
    }
    utterance.rate = 1.2;
    utterance.volume = 0.95;
    synth.speak(utterance);
  } catch {
    // Ignore speech synthesis errors on restricted platforms
  }
}

export function playInspectionAlert(
  cue: "8s" | "12s",
  mode: InspectionAudioMode,
  locale: Locale
): void {
  if (mode === "off") return;

  if (mode === "beeps" || mode === "both") {
    const ctx = getAudioContext();
    if (ctx) {
      if (cue === "8s") {
        playTone(ctx, 880, 0, 0.11);
      } else {
        playTone(ctx, 1174.66, 0, 0.09);
        playTone(ctx, 1174.66, 0.13, 0.11);
      }
    }
  }

  if (mode === "voice" || mode === "both") {
    speakCue(cue, locale);
  }
}
