"use client";

import { useSettingsStore } from "@/store/use-settings-store";
import { enDictionary } from "./dictionaries/en";
import { esDictionary } from "./dictionaries/es";
import type { TranslationDictionary } from "./types";

const DICTIONARIES = {
  en: enDictionary,
  es: esDictionary,
} as const;

export function useTranslation(): TranslationDictionary {
  const locale = useSettingsStore((s) => s.locale);
  return DICTIONARIES[locale];
}
