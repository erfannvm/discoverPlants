// lib/application-areas.ts — die Anwendungsgebiete für den Filter (z. B. "Verdauung & Magen").
//
// Normalerweise stehen die Gebiete schon von Hand geprüft in den Daten (plant.areas, aus
// data/medicinal-plants-curated.json). Die Stichwortsuche unten ist nur der Ersatz für
// Pflanzen, deren Text (noch) nicht geprüft wurde.
//
// So funktioniert's: Für jedes Gebiet gibt es eine Liste von Wortanfängen. Kommt einer
// davon im Text vor, gehört die Pflanze zu diesem Gebiet. "blähung" trifft also auch
// "Blähungen", "schmerz" auch "Bauchschmerzen".
// Wörter mit "^" am Anfang zählen nur am Wortanfang: "^haut" trifft "Hautkrankheiten",
// aber nicht "Mundschleimhaut" – und "^mund" nicht "Vormund".
//
// Grenzen: Das ist eine Stichwortsuche, keine Textanalyse. Ein Satz wie "gegen Fieber ist
// keine Wirkung belegt" ordnet die Pflanze trotzdem dem Gebiet "Fieber" zu.
// Neue Gebiete oder Stichwörter kannst du einfach unten ergänzen.

import type { Plant } from "@/lib/plant";

export const APPLICATION_AREAS = [
  {
    label: "Verdauung & Magen",
    keywords: [
      "verdauung", "magen", "darm", "blähung", "durchfall", "verstopfung", "abführ",
      "übelkeit", "erbrechen", "appetit", "völlegefühl", "karminativ", "bauchschmerz",
      "sodbrennen", "obstipation", "diarrh",
    ],
  },
  {
    label: "Atemwege & Erkältung",
    keywords: [
      "husten", "erkältung", "bronch", "atemweg", "heiserkeit", "asthma", "schleimlösend",
      "^lunge", "schnupfen", "katarrh", "grippe", "^hals", "keuchhusten",
    ],
  },
  { label: "Fieber", keywords: ["fieber"] },
  { label: "Kopfschmerzen & Migräne", keywords: ["kopfschmerz", "migräne"] },
  {
    label: "Rheuma, Gelenke & Schmerzen",
    keywords: [
      "rheuma", "rheumat", "gicht", "gelenk", "arthr", "schmerzlinder", "schmerzstillend",
      "neuralgi", "ischias", "prellung", "verstauchung",
    ],
  },
  {
    label: "Haut & Wunden",
    keywords: [
      "wunde", "wundheil", "wundbehandlung", "^haut", "ekzem", "geschwür", "verbrennung",
      "insektenstich", "furunkel", "akne", "schuppenflechte", "psoriasis", "ausschlag",
    ],
  },
  {
    label: "Entzündungen & Infektionen",
    keywords: ["entzündung", "antibakteri", "antisept", "infekt", "antivir", "antimikrob"],
  },
  {
    label: "Harnwege & Nieren",
    keywords: ["harn", "^niere", "^blase", "diuret", "wassersucht", "blasen-", "nierenstein"],
  },
  {
    label: "Herz & Kreislauf",
    keywords: [
      "^herz", "kreislauf", "blutdruck", "durchblutung", "venen", "krampfader",
      "hämorrhoid", "arterioskler",
    ],
  },
  { label: "Leber & Galle", keywords: ["^leber", "galle", "gelbsucht"] },
  {
    label: "Nerven, Schlaf & Psyche",
    keywords: [
      "schlaf", "unruhe", "nervös", "beruhig", "depress", "angst", "stress", "erschöpfung",
    ],
  },
  { label: "Krämpfe", keywords: ["krampf", "spasm"] },
  {
    label: "Frauenheilkunde",
    keywords: ["menstruation", "wechseljahr", "regelblutung", "^geburt", "menstru", "gebärmutter"],
  },
  { label: "Mund & Rachen", keywords: ["^mund", "zahnfleisch", "rachen", "^zahn", "mandel"] },
  { label: "Diabetes", keywords: ["diabetes", "blutzucker"] },
] as const;

export type ApplicationArea = (typeof APPLICATION_AREAS)[number]["label"];

// Aus den Stichwörtern einen regulären Ausdruck pro Gebiet bauen (einmal beim Laden).
// "^wort" → nur am Wortanfang. \b funktioniert in JavaScript nicht mit Umlauten,
// deshalb prüfen wir "davor steht kein Buchstabe" mit (?<!\p{L}).
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const MATCHERS = APPLICATION_AREAS.map(({ label, keywords }) => ({
  label,
  pattern: new RegExp(
    keywords
      .map((k) => (k.startsWith("^") ? `(?<!\\p{L})${escape(k.slice(1))}` : escape(k)))
      .join("|"),
    "iu",
  ),
}));

/** Alle Anwendungsgebiete, deren Stichwörter im Text vorkommen */
export function getApplicationAreas(useCase: string): ApplicationArea[] {
  return MATCHERS.filter(({ pattern }) => pattern.test(useCase)).map(({ label }) => label);
}

/** Eine Pflanze plus ihre Anwendungsgebiete – so bekommt PlantList die Daten vom Server */
/** Prüft, ob ein Text aus den Daten einer der Gebietsnamen oben ist */
export function isApplicationArea(label: string): label is ApplicationArea {
  return APPLICATION_AREAS.some((area) => area.label === label);
}

/** Geprüfte Gebiete aus den Daten – oder, wenn der Text nicht geprüft ist, die Stichwortsuche */
export function areasOf(plant: Plant): ApplicationArea[] {
  return plant.evidence ? plant.areas.filter(isApplicationArea) : getApplicationAreas(plant.useCase);
}

export type PlantWithAreas = Omit<Plant, "areas"> & { areas: ApplicationArea[] };
