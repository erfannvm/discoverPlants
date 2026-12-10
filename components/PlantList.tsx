// components/PlantList.tsx
"use client"; // Hier lebt der State für Suche, Filter und Sortierung

import { useState } from "react";
import type { Plant } from "@/lib/plant";
import {
  APPLICATION_AREAS,
  type ApplicationArea,
  type PlantWithAreas,
} from "@/lib/application-areas";
import { evidenceRank } from "@/lib/evidence";
import AreaFilter from "@/components/AreaFilter";
import PlantEntry from "@/components/PlantEntry";
import SearchBar from "@/components/SearchBar";
import SortSelect, { type SortOrder } from "@/components/SortSelect";

// Überschrift eines Eintrags: Trivialname, sonst botanischer Name
const displayName = (plant: Plant) => plant.title || plant.scientificTitle;

// Hat die Pflanze ALLE gewählten Gebiete? (Mehrfachauswahl = "und", nicht "oder")
const hasAllAreas = (plant: PlantWithAreas, areas: ApplicationArea[]) =>
  areas.every((area) => plant.areas.includes(area));

export default function PlantList({ plants }: { plants: PlantWithAreas[] }) {
  const [term, setTerm] = useState("");
  const [order, setOrder] = useState<SortOrder>("asc");
  const [selectedAreas, setSelectedAreas] = useState<ApplicationArea[]>([]);

  const query = term.trim().toLowerCase();

  // Suche in Trivialname, botanischem Name und den zusammengefassten Arten
  const searched = plants.filter((plant) => {
    if (!query) return true;
    const names = [plant, ...plant.otherSpecies].flatMap((p) => [p.title, p.scientificTitle]);
    return names.some((name) => name.toLowerCase().includes(query));
  });

  // Zahl in Klammern hinter jedem Gebiet: so viele Einträge sähe man nach dem Klick
  // (Suchbegriff + bisherige Auswahl + dieses Gebiet)
  const counts = new Map<ApplicationArea, number>();
  for (const { label } of APPLICATION_AREAS) {
    const areas = selectedAreas.includes(label) ? selectedAreas : [...selectedAreas, label];
    counts.set(label, searched.filter((plant) => hasAllAreas(plant, areas)).length);
  }

  const visible = searched
    .filter((plant) => hasAllAreas(plant, selectedAreas))
    .sort((a, b) => {
      // localeCompare mit "de" sortiert Umlaute richtig (Ä bei A, nicht hinter Z)
      const byName = displayName(a).localeCompare(displayName(b), "de");
      const byEvidence = evidenceRank(a.evidence) - evidenceRank(b.evidence);
      switch (order) {
        case "asc":
          return byName;
        case "desc":
          return -byName;
        // Bei gleicher Evidenzstufe alphabetisch
        case "evidence-best":
          return byEvidence || byName;
        case "evidence-worst":
          return -byEvidence || byName;
      }
    });

  const toggleArea = (area: ApplicationArea) =>
    setSelectedAreas((current) =>
      current.includes(area) ? current.filter((a) => a !== area) : [...current, area],
    );

  return (
    <>
      {/* sticky: Suche, Sortierung und Trefferzahl bleiben beim Scrollen oben stehen.
          Die Gebietsfelder darunter scrollen mit – sonst würden sie (vor allem auf dem
          Handy) einen großen Teil des Bildschirms verdecken. */}
      <div className="sticky top-0 z-10 mt-8 bg-background py-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <SearchBar onSearch={setTerm} />
          <SortSelect value={order} onChange={setOrder} />
        </div>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          {visible.length} von {plants.length} Einträgen
        </p>
      </div>

      <div className="mt-2">
        <AreaFilter
          selected={selectedAreas}
          onToggle={toggleArea}
          onClear={() => setSelectedAreas([])}
          counts={counts}
          total={searched.length}
        />
      </div>

      {visible.length === 0 ? (
        <p className="mt-12 text-lg text-zinc-600 dark:text-zinc-400">
          Keine Pflanze gefunden{term && <> für „{term}“</>}
          {selectedAreas.length > 0 && (
            <>
              {" "}
              mit {selectedAreas.length === 1 ? "dem Anwendungsgebiet" : "den Anwendungsgebieten"}{" "}
              {selectedAreas.map((area) => `„${area}“`).join(" und ")}
            </>
          )}
          .
        </p>
      ) : (
        <ul className="mt-12 divide-y divide-black/[.08] dark:divide-white/[.145]">
          {visible.map((plant, index) => (
            <PlantEntry
              key={plant.id}
              plant={plant}
              areas={plant.areas}
              // 1., 3., 5. … Eintrag: Text links, Bild rechts – dazwischen umgekehrt
              pictureRight={index % 2 === 0}
            />
          ))}
        </ul>
      )}
    </>
  );
}
