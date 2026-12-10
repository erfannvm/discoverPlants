"use client";
// Flaggen-Umschalter oben rechts im Header. Die aktuelle Sprache zeigt ihre Flagge;
// ein Klick öffnet die Auswahl, ein Klick auf die andere Flagge wechselt zur gleichen
// Seite in der anderen Sprache (/de/… ↔ /en/…).

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LANGUAGE_NAMES, LOCALES, NAV, switchLocale, type Locale } from "@/lib/i18n";

function FlagDE() {
  return (
    <svg viewBox="0 0 5 3" className="h-full w-full" aria-hidden>
      <rect width="5" height="1" y="0" fill="#000" />
      <rect width="5" height="1" y="1" fill="#DD0000" />
      <rect width="5" height="1" y="2" fill="#FFCE00" />
    </svg>
  );
}

function FlagGB() {
  return (
    <svg viewBox="0 0 60 30" className="h-full w-full" aria-hidden>
      <clipPath id="flag-gb-clip">
        <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
      </clipPath>
      <path d="M0,0 v30 h60 v-30 z" fill="#012169" />
      <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
      <path d="M0,0 L60,30 M60,0 L0,30" clipPath="url(#flag-gb-clip)" stroke="#C8102E" strokeWidth="4" />
      <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
      <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
    </svg>
  );
}

const FLAGS: Record<Locale, () => React.JSX.Element> = { de: FlagDE, en: FlagGB };

function Flag({ locale }: { locale: Locale }) {
  const Icon = FLAGS[locale];
  return (
    <span className="block h-4 w-6 overflow-hidden">
      <Icon />
    </span>
  );
}

export function LanguageSwitcher({ lang }: { lang: Locale }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Klick außerhalb oder Escape schließt die Auswahl
  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative ml-auto shrink-0 sm:pl-2">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`${NAV[lang].language} (${LANGUAGE_NAMES[lang]})`}
        className="flex items-center gap-1.5 rounded-md px-1.5 py-2 transition-colors sm:px-2 hover:bg-black/[.05] dark:hover:bg-white/[.08]"
      >
        <Flag locale={lang} />
      </button>

      {open && (
        <ul
          role="menu"
          className="absolute right-0 mt-1 min-w-36 rounded-md border border-black/[.08] bg-background py-1 shadow-md dark:border-white/[.145]"
        >
          {LOCALES.map((locale) => (
            <li key={locale} role="none">
              <Link
                role="menuitem"
                href={switchLocale(pathname, locale)}
                hrefLang={locale}
                aria-current={locale === lang ? "true" : undefined}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 px-3 py-2 text-sm transition-colors hover:bg-black/[.05] dark:hover:bg-white/[.08] ${
                  locale === lang ? "font-bold" : ""
                }`}
              >
                <Flag locale={locale} />
                {LANGUAGE_NAMES[locale]}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
