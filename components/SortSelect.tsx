// components/SortSelect.tsx
"use client";

import type { ListText } from "@/lib/i18n";
import type { PlantListConfig } from "@/lib/plant-list";

/** level-first/-last: nach der Markierung (Evidenz bzw. Giftigkeit), siehe lib/plant-list.ts */
export type SortOrder = "asc" | "desc" | "level-first" | "level-last";

export default function SortSelect({
  config,
  value,
  onChange,
  text,
}: {
  config: PlantListConfig;
  text: ListText;
  value: SortOrder;
  onChange: (order: SortOrder) => void;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as SortOrder)}
      aria-label={text.sortLabel}
      className="rounded-lg border border-black/[.15] bg-white/60 px-4 py-2 outline-none focus:border-accent focus:ring-2 focus:ring-accent/60 dark:border-white/[.2] dark:bg-black/20"
    >
      <option value="asc">A → Z</option>
      <option value="desc">Z → A</option>
      <option value="level-first">{config.sortLevelFirst}</option>
      <option value="level-last">{config.sortLevelLast}</option>
    </select>
  );
}
