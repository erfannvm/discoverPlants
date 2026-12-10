// components/SearchBar.tsx
"use client"; // ← Diese Zeile macht es zur Client Component!

import { useState } from "react";

export default function SearchBar({ onSearch }: { onSearch: (term: string) => void }) {
  const [term, setTerm] = useState("");

  return (
    <input
      type="search"
      value={term}
      onChange={(e) => {
        setTerm(e.target.value);
        onSearch(e.target.value);
      }}
      placeholder="Pflanze suchen …"
      aria-label="Pflanzen durchsuchen"
      className="w-full rounded-lg border border-black/[.15] bg-white/60 px-4 py-2 outline-none focus:border-foreground dark:border-white/[.2] dark:bg-black/20"
    />
  );
}
