// app/[lang]/medicinal-plants/page.tsx — Server Component (Standard!)
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Plant } from "@/lib/plant";
import PlantList from "@/components/PlantList";
import { areasOf } from "@/lib/application-areas";
import { hasLocale, NAV } from "@/lib/i18n";
import type { ListPlant } from "@/lib/plant-list";
import { localize } from "@/lib/translations";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/medicinal-plants">): Promise<Metadata> {
  const { lang } = await params;
  return { title: NAV[hasLocale(lang) ? lang : "de"].medicinal };
}

// Diese Datei erzeugt scripts/medicinal_plants_to_json.py, die englischen Texte stehen in
// data/medicinal-plants.en.json (siehe lib/translations.ts)
const DATA_FILE = path.join(process.cwd(), "data", "medicinal-plants.json");

// Diese Funktion läuft NUR auf dem Server – deshalb darf sie Dateien lesen.
async function getMedicinalPlants(): Promise<Plant[]> {
  try {
    const json = await readFile(DATA_FILE, "utf-8");
    return JSON.parse(json) as Plant[];
  } catch {
    // Datei fehlt (Skript noch nicht ausgeführt) → leere Liste, die Seite zeigt einen Hinweis
    return [];
  }
}

// Heilpflanze → gemeinsames Listenformat (lib/plant-list.ts).
// areasOf nimmt die geprüften Gebiete aus den Daten (Ersatz: Stichwortsuche).
function toListPlant({ useCase, evidence, areas, ...plant }: Plant): ListPlant {
  return {
    ...plant,
    text: useCase,
    level: evidence,
    tags: areasOf({ ...plant, useCase, evidence, areas }),
  };
}

const TEXT = {
  de: {
    title: "Heilpflanzen",
    noData: "Noch keine Daten vorhanden. Führe zuerst scripts/medicinal_plants_to_json.py aus.",
    intro: (count: number) =>
      `${count} Heilpflanzen aus der Wikipedia-„Liste von Heilpflanzen“, verwandte Arten jeweils in einem Eintrag zusammengefasst.`,
    sources:
      "Die Beschreibungen sind sachlich überarbeitet. Grundlage sind vor allem die Pflanzen-Monographien der Europäischen Arzneimittel-Agentur (EMA) und Wikipedia; die Quellen stehen unter jedem Eintrag. Die Markierung zeigt, wie gut eine Anwendung belegt ist.",
    disclaimer: "Die Texte ersetzen keine ärztliche Beratung.",
  },
  en: {
    title: "Medicinal Plants",
    noData: "No data yet. Run scripts/medicinal_plants_to_json.py first.",
    intro: (count: number) =>
      `${count} medicinal plants from the German Wikipedia “List of medicinal plants”, with related species combined into one entry.`,
    sources:
      "The descriptions have been rewritten to be factual. They are based mainly on the herbal monographs of the European Medicines Agency (EMA) and on Wikipedia; the sources are listed under each entry. The label shows how well a use is supported.",
    disclaimer: "The texts are not a substitute for medical advice.",
  },
};

export default async function MedicinalPlantsPage({
  params,
}: PageProps<"/[lang]/medicinal-plants">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = TEXT[lang];

  // async/await direkt in der Komponente! Bei Englisch werden die übersetzten Texte eingesetzt.
  const plants = await localize(await getMedicinalPlants(), lang, "medicinal-plants.en.json");

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">{t.title}</h1>

      {plants.length === 0 ? (
        <p className="mt-4 text-lg text-zinc-600 dark:text-zinc-400">{t.noData}</p>
      ) : (
        <>
          <p className="mt-4 text-zinc-600 dark:text-zinc-400">{t.intro(plants.length)}</p>
          <p className="mt-4 text-zinc-600 dark:text-zinc-400">{t.sources}</p>
          <p className="mt-4 text-zinc-600 dark:text-zinc-400">{t.disclaimer}</p>

          {/* Client Component: Suche, Filter, Sortierung. Die Daten kommen vom Server als Prop. */}
          <PlantList plants={plants.map(toListPlant)} variant="medicinal" lang={lang} />
        </>
      )}
    </main>
  );
}
