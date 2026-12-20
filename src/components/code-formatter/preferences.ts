import {
  LANGUAGES,
  THEMES,
  type PrettierUserOptions,
  type ClangUserOptions,
} from "../../lib/formatter";
const STORAGE_KEY = "localkit:code-formatter";

interface SavedSettings {
  langId: string;
  themeId: string;
  prettierOpts: PrettierUserOptions;
  clangOpts: ClangUserOptions;
  showLineNumbers: boolean;
  imageBackground: string;
  imagePadding: number;
}

export function loadSettings(): Partial<SavedSettings> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed.langId && !LANGUAGES.find((l) => l.id === parsed.langId)) {
      parsed.langId = undefined;
    }
    if (!THEMES.some((t) => t.id === parsed.themeId))
      parsed.themeId = undefined;
    return parsed;
  } catch {
    return {};
  }
}

export function saveSettings(settings: SavedSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage full or unavailable
  }
}
