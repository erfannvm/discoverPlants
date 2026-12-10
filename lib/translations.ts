// lib/translations.ts — englische Fassung der Pflanzendaten (läuft nur auf dem Server).
//
// Die deutschen Daten (data/*.json) bleiben die Grundlage. Für Englisch liegt daneben je eine
// Datei mit den übersetzten Feldern, z. B. data/medicinal-plants.en.json:
//   { "<id>": { "title": "…", "useCase": "…" }, … }
// Fehlt eine Übersetzung, bleibt der deutsche Text stehen.
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Locale } from "@/lib/i18n";

type Translations<T> = Record<string, Partial<T> & { otherSpeciesTitles?: string[] }>;

async function readTranslations<T>(file: string): Promise<Translations<T>> {
  try {
    return JSON.parse(await readFile(path.join(process.cwd(), "data", file), "utf-8"));
  } catch {
    return {};
  }
}

/**
 * Ersetzt bei lang = "en" die übersetzten Felder jedes Eintrags.
 * "otherSpeciesTitles" enthält die englischen Namen der zusammengefassten Arten (gleiche Reihenfolge).
 */
export async function localize<T extends { id: string; otherSpecies: { title: string }[] }>(
  entries: T[],
  lang: Locale,
  file: string,
): Promise<T[]> {
  if (lang === "de") return entries;
  const translations = await readTranslations<T>(file);
  return entries.map((entry) => {
    const { otherSpeciesTitles, ...fields } = translations[entry.id] ?? {};
    return {
      ...entry,
      ...fields,
      otherSpecies: entry.otherSpecies.map((species, index) => ({
        ...species,
        title: otherSpeciesTitles?.[index] ?? species.title,
      })),
    };
  });
}
