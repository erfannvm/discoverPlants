"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV, NAV_SHORT, type Locale } from "@/lib/i18n";

// Farbe des aktiven Reiters: Standard ist schwarz. Eine Seite kann eine eigene Farbe bekommen
// (activeClassName), z. B. Medicinal Plants in Pastellgrün (--accent in globals.css).
const DEFAULT_ACTIVE = "bg-foreground text-background";

// Pfade ohne Sprache – die Sprache (/de oder /en) wird beim Anzeigen davorgesetzt
const links = [
  { path: "", key: "home" },
  { path: "/medicinal-plants", key: "medicinal", activeClassName: "bg-accent text-foreground" },
  { path: "/poisonous-plants", key: "poisonous", activeClassName: "bg-poisonous text-foreground" },
  { path: "/about", key: "about" },
] as const;

export function NavLinks({ lang }: { lang: Locale }) {
  const pathname = usePathname();

  return (
    <nav className="flex min-w-0 gap-0.5 overflow-x-auto sm:gap-1">
      {links.map((link) => {
        const href = `/${lang}${link.path}`;
        const label = NAV[lang][link.key];
        const shortLabel = NAV_SHORT[lang][link.key];
        const activeClassName = "activeClassName" in link ? link.activeClassName : DEFAULT_ACTIVE;
        const isActive = link.path === "" ? pathname === href : pathname.startsWith(href);

        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={`whitespace-nowrap rounded-md px-1.5 py-2 text-xs sm:px-4 sm:text-sm font-medium transition-colors ${
              isActive
                ? activeClassName
                : "text-zinc-600 hover:bg-black/[.05] dark:text-zinc-400 dark:hover:bg-white/[.08]"
            }`}
          >
            {shortLabel ? (
              <>
                <span className="sm:hidden">{shortLabel}</span>
                <span className="hidden sm:inline">{label}</span>
              </>
            ) : (
              label
            )}
          </Link>
        );
      })}
    </nav>
  );
}
