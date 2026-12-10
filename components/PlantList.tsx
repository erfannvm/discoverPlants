// components/PlantList.tsx
"use client"; // Hier lebt der State für Suche, Filter und Sortierung

// Wird von Medicinal Plants UND Poisonous Plants genutzt: "variant" und "lang" wählen die
// Beschriftungen, Filterfelder und Markierungen aus lib/plant-list.ts und lib/i18n.ts.

import { useState } from "react";
import { LIST_TEXT, type Locale } from "@/lib/i18n";
import {
  levelRank,
  PLANT_LIST_CONFIGS,
  type ListPlant,
  type PlantListConfig,
  type PlantListVariant,
} from "@/lib/plant-list";
import TagFilter from "@/components/TagFilter";
import PlantEntry from "@/components/PlantEntry";
import SearchBar from "@/components/SearchBar";
import SortSelect, { type SortOrder } from "@/components/SortSelect";

// Überschrift eines Eintrags: Trivialname, sonst botanischer Name
const displayName = (plant: ListPlant) => plant.title || plant.scientificTitle;

// Hat die Pflanze ALLE gewählten Schlagwörter? (Mehrfachauswahl = "und", nicht "oder")
const hasAllTags = (plant: ListPlant, tags: string[]) =>
  tags.every((tag) => plant.tags.includes(tag));

export default function PlantList({
  plants,
  variant,
  lang,
}: {
  plants: ListPlant[];
  /** Sprache der Seite ("de" oder "en") */
  lang: Locale;
  /** "medicinal" oder "poisonous" – ein Text, keine Funktion: Props vom Server müssen übertragbar sein */
  variant: PlantListVariant;
}) {
  const config: PlantListConfig = PLANT_LIST_CONFIGS[lang][variant];
  const t = LIST_TEXT[lang];
  const [term, setTerm] = useState("");
  const [order, setOrder] = useState<SortOrder>("asc");
  const [selectedAreas, setSelectedAreas] = useState<string[]>([]);

  const query = term.trim().toLowerCase();

  // Suche in Trivialname, botanischem Name und den zusammengefassten Arten
  const searched = plants.filter((plant) => {
    if (!query) return true;
    const names = [plant, ...plant.otherSpecies].flatMap((p) => [p.title, p.scientificTitle]);
    return names.some((name) => name.toLowerCase().includes(query));
  });

  // Zahl in Klammern hinter jedem Feld: so viele Einträge sähe man nach dem Klick
  // (Suchbegriff + bisherige Auswahl + dieses Feld)
  const counts = new Map<string, number>();
  for (const tag of config.tags) {
    const tags = selectedAreas.includes(tag) ? selectedAreas : [...selectedAreas, tag];
    counts.set(tag, searched.filter((plant) => hasAllTags(plant, tags)).length);
  }

  const visible = searched
    .filter((plant) => hasAllTags(plant, selectedAreas))
    .sort((a, b) => {
      // localeCompare mit "de" sortiert Umlaute richtig (Ä bei A, nicht hinter Z)
      const byName = displayName(a).localeCompare(displayName(b), lang);
      const byLevel = levelRank(config, a.level) - levelRank(config, b.level);
      switch (order) {
        case "asc":
          return byName;
        case "desc":
          return -byName;
        // Bei gleicher Stufe alphabetisch
        case "level-first":
          return byLevel || byName;
        case "level-last":
          return -byLevel || byName;
      }
    });

  const toggleArea = (area: string) =>
    setSelectedAreas((current) =>
      current.includes(area) ? current.filter((a) => a !== area) : [...current, area],
    );

  return (
    <>
      {/* sticky: Suche, Sortierung und Trefferzahl bleiben beim Scrollen oben stehen –
          direkt unter der Navigationsleiste (top = deren Höhe).
          Die Gebietsfelder darunter scrollen mit – sonst würden sie (vor allem auf dem
          Handy) einen großen Teil des Bildschirms verdecken. */}
      <div className="sticky top-[var(--header-height)] z-10 -mx-4 mt-8 bg-background px-4 py-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <SearchBar onSearch={setTerm} text={t} />
          <SortSelect config={config} value={order} onChange={setOrder} text={t} />
        </div>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          {t.count(visible.length, plants.length)}
        </p>
      </div>

      <div className="mt-2">
        <TagFilter
          config={config}
          selected={selectedAreas}
          onToggle={toggleArea}
          onClear={() => setSelectedAreas([])}
          counts={counts}
          total={searched.length}
        />
      </div>

      {visible.length === 0 ? (
        <p className="mt-12 text-lg text-zinc-600 dark:text-zinc-400">
          {t.notFound}
          {term && t.notFoundFor(term)}
          {selectedAreas.length > 0 && (
            <>
              {" "}
              {t.with} {selectedAreas.length === 1 ? config.tagSingular : config.tagPlural}{" "}
              {selectedAreas.map((area) => t.quote(config.tagLabels[area] ?? area)).join(t.and)}
            </>
          )}
          .
        </p>
      ) : (
        <ul className="mt-12 divide-y divide-accent">
          {visible.map((plant, index) => (
            <PlantEntry
              key={plant.id}
              plant={plant}
              config={config}
              text={t}
              // 1., 3., 5. … Eintrag: Text links, Bild rechts – dazwischen umgekehrt
              pictureRight={index % 2 === 0}
            />
          ))}
        </ul>
      )}
    </>
  );
}
