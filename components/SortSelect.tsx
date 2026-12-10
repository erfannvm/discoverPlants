// components/SortSelect.tsx
"use client";

export type SortOrder = "asc" | "desc" | "evidence-best" | "evidence-worst";

export default function SortSelect({
  value,
  onChange,
}: {
  value: SortOrder;
  onChange: (order: SortOrder) => void;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as SortOrder)}
      aria-label="Sortierung"
      className="rounded-lg border border-black/[.15] bg-white/60 px-4 py-2 outline-none focus:border-foreground dark:border-white/[.2] dark:bg-black/20"
    >
      <option value="asc">A → Z</option>
      <option value="desc">Z → A</option>
      <option value="evidence-best">Am besten belegt zuerst</option>
      <option value="evidence-worst">Am wenigsten belegt zuerst</option>
    </select>
  );
}
