// components/TagFilter.tsx — klickbare Filterfelder (Anwendungsgebiete bzw. giftige Pflanzenteile)
"use client";

import type { PlantListConfig } from "@/lib/plant-list";

// Gemeinsames Aussehen der Felder; ausgewählte Felder sind in der Seitenfarbe gefüllt
// (--accent: auf Medicinal Plants Pastellgrün, auf Poisonous Plants Lila – siehe globals.css)
const BASE =
  "rounded-full border px-3 py-1 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40";
const ACTIVE = "border-accent bg-accent text-foreground";
const INACTIVE =
  "border-black/[.15] hover:border-accent hover:bg-accent/30 dark:border-white/[.2] dark:hover:border-accent";

export default function TagFilter({
  config,
  selected,
  onToggle,
  onClear,
  counts,
  total,
}: {
  /** Welche Felder es gibt und wie sie beschriftet sind */
  config: PlantListConfig;
  /** Gewählte Felder – leer bedeutet: kein Filter */
  selected: string[];
  /** Ein Feld an- oder abwählen */
  onToggle: (tag: string) => void;
  /** Alle Felder abwählen ("Alle …") */
  onClear: () => void;
  /** Wie viele Pflanzen man sähe, wenn dieses Feld (zusätzlich) gewählt wäre */
  counts: Map<string, number>;
  /** Wie viele Pflanzen man ohne Filter sieht */
  total: number;
}) {
  return (
    <div role="group" aria-label={config.filterAriaLabel} className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={onClear}
        aria-pressed={selected.length === 0}
        className={`${BASE} ${selected.length === 0 ? ACTIVE : INACTIVE}`}
      >
        {config.allTagsLabel} ({total})
      </button>

      {config.tags.map((tag) => {
        const isSelected = selected.includes(tag);
        const count = counts.get(tag) ?? 0;
        return (
          <button
            key={tag}
            type="button"
            onClick={() => onToggle(tag)}
            aria-pressed={isSelected}
            // Ein Feld, das zusammen mit der bisherigen Auswahl nichts mehr findet, ist ausgegraut
            disabled={!isSelected && count === 0}
            className={`${BASE} ${isSelected ? ACTIVE : INACTIVE}`}
          >
            {config.tagLabels[tag] ?? tag} ({count})
          </button>
        );
      })}
    </div>
  );
}
