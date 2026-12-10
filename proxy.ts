// proxy.ts — läuft vor jeder Anfrage (früher "middleware").
// Adressen ohne Sprache (z. B. "/" oder "/about") werden auf Deutsch (/de/…) weitergeleitet,
// weil Deutsch die Standardsprache ist. Englisch wählt man über die Flagge im Header (/en/…).
import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LOCALE, LOCALES } from "@/lib/i18n";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasLocale = LOCALES.some(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`),
  );
  if (hasLocale) return;

  request.nextUrl.pathname = `/${DEFAULT_LOCALE}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(request.nextUrl);
}

export const config = {
  // Nicht für interne Next.js-Dateien und nicht für Dateien mit Endung (Bilder, favicon.ico …)
  matcher: ["/((?!_next|.*\\..*).*)"],
};
