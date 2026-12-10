// components/SearchBar.tsx
"use client"; // ← Diese Zeile macht es zur Client Component!

import { useState } from "react";
import type { ListText } from "@/lib/i18n";

export default function SearchBar({
  onSearch,
  text,
}: {
  onSearch: (term: string) => void;
  text: ListText;
}) {
  const [term, setTerm] = useState("");

  return (
    <input
      type="search"
      value={term}
      onChange={(e) => {
        setTerm(e.target.value);
        onSearch(e.target.value);
      }}
      placeholder={text.searchPlaceholder}
      aria-label={text.searchLabel}
      className="w-full rounded-lg border border-black/[.15] bg-white/60 px-4 py-2 outline-none focus:border-accent focus:ring-2 focus:ring-accent/60 dark:border-white/[.2] dark:bg-black/20"
    />
  );
}
