import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Courier_Prime } from "next/font/google";
import "../globals.css";
import { hasLocale, LOCALES } from "@/lib/i18n";
import { LanguageSwitcher } from "./language-switcher";
import { NavLinks } from "./nav-links";

const courierPrime = Courier_Prime({
  variable: "--font-courier-prime",
  weight: ["400", "700"],
  subsets: ["latin"],
});

// Beide Sprachen werden beim Build als statische Seiten erzeugt (/de/… und /en/…)
export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

const SITE = {
  de: { title: "Pflanzen entdecken", description: "Interaktive Listen mit Heilpflanzen und Giftpflanzen" },
  en: { title: "Discover Plants", description: "Interactive lists of medicinal and poisonous plants" },
};

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  const site = SITE[hasLocale(lang) ? lang : "de"];
  // %s: Seitentitel, z. B. "Heilpflanzen | Pflanzen entdecken"
  return { title: { default: site.title, template: `%s | ${site.title}` }, description: site.description };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound(); // z. B. /fr → 404

  return (
    <html
      lang={lang}
      className={`${courierPrime.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* sticky top-0: Die Navigation bleibt beim Scrollen oben stehen. Die feste Höhe
            (--header-height in globals.css) brauchen andere sticky-Leisten, um darunter anzudocken. */}
        <header className="sticky top-0 z-20 h-[var(--header-height)] border-b border-black/[.08] bg-background dark:border-white/[.145]">
          <div className="mx-auto flex h-full w-full max-w-3xl items-center px-2 sm:px-4">
            <NavLinks lang={lang} />
            {/* Flagge oben rechts: Sprache wechseln */}
            <LanguageSwitcher lang={lang} />
          </div>
        </header>
        {children}
        {/* mt-auto schiebt den Footer auch bei kurzen Seiten ganz nach unten */}
        <footer className="mt-auto border-t border-black/[.08] dark:border-white/[.145]">
          <div className="mx-auto w-full max-w-3xl px-4 py-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
            © {new Date().getFullYear()} Erfan
          </div>
        </footer>
      </body>
    </html>
  );
}
