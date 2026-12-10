// app/[lang]/page.tsx — Startseite (Server Component): kurzes Intro und je ein Eintrag pro Pflanzenliste.
import { readFile } from "node:fs/promises";
import path from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hasLocale, NAV } from "@/lib/i18n";

// Zählt die Einträge einer Datendatei, damit die Zahlen auf der Startseite immer stimmen
async function countEntries(file: string): Promise<number> {
  try {
    const json = await readFile(path.join(process.cwd(), "data", file), "utf-8");
    return (JSON.parse(json) as unknown[]).length;
  } catch {
    return 0;
  }
}

type Collection = {
  href: string;
  title: string;
  text: string;
  count: number;
  countLabel: string;
  image: string;
  imageAlt: string;
  /** Akzentfarbe des Eintrags – gleiche Farbe wie auf der jeweiligen Seite */
  accentClass: string;
};

function CollectionEntry({
  entry,
  pictureRight,
  toList,
}: {
  entry: Collection;
  pictureRight: boolean;
  toList: string;
}) {
  return (
    <li className={entry.accentClass}>
      <Link
        href={entry.href}
        // Die Bildspalte ist immer 2/5 breit – steht das Bild rechts, werden die Spalten getauscht
        className={`group grid items-center gap-8 py-10 ${
          pictureRight
            ? "md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
            : "md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
        }`}
      >
        {/* Bild mit versetztem Viereck dahinter, wie bei den Pflanzeneinträgen */}
        <div className={pictureRight ? "md:order-2" : ""}>
          <div className="relative transition-transform duration-300 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100">
            <div
              aria-hidden
              className={`absolute inset-0 -translate-y-3 rounded-md bg-accent ${
                pictureRight ? "translate-x-3" : "-translate-x-3"
              }`}
            />
            {/* eslint-disable-next-line @next/next/no-img-element -- Bilder liegen schon als fertige WebP-Fassungen vor */}
            <img
              src={`${entry.image}.webp`}
              srcSet={`${entry.image}-360.webp 360w, ${entry.image}.webp 500w`}
              sizes="(min-width: 768px) min(40vw, 345px), calc(100vw - 2rem)"
              alt={entry.imageAlt}
              width={500}
              height={375}
              className="relative aspect-[4/3] w-full rounded-md object-cover"
            />
          </div>
        </div>

        <div>
          <h2 className="text-2xl font-semibold tracking-tight underline-offset-4 group-hover:underline">
            {entry.title}
          </h2>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            {entry.count} {entry.countLabel}
          </p>
          <p className="mt-4 leading-7">{entry.text}</p>
          <span className="mt-5 inline-block rounded-full border border-accent bg-accent px-4 py-1.5 text-sm font-medium">
            {toList}
          </span>
        </div>
      </Link>
    </li>
  );
}

const TEXT = {
  de: {
    heading: "Pflanzen entdecken",
    intro:
      "Willkommen! Diese Website sammelt Heilpflanzen und Giftpflanzen in zwei interaktiven Listen. Du kannst nach Namen suchen, nach Anwendungsgebiet oder giftigem Pflanzenteil filtern und die Einträge sortieren. Die Daten stammen aus Wikipedia und wurden ergänzt, geprüft und mit Quellen versehen.",
    aboutBefore: "Wie das Projekt entstanden ist,",
    aboutLinkBefore: "erfährst du auf der Seite",
    aboutLink: "Über uns",
    toList: "Zur Liste →",
    photo: "Foto",
    medicinal: {
      text: "Heilpflanzen mit ihren Anwendungsgebieten, sachlich beschrieben und mit Quellen belegt. Eine Markierung zeigt, wie gut die Wirkung belegt ist – von behördlich anerkannt bis nicht belegt.",
      countLabel: "Heilpflanzen",
      imageAlt: "Echter Lavendel",
    },
    poisonous: {
      text: "Giftpflanzen mit ihren giftigen Pflanzenteilen, Wirkstoffen und den Folgen einer Vergiftung. Sortierbar nach Giftigkeit und filterbar nach Pflanzenteil.",
      countLabel: "Giftpflanzen",
      imageAlt: "Tollkirsche",
    },
  },
  en: {
    heading: "Discover Plants",
    intro:
      "Welcome! This website collects medicinal and poisonous plants in two interactive lists. You can search by name, filter by area of use or poisonous plant part, and sort the entries. The data comes from Wikipedia and has been extended, checked and provided with sources.",
    aboutBefore: "To find out how the project came about,",
    aboutLinkBefore: "visit the",
    aboutLink: "About page",
    toList: "View list →",
    photo: "Photo",
    medicinal: {
      text: "Medicinal plants and their areas of use, described factually and backed by sources. A label shows how well the effect is supported – from officially recognised to not proven.",
      countLabel: "medicinal plants",
      imageAlt: "True lavender",
    },
    poisonous: {
      text: "Poisonous plants with their poisonous parts, active substances and the effects of poisoning. Sortable by toxicity and filterable by plant part.",
      countLabel: "poisonous plants",
      imageAlt: "Deadly nightshade",
    },
  },
};

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = TEXT[lang];
  const nav = NAV[lang];

  const [medicinalCount, poisonousCount] = await Promise.all([
    countEntries("medicinal-plants.json"),
    countEntries("poisonous-plants.json"),
  ]);

  const collections: Collection[] = [
    {
      href: `/${lang}/medicinal-plants`,
      title: nav.medicinal,
      text: t.medicinal.text,
      count: medicinalCount,
      countLabel: t.medicinal.countLabel,
      image: "/images/plants/lavandula-angustifolia",
      imageAlt: `${t.photo}: ${t.medicinal.imageAlt}`,
      accentClass: "",
    },
    {
      href: `/${lang}/poisonous-plants`,
      title: nav.poisonous,
      text: t.poisonous.text,
      count: poisonousCount,
      countLabel: t.poisonous.countLabel,
      image: "/images/poisonous/atropa-belladonna",
      imageAlt: `${t.photo}: ${t.poisonous.imageAlt}`,
      accentClass: "[--accent:var(--poisonous)]",
    },
  ];

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t.heading}</h1>
      <p className="mt-6 max-w-2xl text-lg leading-8 text-zinc-600 dark:text-zinc-400">{t.intro}</p>
      <p className="mt-4 max-w-2xl text-lg leading-8 text-zinc-600 dark:text-zinc-400">
        {t.aboutBefore}
        <br />
        {t.aboutLinkBefore}{" "}
        <Link href={`/${lang}/about`} className="underline underline-offset-4">
          {t.aboutLink}
        </Link>
        .
      </p>

      <ul className="mt-12 divide-y divide-black/[.08] dark:divide-white/[.145]">
        {collections.map((entry, index) => (
          <CollectionEntry
            key={entry.href}
            entry={entry}
            pictureRight={index % 2 === 1}
            toList={t.toList}
          />
        ))}
      </ul>
    </main>
  );
}
