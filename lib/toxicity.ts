// lib/toxicity.ts — wie giftig eine Pflanze ist und welche Teile giftig sind.
// Der Wert steht pro Pflanze in data/poisonous-plants.json ("toxicity", "toxicParts").
//
// Die drei Stufen folgen der üblichen Einteilung der Giftinformationszentren:
// - "sehr-giftig":   schon kleine Mengen können lebensgefährlich sein
// - "giftig":        größere Mengen führen zu ernsten Vergiftungen
// - "gering-giftig": meist nur leichte Beschwerden (z. B. Übelkeit, Hautreizung)

export const TOXICITY_LEVELS = {
  "sehr-giftig": {
    label: "Sehr giftig",
    className: "border-red-700 text-red-800",
  },
  giftig: {
    label: "Giftig",
    className: "border-orange-700 text-orange-800",
  },
  "gering-giftig": {
    label: "Gering giftig",
    className: "border-amber-700 text-amber-800",
  },
} as const;

export type Toxicity = keyof typeof TOXICITY_LEVELS;

/** Pflanzenteile, nach denen man auf der Seite filtern kann – in dieser Reihenfolge.
 *  Das Skript scripts/poisonous_plants_to_json.py (Liste TEILE) muss dieselben Namen verwenden. */
export const TOXIC_PARTS = [
  "Ganze Pflanze",
  "Wurzel & Knolle",
  "Blätter & Stängel",
  "Blüten",
  "Früchte & Beeren",
  "Samen",
  "Rinde & Holz",
  "Pflanzensaft",
] as const;

export type ToxicPart = (typeof TOXIC_PARTS)[number];
