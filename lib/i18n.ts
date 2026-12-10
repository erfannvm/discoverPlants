// lib/i18n.ts — Sprachen der Website und die Texte der Oberfläche.
//
// Jede Seite liegt unter app/[lang]/…, die Sprache steht also in der Adresse:
//   /de/heilpflanzen…  →  lang = "de"   (Standard)
//   /en/…              →  lang = "en"
// proxy.ts leitet Adressen ohne Sprache (z. B. "/") auf /de weiter.
//
// Texte, die auf mehreren Seiten oder in Client Components gebraucht werden (Navigation,
// Suche, Filter, Einträge), stehen hier. Seitentexte (Intros) stehen direkt in der Seite.

export const LOCALES = ["de", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "de";

export const hasLocale = (value: string): value is Locale =>
  (LOCALES as readonly string[]).includes(value);

/** Tauscht die Sprache in einer Adresse aus: ("/de/about", "en") → "/en/about" */
export function switchLocale(pathname: string, locale: Locale): string {
  const [, , ...rest] = pathname.split("/");
  return `/${locale}${rest.length ? `/${rest.join("/")}` : ""}`;
}

export const LANGUAGE_NAMES: Record<Locale, string> = {
  de: "Deutsch",
  en: "English",
};

export const NAV = {
  de: {
    home: "Start",
    medicinal: "Heilpflanzen",
    poisonous: "Giftpflanzen",
    about: "Über uns",
    language: "Sprache wählen",
  },
  en: {
    home: "Home",
    medicinal: "Medicinal Plants",
    poisonous: "Poisonous Plants",
    about: "About",
    language: "Choose language",
  },
} satisfies Record<Locale, Record<string, string>>;

/** Kürzere Reiter-Namen für schmale Bildschirme (Handy), damit alle Reiter neben die Flagge passen */
export const NAV_SHORT: Record<Locale, Partial<Record<keyof (typeof NAV)["de"], string>>> = {
  de: {},
  en: { medicinal: "Medicinal", poisonous: "Poisonous" },
};

/** Texte der Pflanzenliste (Suche, Sortierung, Trefferzahl, Einträge) */
export const LIST_TEXT = {
  de: {
    searchPlaceholder: "Pflanze suchen …",
    searchLabel: "Pflanzen durchsuchen",
    sortLabel: "Sortierung",
    count: (visible: number, total: number) => `${visible} von ${total} Einträgen`,
    notFound: "Keine Pflanze gefunden",
    notFoundFor: (term: string) => ` für „${term}“`,
    with: "mit",
    and: " und ",
    quote: (text: string) => `„${text}“`,
    picture: "Bild",
    photo: "Foto",
    source: "Quelle",
    sources: "Quellen",
    otherSpecies: "Weitere Arten und Formen",
  },
  en: {
    searchPlaceholder: "Search plants …",
    searchLabel: "Search plants",
    sortLabel: "Sort order",
    count: (visible: number, total: number) => `${visible} of ${total} entries`,
    notFound: "No plant found",
    notFoundFor: (term: string) => ` for “${term}”`,
    with: "with",
    and: " and ",
    quote: (text: string) => `“${text}”`,
    picture: "Image",
    photo: "Photo",
    source: "Source",
    sources: "Sources",
    otherSpecies: "Other species and forms",
  },
};

export type ListText = (typeof LIST_TEXT)[Locale];
