/**
 * Spoken languages a transcription provider can be told to expect, by
 * ISO 639-1 code (the form every multilingual provider accepts), in picker
 * order. Shared by Translate (translate-settings.ts) and the Voice setting
 * (dashboard-settings.ts). Pure, so it can be tested without NativeScript.
 */
export const SPOKEN_LANGUAGES = {
  ar: "Arabic",
  zh: "Chinese",
  nl: "Dutch",
  fr: "French",
  de: "German",
  el: "Greek",
  he: "Hebrew",
  hi: "Hindi",
  id: "Indonesian",
  it: "Italian",
  ja: "Japanese",
  ko: "Korean",
  pl: "Polish",
  pt: "Portuguese",
  ru: "Russian",
  es: "Spanish",
  sv: "Swedish",
  th: "Thai",
  tr: "Turkish",
  uk: "Ukrainian",
  vi: "Vietnamese",
} as const;

export type SpokenLanguage = keyof typeof SPOKEN_LANGUAGES;

/** A spoken-language setting's value: a language, or "auto" to let the provider detect it. */
export type SpokenLanguageChoice = "auto" | SpokenLanguage;

export const SPOKEN_LANGUAGE_CHOICES: readonly SpokenLanguageChoice[] = [
  "auto",
  ...(Object.keys(SPOKEN_LANGUAGES) as SpokenLanguage[]),
];

export function formatSpokenLanguageChoice(value: SpokenLanguageChoice): string {
  return value === "auto" ? "Auto-detect" : SPOKEN_LANGUAGES[value];
}

export type CaptureLanguageInputs = {
  /** A window's own transcription choice (Transcribe, Translate); its language wins, even "". */
  choice: { language: string } | undefined;
  provider: string;
  /** The Whisper server's own language setting ("" when unset). */
  whisperServerLanguage: string;
  /** The Voice > Spoken language setting. */
  voiceLanguage: SpokenLanguageChoice;
};

/**
 * The language (ISO 639-1) a capture tells its provider, or "" to let it
 * detect one. On-device engines ignore it.
 */
export function resolveCaptureLanguage(inputs: CaptureLanguageInputs): string {
  if (inputs.choice) return inputs.choice.language;
  if (inputs.provider === "whisper-server" && inputs.whisperServerLanguage.trim()) {
    return inputs.whisperServerLanguage.trim();
  }
  return inputs.voiceLanguage === "auto" ? "" : inputs.voiceLanguage;
}
