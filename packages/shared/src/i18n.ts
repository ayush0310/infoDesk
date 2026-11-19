/**
 * Every patient-facing text is stored as a language-keyed object, e.g.
 *   { "hi-Latn": "Registration counter pe jaayein" }
 * Adding a language later means adding keys — no schema change.
 */
export const DEFAULT_LANG = 'hi-Latn';

export type LocalizedText = Record<string, string>;

/** Pick the text for `lang`, falling back to the default language, then to any value. */
export function t(text: LocalizedText | null | undefined, lang: string = DEFAULT_LANG): string {
  if (!text) return '';
  return text[lang] ?? text[DEFAULT_LANG] ?? Object.values(text)[0] ?? '';
}

/** Shorthand for building default-language text in seeds and tests. */
export function hi(text: string): LocalizedText {
  return { [DEFAULT_LANG]: text };
}

/**
 * Replace `{name}` placeholders, e.g. "{scanShareApps} app kholein".
 * Unknown placeholders are left as-is so editors can spot typos.
 */
export function interpolate(text: string, vars: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => vars[key] ?? match);
}
