// lib/plant-list.ts — was die Pflanzenliste (Suche, Filter, Sortierung, Einträge) braucht.
//
// Medicinal Plants und Poisonous Plants nutzen DIESELBEN Komponenten (PlantList, PlantEntry, …).
// Unterschiedlich sind nur die Daten und die Beschriftungen:
// - "level": die farbige Markierung pro Pflanze (Evidenz bzw. Giftigkeit), auch zum Sortieren
// - "tags":  die Schlagwörter pro Pflanze (Anwendungsgebiete bzw. giftige Pflanzenteile), zum Filtern
// Jede Seite wandelt ihre Daten in ListPlant um und wählt mit "variant" und "lang" die Beschriftungen.

import { APPLICATION_AREAS } from "@/lib/application-areas";
import { EVIDENCE_LEVELS } from "@/lib/evidence";
import type { PlantName, Source } from "@/lib/plant";
import type { Locale } from "@/lib/i18n";
import { TOXIC_PARTS, TOXICITY_LEVELS } from "@/lib/toxicity";

/** Ein Listeneintrag – gleiches Format für beide Seiten */
export type ListPlant = {
  id: string;
  title: string;
  scientificTitle: string;
  /** Haupttext des Eintrags (Anwendung bzw. Giftwirkung) */
  text: string;
  picture: string | null;
  pictureSource: string | null;
  pictureCredit: string | null;
  sources: Source[];
  /** Schlüssel aus "levels" der Variante – null, wenn nicht bewertet */
  level: string | null;
  /** Schlagwörter aus "tags" der Variante */
  tags: string[];
  /** Weitere Angaben als "Bezeichnung: Wert"-Zeilen unter dem Text (z. B. Wirkstoffe) */
  details?: { label: string; value: string }[];
  otherSpecies: PlantName[];
};

type Level = { label: string; className: string };

export type PlantListConfig = {
  /** Mögliche Markierungen, von "am besten/giftigsten" bis "am wenigsten" (= Sortierreihenfolge) */
  levels: Record<string, Level>;
  /** Filterfelder in dieser Reihenfolge – die deutschen Namen sind zugleich die Schlüssel */
  tags: readonly string[];
  /** Anzeigename je Filterfeld in der jeweiligen Sprache (Schlüssel = deutscher Name) */
  tagLabels: Record<string, string>;
  /** Beschriftung des Felds "alle" im Filter */
  allTagsLabel: string;
  /** Vorlesetext (Screenreader) für die Filtergruppe und die Schlagwörter im Eintrag */
  filterAriaLabel: string;
  tagsAriaLabel: string;
  /** Für die Meldung "Keine Pflanze gefunden mit dem Anwendungsgebiet …" */
  tagSingular: string;
  tagPlural: string;
  /** Sortieroptionen nach "level" */
  sortLevelFirst: string;
  sortLevelLast: string;
  /** Text, wenn ein Eintrag keinen Haupttext hat */
  emptyText: string;
};

const MEDICINAL_TAGS = APPLICATION_AREAS.map((area) => area.label);

/** Englische Namen der Anwendungsgebiete und giftigen Pflanzenteile */
const TAGS_EN: Record<string, string> = {
  "Verdauung & Magen": "Digestion & Stomach",
  "Atemwege & Erkältung": "Respiratory & Colds",
  Fieber: "Fever",
  "Kopfschmerzen & Migräne": "Headache & Migraine",
  "Rheuma, Gelenke & Schmerzen": "Rheumatism, Joints & Pain",
  "Haut & Wunden": "Skin & Wounds",
  "Entzündungen & Infektionen": "Inflammation & Infections",
  "Harnwege & Nieren": "Urinary Tract & Kidneys",
  "Herz & Kreislauf": "Heart & Circulation",
  "Leber & Galle": "Liver & Gallbladder",
  "Nerven, Schlaf & Psyche": "Nerves, Sleep & Mood",
  Krämpfe: "Cramps",
  Frauenheilkunde: "Women's Health",
  "Mund & Rachen": "Mouth & Throat",
  Diabetes: "Diabetes",
  "Ganze Pflanze": "Whole plant",
  "Wurzel & Knolle": "Root & Tuber",
  "Blätter & Stängel": "Leaves & Stems",
  Blüten: "Flowers",
  "Früchte & Beeren": "Fruits & Berries",
  Samen: "Seeds",
  "Rinde & Holz": "Bark & Wood",
  Pflanzensaft: "Sap",
};

const EVIDENCE_EN: Record<string, string> = {
  belegt: "Efficacy supported by studies",
  traditionell: "Officially recognised traditional use",
  volksmedizin: "Folk medicine, not proven",
  keine: "No recommended use",
};

const TOXICITY_EN: Record<string, string> = {
  "sehr-giftig": "Highly toxic",
  giftig: "Toxic",
  "gering-giftig": "Mildly toxic",
};

/** Gleiche Stufen und Farben, nur mit übersetzten Beschriftungen */
function translateLevels(levels: Record<string, Level>, labels: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(levels).map(([key, level]) => [key, { ...level, label: labels[key] ?? level.label }]),
  );
}

const identity = (tags: readonly string[]) => Object.fromEntries(tags.map((tag) => [tag, tag]));

export const PLANT_LIST_CONFIGS = {
  de: {
    medicinal: {
      levels: EVIDENCE_LEVELS,
      tags: MEDICINAL_TAGS,
      tagLabels: identity(MEDICINAL_TAGS),
      allTagsLabel: "Alle Anwendungsgebiete",
      filterAriaLabel: "Nach Anwendungsgebiet filtern",
      tagsAriaLabel: "Anwendungsgebiete",
      tagSingular: "dem Anwendungsgebiet",
      tagPlural: "den Anwendungsgebieten",
      sortLevelFirst: "Am besten belegt zuerst",
      sortLevelLast: "Am wenigsten belegt zuerst",
      emptyText: "Keine Angaben zur Anwendung gefunden.",
    },
    poisonous: {
      levels: TOXICITY_LEVELS,
      tags: TOXIC_PARTS,
      tagLabels: identity(TOXIC_PARTS),
      allTagsLabel: "Alle Pflanzenteile",
      filterAriaLabel: "Nach giftigem Pflanzenteil filtern",
      tagsAriaLabel: "Giftige Pflanzenteile",
      tagSingular: "dem giftigen Pflanzenteil",
      tagPlural: "den giftigen Pflanzenteilen",
      sortLevelFirst: "Giftigste zuerst",
      sortLevelLast: "Am wenigsten giftig zuerst",
      emptyText: "Keine Angaben zur Giftwirkung gefunden.",
    },
  },
  en: {
    medicinal: {
      levels: translateLevels(EVIDENCE_LEVELS, EVIDENCE_EN),
      tags: MEDICINAL_TAGS,
      tagLabels: TAGS_EN,
      allTagsLabel: "All areas of use",
      filterAriaLabel: "Filter by area of use",
      tagsAriaLabel: "Areas of use",
      tagSingular: "the area of use",
      tagPlural: "the areas of use",
      sortLevelFirst: "Best supported first",
      sortLevelLast: "Least supported first",
      emptyText: "No information on use found.",
    },
    poisonous: {
      levels: translateLevels(TOXICITY_LEVELS, TOXICITY_EN),
      tags: TOXIC_PARTS,
      tagLabels: TAGS_EN,
      allTagsLabel: "All plant parts",
      filterAriaLabel: "Filter by poisonous plant part",
      tagsAriaLabel: "Poisonous plant parts",
      tagSingular: "the poisonous plant part",
      tagPlural: "the poisonous plant parts",
      sortLevelFirst: "Most toxic first",
      sortLevelLast: "Least toxic first",
      emptyText: "No information on toxicity found.",
    },
  },
} satisfies Record<Locale, Record<string, PlantListConfig>>;

export type PlantListVariant = keyof (typeof PLANT_LIST_CONFIGS)["de"];

/** 0 = erste Stufe (am besten belegt bzw. am giftigsten); ohne Bewertung ganz ans Ende */
export function levelRank(config: PlantListConfig, level: string | null): number {
  const order = Object.keys(config.levels);
  const index = level ? order.indexOf(level) : -1;
  return index === -1 ? order.length : index;
}
