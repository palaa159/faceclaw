import {
  SPOKEN_LANGUAGES,
  SPOKEN_LANGUAGE_CHOICES,
  formatSpokenLanguageChoice,
  type SpokenLanguage,
  type SpokenLanguageChoice,
} from "../../native/spoken-languages";
import { ConfigSettingBoolean, ConfigSettingEnum, isVoiceProviderSetUp, voiceProviderSetting, type VoiceProvider } from "../../ui/dashboard-settings";

/**
 * The transcription providers that recognize any spoken language, in picker
 * order. The on-device engines can't: Moonshine and Whisper base.en are
 * English-only, and Apple's recognizer hears only the iPhone's speech language.
 */
const MULTILINGUAL_PROVIDERS = ["elevenlabs", "whisper", "soniox", "whisper-server"] as const satisfies readonly VoiceProvider[];

export type MultilingualProvider = (typeof MULTILINGUAL_PROVIDERS)[number];
export type TranslateProvider = "auto" | MultilingualProvider;

function isMultilingual(provider: VoiceProvider): provider is MultilingualProvider {
  return (MULTILINGUAL_PROVIDERS as readonly VoiceProvider[]).includes(provider);
}

/**
 * The provider Translate transcribes with, or null when none is set up. Auto
 * uses the main Transcription Provider when it is multilingual, else the
 * first multilingual provider that is set up.
 */
export function resolveTranslateProvider(choice: TranslateProvider = translateProviderSetting.get()): MultilingualProvider | null {
  if (choice !== "auto") return isVoiceProviderSetUp(choice) ? choice : null;
  const main = voiceProviderSetting.get();
  if (isMultilingual(main) && isVoiceProviderSetUp(main)) return main;
  return MULTILINGUAL_PROVIDERS.find(isVoiceProviderSetUp) ?? null;
}

export const translateProviderSetting = new ConfigSettingEnum<TranslateProvider>({
  id: "translate-provider",
  label: "Transcription provider",
  storageKey: "translate.provider",
  defaultValue: "auto",
  values: ["auto", ...MULTILINGUAL_PROVIDERS],
  formatValue: (value) => {
    if (value !== "auto") return voiceProviderSetting.displayValue(value);
    const resolved = resolveTranslateProvider("auto");
    return `Auto (${resolved ? voiceProviderSetting.displayValue(resolved) : "none set up"})`;
  },
  isDisabled: (value) => value !== "auto" && !isVoiceProviderSetUp(value),
  description:
    "Speech-to-text for Translate. Only cloud providers recognize any language (the on-device engines don't), so each needs its API key in Settings > API Keys, or for Whisper server its URL (choose Whisper server in Settings > Voice to set it). Auto uses the main Transcription Provider when it is one of these.",
});

export type { SpokenLanguage } from "../../native/spoken-languages";

export const translateLanguageSetting = new ConfigSettingEnum<SpokenLanguageChoice>({
  id: "translate-language",
  label: "Spoken language",
  storageKey: "translate.language",
  defaultValue: "auto",
  values: [...SPOKEN_LANGUAGE_CHOICES],
  formatValue: formatSpokenLanguageChoice,
  description:
    "The language being spoken. Auto-detect can mistake it, especially in short or noisy speech, and then transcribes nonsense in the wrong language; naming it makes transcription much more reliable. ElevenLabs then transcribes only that language.",
});

/** The language to tell the transcription provider (ISO 639-1), or "" to let it detect one. */
export function resolveTranslateLanguage(): SpokenLanguage | "" {
  const value = translateLanguageSetting.get();
  return value === "auto" ? "" : value;
}

/** The English name of a spoken language, for the translation prompt. */
export function spokenLanguageName(language: SpokenLanguage): string {
  return SPOKEN_LANGUAGES[language];
}

export const translateShowOriginalSetting = new ConfigSettingBoolean({
  id: "translate-show-original",
  label: "Show original",
  storageKey: "translate.showOriginal",
  defaultValue: false,
  description: "Show what was said, dimmed, above each translation.",
});
