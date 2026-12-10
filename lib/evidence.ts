// lib/evidence.ts — wie gut die Anwendung einer Heilpflanze belegt ist.
// Der Wert steht pro Pflanze in data/medicinal-plants-curated.json ("evidence").
//
// Grundlage ist vor allem die Bewertung der Europäischen Arzneimittel-Agentur (EMA/HMPC):
// - "belegt":       "well-established use" – Wirksamkeit durch Studien belegt
//                   (oder ein auf Studien gestütztes zugelassenes Arzneimittel)
// - "traditionell": "traditional use" – seit mindestens 30 Jahren angewendet und plausibel,
//                   aber nicht durch ausreichende Studien belegt
// - "volksmedizin": nur Volks- oder Erfahrungsmedizin, keine behördliche Anerkennung
// - "keine":        heute keine empfohlene Anwendung (z. B. giftig oder nur historisch)

export const EVIDENCE_LEVELS = {
  belegt: {
    label: "Wirksamkeit durch Studien belegt",
    className: "border-emerald-700 text-emerald-800",
  },
  traditionell: {
    label: "Behördlich anerkannte traditionelle Anwendung",
    className: "border-sky-700 text-sky-800",
  },
  volksmedizin: {
    label: "Volks- oder Erfahrungsmedizin, nicht belegt",
    className: "border-amber-700 text-amber-800",
  },
  keine: {
    label: "Keine empfohlene Anwendung",
    className: "border-red-700 text-red-800",
  },
} as const;

export type Evidence = keyof typeof EVIDENCE_LEVELS;

// Die Reihenfolge oben (belegt → keine) ist zugleich die Sortierreihenfolge (lib/plant-list.ts).
