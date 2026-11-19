import {
  DEFAULT_LANG,
  DEFAULT_UI_STRINGS,
  t as pick,
  type LocalizedText,
  type PublicConfig,
  type UiStringKey,
} from '@infodesk/shared';
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';

interface ConfigContextValue {
  config: PublicConfig;
  lang: string;
  /** Localised UI label, honouring the hospital's overrides. */
  ui: (key: UiStringKey) => string;
  /** Pick the current language from a LocalizedText. */
  t: (text: LocalizedText | null | undefined) => string;
  isEnabled: (module: string) => boolean;
}

const ConfigContext = createContext<ConfigContextValue | null>(null);

/** Readable text colour (black or white) for a #RRGGBB background. */
export function onColor(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.179 ? '#000000' : '#ffffff';
}

export function ConfigProvider({
  config,
  children,
}: {
  config: PublicConfig;
  children: ReactNode;
}) {
  const value = useMemo<ConfigContextValue>(() => {
    const lang = config.defaultLang || DEFAULT_LANG;
    return {
      config,
      lang,
      t: (text) => pick(text, lang),
      ui: (key) => {
        const override = config.uiStrings[key];
        const fromOverride = override ? pick(override, lang) : '';
        return fromOverride || DEFAULT_UI_STRINGS[key];
      },
      isEnabled: (module) => config.enabledModules[module] !== false,
    };
  }, [config]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--color-brand', config.primaryColor);
    root.style.setProperty('--color-on-brand', onColor(config.primaryColor));
    root.lang = value.lang;
    document.title = value.t(config.name);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', config.primaryColor);
  }, [config, value]);

  return <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>;
}

export function useConfig(): ConfigContextValue {
  const ctx = useContext(ConfigContext);
  if (!ctx) throw new Error('useConfig must be used inside <ConfigProvider>');
  return ctx;
}
