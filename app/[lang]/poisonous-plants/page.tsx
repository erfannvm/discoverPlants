// app/[lang]/poisonous-plants/page.tsx — Server Component, aufgebaut wie die Heilpflanzen-Seite.
// Gleiche Komponenten (PlantList), nur andere Daten, Beschriftungen (variant="poisonous") und Farbe.
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { PoisonousPlant } from "@/lib/poisonous-plant";
import type { ListPlant } from "@/lib/plant-list";
import PlantList from "@/components/PlantList";
import { hasLocale, NAV, type Locale } from "@/lib/i18n";
import { localize } from "@/lib/translations";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/poisonous-plants">): Promise<Metadata> {
  const { lang } = await params;
  return { title: NAV[hasLocale(lang) ? lang : "de"].poisonous };
}

// Diese Datei erzeugt scripts/poisonous_plants_to_json.py (Format: lib/poisonous-plant.ts),
// die englischen Texte stehen in data/poisonous-plants.en.json (siehe lib/translations.ts)
const DATA_FILE = path.join(process.cwd(), "data", "poisonous-plants.json");

async function getPoisonousPlants(): Promise<PoisonousPlant[]> {
  try {
    const json = await readFile(DATA_FILE, "utf-8");
    return JSON.parse(json) as PoisonousPlant[];
  } catch {
    return []; // Datei fehlt → leere Liste, die Seite zeigt einen Hinweis
  }
}

const TEXT = {
  de: {
    title: "Giftpflanzen",
    noData: "Noch keine Daten vorhanden. Führe zuerst scripts/poisonous_plants_to_json.py aus.",
    intro: (count: number) =>
      `${count} Giftpflanzen aus der Wikipedia-„Liste giftiger Pflanzen“ mit ihren giftigen Pflanzenteilen, Wirkstoffen und den Folgen einer Vergiftung. Die Markierung zeigt, wie giftig eine Pflanze ist.`,
    emergency: "Bei Verdacht auf eine Vergiftung sofort den Giftnotruf oder den Notruf 112 anrufen.",
    parts: "Giftige Teile",
    toxins: "Wichtigste Wirkstoffe",
    symptoms: "Folgen der Vergiftung",
    note: "Hintergrund",
  },
  en: {
    title: "Poisonous Plants",
    noData: "No data yet. Run scripts/poisonous_plants_to_json.py first.",
    intro: (count: number) =>
      `${count} poisonous plants from the German Wikipedia “List of poisonous plants”, with their poisonous parts, active substances and the effects of poisoning. The label shows how toxic a plant is.`,
    emergency:
      "If you suspect poisoning, call a poison control centre or the emergency number (112 in Europe) immediately.",
    parts: "Poisonous parts",
    toxins: "Main active substances",
    symptoms: "Effects of poisoning",
    note: "Background",
  },
};

// Giftpflanze → gemeinsames Listenformat (lib/plant-list.ts).
// Statt eines Fließtexts zeigt der Eintrag die drei Angaben der Liste und den Hinweissatz
// aus der Recherche als eigene Zeilen; leere Angaben werden weggelassen.
function toListPlant(
  { toxicity, toxicParts, toxicPartsText, toxins, symptoms, note, ...plant }: PoisonousPlant,
  lang: Locale,
): ListPlant {
  const t = TEXT[lang];
  const details = [
    { label: t.parts, value: toxicPartsText },
    { label: t.toxins, value: toxins },
    { label: t.symptoms, value: symptoms },
    { label: t.note, value: note },
  ].filter((detail) => detail.value);
  return { ...plant, text: "", level: toxicity, tags: toxicParts, details };
}

export default async function PoisonousPlantsPage({
  params,
}: PageProps<"/[lang]/poisonous-plants">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = TEXT[lang];

  const plants = await localize(await getPoisonousPlants(), lang, "poisonous-plants.en.json");

  return (
    // [--accent:var(--poisonous)]: Auf dieser Seite ist die Akzentfarbe Lila statt Pastellgrün.
    // Alle Komponenten nutzen bg-accent, border-accent … und färben sich dadurch automatisch um.
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-16 [--accent:var(--poisonous)]">
      <h1 className="text-3xl font-semibold tracking-tight">{t.title}</h1>

      {plants.length === 0 ? (
        <p className="mt-4 text-lg text-zinc-600 dark:text-zinc-400">{t.noData}</p>
      ) : (
        <>
          <p className="mt-4 text-zinc-600 dark:text-zinc-400">{t.intro(plants.length)}</p>
          <p className="mt-4 text-zinc-600 dark:text-zinc-400">{t.emergency}</p>

          <PlantList
            plants={plants.map((plant) => toListPlant(plant, lang))}
            variant="poisonous"
            lang={lang}
          />
        </>
      )}
    </main>
  );
}
