// components/PlantEntry.tsx — ein Eintrag der Pflanzenliste.
// Kein "use client" nötig: Die Komponente hat keinen eigenen State. Weil sie aus
// PlantList (Client Component) importiert wird, läuft sie aber mit im Browser.
import type { Plant } from "@/lib/plant";
import { EVIDENCE_LEVELS } from "@/lib/evidence";
import { wikimediaThumbnail } from "@/lib/wikimedia";

// Bildbreite auf der Seite: ab md (768 px) 2/5 der Inhaltsbreite (max. ~345 px), darunter volle Breite
const PICTURE_SIZES = "(min-width: 768px) min(40vw, 345px), calc(100vw - 2rem)";

/** Lokales Bild → zwei Größen zur Auswahl; externe Adresse (Download fehlgeschlagen) → Wikimedia-Thumbnail */
function pictureSources(picture: string) {
  if (!picture.startsWith("/")) return { src: wikimediaThumbnail(picture) };
  const small = picture.replace(/\.webp$/, "-360.webp");
  return {
    src: picture,
    srcSet: `${small} 360w, ${picture} 500w`,
    sizes: PICTURE_SIZES,
  };
}

export default function PlantEntry({
  plant,
  pictureRight,
  areas = [],
}: {
  plant: Plant;
  pictureRight: boolean;
  /** Anwendungsgebiete, werden als Schlagwörter über dem Text angezeigt */
  areas?: string[];
}) {
  // Ohne Trivialname wird der botanische Name zur Überschrift
  const heading = plant.title || plant.scientificTitle;

  return (
    <li id={plant.id} className="py-12 first:pt-0">
      <h2 className="text-2xl font-bold tracking-tight">{heading}</h2>
      {plant.title && (
        <p className="mt-1 text-sm italic text-zinc-600 dark:text-zinc-400">
          {plant.scientificTitle}
        </p>
      )}

      {/* Im HTML steht das Bild zuerst: Auf dem Handy (untereinander) kommt es so vor dem Text.
          Ab md: nebeneinander – flex-row-reverse schiebt das Bild nach rechts. */}
      <div
        className={`mt-6 flex flex-col gap-6 md:items-start md:gap-10 ${
          pictureRight ? "md:flex-row-reverse" : "md:flex-row"
        }`}
      >
        {plant.picture && (
          <figure className="shrink-0 md:w-2/5">
            <a
              href={plant.pictureSource ?? plant.picture}
              target="_blank"
              rel="noopener noreferrer"
              className="relative block aspect-[4/3] overflow-hidden rounded-md bg-black/[.05]"
            >
              {/* Normales <img> statt next/image, weil wir die Bildgrößen selbst vorbereitet haben
                  (scripts/download_images.mjs): srcSet nennt beide Fassungen, sizes sagt dem Browser,
                  wie breit das Bild auf der Seite wird. Daraus wählt er die kleinste, die scharf genug ist. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                {...pictureSources(plant.picture)}
                alt={`Foto: ${heading}`}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover"
              />
            </a>
            <figcaption className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
              Bild:{" "}
              {plant.pictureSource ? (
                <a
                  href={plant.pictureSource}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-2 hover:text-foreground"
                >
                  {/* Bilder außerhalb von Wikimedia: Urheber und Lizenz müssen direkt dastehen */}
                  {plant.pictureCredit ??
                    (plant.pictureSource.includes("commons.wikimedia.org")
                      ? "Wikimedia Commons"
                      : "Wikipedia")}
                </a>
              ) : (
                "Wikimedia"
              )}
            </figcaption>
          </figure>
        )}

        <div className="flex-1">
          {plant.evidence && (
            <p
              className={`mb-4 w-fit rounded-full border px-3 py-0.5 text-center text-xs font-bold ${
                EVIDENCE_LEVELS[plant.evidence].className
              }`}
            >
              {EVIDENCE_LEVELS[plant.evidence].label}
            </p>
          )}
          {areas.length > 0 && (
            <ul className="mb-4 flex flex-wrap gap-3" aria-label="Anwendungsgebiete">
              {areas.map((area) => (
                <li
                  key={area}
                  className="rounded-full border border-black/[.15] px-3 py-0.5 text-xs dark:border-white/[.2]"
                >
                  {area}
                </li>
              ))}
            </ul>
          )}
          {plant.useCase ? (
            <p className="leading-7">{plant.useCase}</p>
          ) : (
            <p className="leading-7 text-zinc-600 dark:text-zinc-400">
              Keine Angaben zur Anwendung gefunden.
            </p>
          )}
          {plant.otherSpecies.length > 0 && (
            <p className="mt-4 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
              Weitere Arten und Formen:{" "}
              {plant.otherSpecies.map((species, index) => (
                <span key={`${species.scientificTitle}-${species.title}`}>
                  {index > 0 && ", "}
                  {species.title ? (
                    <>
                      {species.title} (<i>{species.scientificTitle}</i>)
                    </>
                  ) : (
                    <i>{species.scientificTitle}</i>
                  )}
                </span>
              ))}
            </p>
          )}
          {plant.sources.length > 0 && (
            <p className="mt-4 text-xs text-zinc-600 dark:text-zinc-400">
              {plant.sources.length === 1 ? "Quelle" : "Quellen"}:{" "}
              {plant.sources.map((source, index) => (
                <span key={source.url}>
                  {index > 0 && " · "}
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-2 hover:text-foreground"
                  >
                    {source.label}
                  </a>
                </span>
              ))}
            </p>
          )}
        </div>
      </div>
    </li>
  );
}
