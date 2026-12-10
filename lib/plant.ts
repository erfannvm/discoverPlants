// lib/plant.ts — gemeinsamer Typ für die Seiten "Medicinal Plants" und "Poisonous Plants".
// Die Daten erzeugt scripts/medicinal_plants_to_json.py (Funktion als_json):
// Wenn du hier ein Feld umbenennst, musst du es dort ebenfalls ändern.

import type { Evidence } from "@/lib/evidence";

/** Nur die Namen einer Pflanze */
export type PlantName = {
  title: string;
  scientificTitle: string;
};

/** Eine Quelle mit Link, z. B. die EMA-Monographie oder ein Wikipedia-Artikel */
export type Source = {
  label: string;
  url: string;
};

export type Plant = {
  /** Eindeutige ID aus dem botanischen Namen, z. B. "achillea-millefolium" */
  id: string;
  /** Trivialname, z. B. "Gemeine Schafgarbe" – leer, wenn es keinen gibt */
  title: string;
  /** Botanischer (wissenschaftlicher) Name, z. B. "Achillea millefolium" */
  scientificTitle: string;
  /** Anwendung als Heilpflanze – leer, wenn nichts gefunden wurde */
  useCase: string;
  /** Lokaler Pfad zum WebP-Bild (/images/plants/<id>.webp, siehe scripts/download_images.mjs),
   *  vor dem Download die externe Bild-URL – oder null */
  picture: string | null;
  /** Seite des Bildes auf Wikimedia (Urheber und Lizenz) oder null */
  pictureSource: string | null;
  /** Bildnachweis, wenn das Bild NICHT von Wikimedia stammt und Urheber/Lizenz
   *  direkt genannt werden müssen, z. B. "© Faisal Jama, CC BY-NC, via iNaturalist" – sonst null */
  pictureCredit: string | null;
  /** Woher der Anwendungstext stammt – leer, wenn es keinen Text gibt */
  sources: Source[];
  /** Wie gut die Anwendung belegt ist (siehe lib/evidence.ts) – null, wenn nicht geprüft */
  evidence: Evidence | null;
  /** Anwendungsgebiete, von Hand geprüft (siehe lib/application-areas.ts) – leer, wenn keine */
  areas: string[];
  /** Verwandte Arten, die in diesem Eintrag zusammengefasst sind – sonst leer */
  otherSpecies: PlantName[];
};
