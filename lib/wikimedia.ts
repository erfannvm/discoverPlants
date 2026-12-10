// lib/wikimedia.ts — Hilfsfunktion für Bilder von Wikimedia.
//
// Warum nicht einfach das Originalbild laden?
// - Die Originale sind oft mehrere Megabyte groß.
// - Lässt man sie vom Next.js-Bildoptimierer (Server) verkleinern, bremst Wikimedia
//   diese Anfragen schon nach wenigen Bildern aus (Fehler 429 "Too Many Requests").
// Deshalb laden wir Wikimedias eigene, bereits verkleinerte Fassung ("Thumbnail")
// direkt im Browser – genau so, wie Wikipedia selbst seine Bilder einbindet.

// Wikimedia erzeugt Thumbnails nur in festen Standardbreiten (z. B. 330, 500, 960 px).
const THUMBNAIL_WIDTH = 500;

const ORIGINAL_URL =
  /^(https:\/\/upload\.wikimedia\.org\/wikipedia\/[^/]+)\/([0-9a-f]\/[0-9a-f]{2})\/([^/]+)$/;

/**
 * https://upload.wikimedia.org/wikipedia/commons/7/7a/Datei.jpg
 * → https://upload.wikimedia.org/wikipedia/commons/thumb/7/7a/Datei.jpg/500px-Datei.jpg
 */
export function wikimediaThumbnail(url: string, width = THUMBNAIL_WIDTH): string {
  const cleanUrl = url.split("?")[0]; // Zusätze wie ?utm_source=… entfernen
  const match = cleanUrl.match(ORIGINAL_URL);
  if (!match) return cleanUrl; // unbekanntes Format → Original verwenden

  const [, base, hash, file] = match;
  // SVG-Grafiken liefert Wikimedia als verkleinertes PNG aus
  const suffix = file.toLowerCase().endsWith(".svg") ? ".png" : "";
  return `${base}/thumb/${hash}/${file}/${width}px-${file}${suffix}`;
}
