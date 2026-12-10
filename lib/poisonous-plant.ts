// lib/poisonous-plant.ts — Datenformat für die Seite "Poisonous Plants".
// So sieht ein Eintrag in data/poisonous-plants.json aus. Die Datei erzeugt
// scripts/poisonous_plants_to_json.py (Funktion als_json) – Feldnamen dort gleich halten.

import type { PlantName, Source } from "@/lib/plant";
import type { ToxicPart, Toxicity } from "@/lib/toxicity";

export type PoisonousPlant = {
  /** Eindeutige ID aus dem botanischen Namen, z. B. "atropa-belladonna" */
  id: string;
  /** Trivialname, z. B. "Schwarze Tollkirsche" */
  title: string;
  /** Botanischer Name, z. B. "Atropa belladonna" */
  scientificTitle: string;
  /** Wie giftig die Pflanze ist (siehe lib/toxicity.ts) – null, wenn nicht geprüft */
  toxicity: Toxicity | null;
  /** Welche Teile giftig sind, eingeordnet in die Filterfelder (siehe lib/toxicity.ts) */
  toxicParts: ToxicPart[];
  /** Giftige Teile im Wortlaut der Liste, z. B. "alle Pflanzenteile, vor allem Beeren" */
  toxicPartsText: string;
  /** Wichtigste Wirkstoffe, z. B. "Atropin (Alkaloid)" */
  toxins: string;
  /** Folgen der Vergiftung, z. B. "Halluzinationen, Tobsucht, Schüttelkrämpfe, Tod" */
  symptoms: string;
  /** Kurzer Hinweissatz (medizinisch oder historisch) aus der Recherche – sonst "" */
  note: string;
  /** Lokaler Pfad zum WebP-Bild (/images/plants/<id>.webp) oder externe Bild-URL – oder null */
  picture: string | null;
  /** Seite des Bildes mit Urheber und Lizenz (z. B. Wikimedia Commons) oder null */
  pictureSource: string | null;
  /** Bildnachweis, wenn das Bild nicht von Wikimedia stammt – sonst null */
  pictureCredit: string | null;
  /** Woher der Text stammt */
  sources: Source[];
  /** Verwandte Arten, die in diesem Eintrag zusammengefasst sind – sonst leer */
  otherSpecies: PlantName[];
};
