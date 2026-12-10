// app/medicinal-plants/page.tsx — Server Component (Standard!)
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Metadata } from "next";
import type { Plant } from "@/lib/plant";
import PlantList from "@/components/PlantList";
import { areasOf } from "@/lib/application-areas";

export const metadata: Metadata = {
  title: "Medicinal Plants",
};

// Diese Datei erzeugt scripts/medicinal_plants_to_json.py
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

export default async function MedicinalPlantsPage() {
  const plants = await getMedicinalPlants(); // async/await direkt in der Komponente!

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Medicinal Plants</h1>

      {plants.length === 0 ? (
        <p className="mt-4 text-lg text-zinc-600 dark:text-zinc-400">
          Noch keine Daten vorhanden. Führe zuerst{" "}
          <code>scripts/medicinal_plants_to_json.py</code> aus – es erzeugt{" "}
          <code>data/medicinal-plants.json</code>.
        </p>
      ) : (
        <>
          <p className="mt-4 text-zinc-600 dark:text-zinc-400">
            {plants.length} Heilpflanzen aus der Wikipedia-„Liste von Heilpflanzen“, verwandte
            Arten jeweils in einem Eintrag zusammengefasst.
          </p>
          <p className="mt-4 text-zinc-600 dark:text-zinc-400">
            Die Beschreibungen sind sachlich überarbeitet. Grundlage sind vor allem die
            Pflanzen-Monographien der Europäischen Arzneimittel-Agentur (EMA) und Wikipedia; die
            Quellen stehen unter jedem Eintrag. Die Markierung zeigt, wie gut eine Anwendung belegt
            ist.
          </p>
          <p className="mt-4 text-zinc-600 dark:text-zinc-400">
            Die Texte ersetzen keine ärztliche Beratung.
          </p>

          {/* Client Component: Suche, Filter, Sortierung. Die Daten kommen vom Server als Prop.
              areasOf nimmt die geprüften Gebiete aus den Daten (Ersatz: Stichwortsuche). */}
          <PlantList
            plants={plants.map((plant) => ({
              ...plant,
              areas: areasOf(plant),
            }))}
          />
        </>
      )}
    </main>
  );
}
