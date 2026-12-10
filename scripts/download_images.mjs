// scripts/download_images.mjs — lädt die Pflanzenbilder einmal herunter und speichert
// sie verkleinert als WebP im Projekt:
//   data/medicinal-plants.json → public/images/plants/<id>.webp
//   data/poisonous-plants.json → public/images/poisonous/<id>.webp
// (eigene Ordner, weil dieselbe Pflanze auf beiden Seiten ein anderes Foto haben kann)
//
// Warum? Die Website lädt die Bilder dann von deinem eigenen Server statt von
// Wikimedia/iNaturalist: kleinere Dateien (WebP) und keine Abhängigkeit von fremden Servern.
//
// Ablauf:
//   1. Die JSON-Datei lesen (nacheinander für beide Seiten, siehe DATASETS)
//   2. Für jeden Eintrag mit externer Bildadresse: verkleinerte Fassung herunterladen
//      (bei Wikimedia das 500-px-Thumbnail, sonst das Bild selbst)
//   3. Mit sharp zwei Größen als WebP speichern: <id>.webp (500 px) und <id>-360.webp (360 px).
//      Der Browser sucht sich per srcset die passende aus (siehe components/PlantEntry.tsx):
//      normale Desktop-Bildschirme nehmen die kleine, Handys und Retina-Displays die große.
//   4. In der JSON-Datei "picture" auf den lokalen Pfad (z. B. /images/plants/<id>.webp) setzen
//
// "pictureSource" (Seite mit Urheber und Lizenz) bleibt unverändert – der Bildnachweis
// unter jedem Bild verlinkt also weiter auf die Originalseite.
//
// Anwendung (nach den Python-Skripten, die die JSON-Dateien erzeugen):
//   node scripts/download_images.mjs           → nur fehlende Bilder laden
//   node scripts/download_images.mjs --force   → alle Bilder neu laden
//
// sharp ist die Bildbibliothek, die Next.js selbst mitbringt – nichts extra zu installieren.

import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
// Welche Datei ihre Bilder in welchen Ordner bekommt
const DATASETS = [
  { dataFile: "data/medicinal-plants.json", publicPath: "/images/plants" },
  { dataFile: "data/poisonous-plants.json", publicPath: "/images/poisonous" },
];

const WIDTH = 500; // große Fassung: Handys und hochauflösende Bildschirme
const SMALL_WIDTH = 360; // kleine Fassung: Desktop mit normaler Auflösung (Bild ist dort ~345 px breit)
const QUALITY = 75; // WebP-Qualität (0–100); 75 ist kaum vom Original zu unterscheiden
const PAUSE_MS = 1000; // Pause zwischen Downloads, damit Wikimedia uns nicht ausbremst
const USER_AGENT = "MedicinalPlantsResearch/1.0 (Lernprojekt)";

const force = process.argv.includes("--force");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const exists = (file) => access(file).then(() => true, () => false);

/**
 * Speichert ein Bild als WebP im Format 4:3 (wird nie vergrößert).
 * Die Seite zeigt jedes Bild in einem 4:3-Rahmen und schneidet den Rest ohnehin ab
 * (object-cover, mittig) – also speichern wir den abgeschnittenen Teil gar nicht erst.
 */
function saveWebp(image, width, target) {
  return sharp(image)
    .rotate() // Ausrichtung aus den Kameradaten übernehmen
    .resize({ width, height: Math.round((width * 3) / 4), fit: "cover", withoutEnlargement: true })
    .webp({ quality: QUALITY })
    .toFile(target);
}

/** https://upload.wikimedia.org/wikipedia/commons/7/7a/X.jpg → …/thumb/7/7a/X.jpg/500px-X.jpg */
function wikimediaThumbnail(url) {
  const match = url.match(
    /^(https:\/\/upload\.wikimedia\.org\/wikipedia\/[^/]+)\/([0-9a-f]\/[0-9a-f]{2})\/([^/]+)$/,
  );
  if (!match) return null;
  const [, base, hash, file] = match;
  const suffix = file.toLowerCase().endsWith(".svg") ? ".png" : "";
  return `${base}/thumb/${hash}/${file}/${WIDTH}px-${file}${suffix}`;
}

/** Lädt eine Adresse; bei 429 (zu viele Anfragen) wird mit wachsender Pause neu versucht. */
async function download(url) {
  for (let attempt = 1; attempt <= 5; attempt++) {
    const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (response.ok) return Buffer.from(await response.arrayBuffer());
    if (response.status !== 429) throw new Error(`HTTP ${response.status}`);
    await sleep(attempt * 10_000);
  }
  throw new Error("HTTP 429 (zu viele Anfragen)");
}

async function processDataset({ dataFile, publicPath }) {
  const DATA_FILE = path.join(ROOT, dataFile);
  if (!(await exists(DATA_FILE))) return console.log(`– ${dataFile} fehlt, übersprungen`);
  const OUT_DIR = path.join(ROOT, "public", publicPath);
  const PUBLIC_PATH = publicPath;
  console.log(`\n${dataFile}`);

  const plants = JSON.parse(await readFile(DATA_FILE, "utf8"));
  await mkdir(OUT_DIR, { recursive: true });

  let loaded = 0;
  let failed = 0;
  for (const plant of plants) {
    if (!plant.picture || plant.picture.startsWith("/")) continue; // kein Bild oder schon lokal

    const fileName = `${plant.id}.webp`;
    const target = path.join(OUT_DIR, fileName);
    if (force || !(await exists(target))) {
      const original = plant.picture.split("?")[0];
      try {
        let image;
        try {
          image = await download(wikimediaThumbnail(original) ?? original);
        } catch {
          // Wikimedia erzeugt keine Thumbnails, die breiter sind als das Original (HTTP 400)
          image = await download(original);
        }
        await saveWebp(image, WIDTH, target);
        loaded++;
        console.log(`✓ ${fileName}`);
      } catch (error) {
        failed++;
        console.error(`✗ ${plant.id}: ${error.message} (${original})`);
        continue; // externe Adresse bleibt stehen, die Seite zeigt dann das Bild von dort
      }
      await sleep(PAUSE_MS);
    }
    plant.picture = `${PUBLIC_PATH}/${fileName}`;
  }

  // Kleine Fassungen aus den lokalen großen Bildern erzeugen (ohne neuen Download)
  let small = 0;
  for (const plant of plants) {
    if (!plant.picture?.startsWith(PUBLIC_PATH)) continue;
    const large = path.join(ROOT, "public", plant.picture);
    const target = large.replace(/\.webp$/, `-${SMALL_WIDTH}.webp`);
    if (!force && (await exists(target))) continue;
    await saveWebp(large, SMALL_WIDTH, target);
    small++;
  }

  await writeFile(DATA_FILE, JSON.stringify(plants, null, 2) + "\n");
  console.log(`Fertig: ${loaded} Bilder geladen, ${small} kleine Fassungen erzeugt, ${failed} fehlgeschlagen.`);
}

for (const dataset of DATASETS) await processDataset(dataset);
