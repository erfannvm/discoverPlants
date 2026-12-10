// components/AreaFilter.tsx
"use client";

import { APPLICATION_AREAS, type ApplicationArea } from "@/lib/application-areas";

// Gemeinsames Aussehen der Felder; ausgewählte Felder sind gefüllt (wie der aktive Reiter oben)
const BASE =
  "rounded-full border px-3 py-1 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40";
const ACTIVE = "border-foreground bg-foreground text-background";
const INACTIVE =
  "border-black/[.15] hover:border-foreground dark:border-white/[.2] dark:hover:border-foreground";

export default function AreaFilter({
  selected,
  onToggle,
  onClear,
  counts,
  total,
}: {
  /** Gewählte Gebiete – leer bedeutet: kein Filter */
  selected: ApplicationArea[];
  /** Ein Gebiet an- oder abwählen */
  onToggle: (area: ApplicationArea) => void;
  /** Alle Gebiete abwählen ("Alle Anwendungsgebiete") */
  onClear: () => void;
  /** Wie viele Pflanzen man sähe, wenn dieses Gebiet (zusätzlich) gewählt wäre */
  counts: Map<ApplicationArea, number>;
  /** Wie viele Pflanzen man ohne Gebietsfilter sieht */
  total: number;
}) {
  return (
    <div role="group" aria-label="Nach Anwendungsgebiet filtern" className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={onClear}
        aria-pressed={selected.length === 0}
        className={`${BASE} ${selected.length === 0 ? ACTIVE : INACTIVE}`}
      >
        Alle Anwendungsgebiete ({total})
      </button>

      {APPLICATION_AREAS.map(({ label }) => {
        const isSelected = selected.includes(label);
        const count = counts.get(label) ?? 0;
        return (
          <button
            key={label}
            type="button"
            onClick={() => onToggle(label)}
            aria-pressed={isSelected}
            // Ein Gebiet, das zusammen mit der bisherigen Auswahl nichts mehr findet, ist ausgegraut
            disabled={!isSelected && count === 0}
            className={`${BASE} ${isSelected ? ACTIVE : INACTIVE}`}
          >
            {label} ({count})
          </button>
        );
      })}
    </div>
  );
}
