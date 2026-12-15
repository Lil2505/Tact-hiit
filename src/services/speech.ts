/** Annonces vocales (Web Speech API), en français si une voix est disponible. */
let frVoice: SpeechSynthesisVoice | null | undefined;

function pickVoice(): SpeechSynthesisVoice | null {
  if (frVoice !== undefined && frVoice !== null) return frVoice;
  const voices = window.speechSynthesis.getVoices();
  frVoice = voices.find((v) => v.lang === "fr-FR") ?? voices.find((v) => v.lang.startsWith("fr")) ?? null;
  return frVoice;
}

export function speechAvailable(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function speak(text: string): void {
  if (!speechAvailable()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "fr-FR";
  const v = pickVoice();
  if (v) u.voice = v;
  u.rate = 1.05;
  synth.speak(u);
}

export function cancelSpeech(): void {
  if (speechAvailable()) window.speechSynthesis.cancel();
}
