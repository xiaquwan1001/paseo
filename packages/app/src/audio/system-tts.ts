import * as Speech from "expo-speech";
import { useSyncExternalStore } from "react";

/**
 * System-voice (on-device TTS) reading for assistant replies.
 *
 * Uses the platform speech engine through expo-speech: Android `TextToSpeech`,
 * iOS `AVSpeechSynthesizer`, and `window.speechSynthesis` on web. Nothing here
 * touches the daemon: the phone reads the text with whichever voice the user
 * configured in the operating system, so language, voice and speed are the
 * system ones.
 */

const MAX_SPEECH_CHARS = 20_000;

const EMPTY_STORE_SNAPSHOT = () => null;

function detectSpeechLanguage(text: string): string | undefined {
  if (/[\u3040-\u30ff]/.test(text)) return "ja-JP";
  if (/[\uac00-\ud7af]/.test(text)) return "ko-KR";
  if (/[\u3400-\u9fff]/.test(text)) return "zh-CN";
  return undefined;
}

/**
 * Turns Markdown into something a speech engine reads sensibly: code fences are
 * announced instead of spelled out, link targets and formatting marks dropped.
 */
export function cleanTextForSpeech(raw: string): string {
  let text = raw;
  text = text.replace(/```[\s\S]*?```/g, " code block ");
  text = text.replace(/~~~[\s\S]*?~~~/g, " code block ");
  text = text.replace(/`([^`]+)`/g, "$1");
  text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, " ");
  text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
  text = text.replace(/^\s{0,3}#{1,6}\s+/gm, "");
  text = text.replace(/^\s{0,3}>\s?/gm, "");
  text = text.replace(/^\s{0,3}([-*+]|\d+\.)\s+/gm, "");
  text = text.replace(/^\s*\|?[\s:|-]{3,}\|?\s*$/gm, "");
  text = text.replace(/(\*\*|__)(.*?)\1/g, "$2");
  text = text.replace(/(\*|_)(.*?)\1/g, "$2");
  text = text.replace(/~~(.*?)~~/g, "$1");
  text = text.replace(/<[^>]+>/g, " ");
  text = text.replace(/\|/g, " ");
  text = text.replace(/[ \t]+/g, " ");
  text = text.replace(/\n{3,}/g, "\n\n");
  text = text.trim();
  return text.length > MAX_SPEECH_CHARS ? text.slice(0, MAX_SPEECH_CHARS) : text;
}

let activeId: string | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getActiveSystemSpeechId(): string | null {
  return activeId;
}

/** True while any reply is being read by the system voice. */
export function isSystemSpeechActive(): boolean {
  return activeId !== null;
}

export async function stopSystemSpeech(): Promise<void> {
  if (activeId !== null) {
    activeId = null;
    emit();
  }
  try {
    await Speech.stop();
  } catch {
    // A stop with nothing playing is not an error worth surfacing.
  }
}

export async function speakWithSystemVoice(id: string, rawText: string): Promise<void> {
  const text = cleanTextForSpeech(rawText);
  if (!text) return;

  await stopSystemSpeech();

  activeId = id;
  emit();

  const finish = () => {
    if (activeId !== id) return;
    activeId = null;
    emit();
  };

  const language = detectSpeechLanguage(text);

  try {
    Speech.speak(text, {
      ...(language ? { language } : {}),
      onDone: finish,
      onStopped: finish,
      onError: finish,
    });
  } catch {
    finish();
  }
}

/**
 * Subscribes a component to "is this id currently being read", so several reply
 * buttons can share one playback slot without prop drilling.
 */
export function useIsSystemSpeechActive(id: string): boolean {
  return useSyncExternalStore(subscribe, getActiveSystemSpeechId, EMPTY_STORE_SNAPSHOT) === id;
}
