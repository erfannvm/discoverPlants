// components/PlantEntry.tsx — ein Eintrag der Pflanzenliste.
// Kein "use client" nötig: Die Komponente hat keinen eigenen State. Weil sie aus
// PlantList (Client Component) importiert wird, läuft sie aber mit im Browser.
import type { ListText } from "@/lib/i18n";
import type { ListPlant, PlantListConfig } from "@/lib/plant-list";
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
  config,
  text,
  pictureRight,
}: {
  plant: ListPlant;
  /** Beschriftungen und Markierungen der Seite (siehe lib/plant-list.ts) */
  config: PlantListConfig;
  /** Feste Beschriftungen in der Sprache der Seite (lib/i18n.ts) */
  text: ListText;
  pictureRight: boolean;
}) {
  // Ohne Trivialname wird der botanische Name zur Überschrift
  const heading = plant.title || plant.scientificTitle;
  // Farbige Markierung (Evidenz bzw. Giftigkeit) – fehlt, wenn die Stufe unbekannt ist
  const level = plant.level ? config.levels[plant.level] : undefined;

  return (
    <li id={plant.id} className="scroll-mt-40 py-12 first:pt-0 sm:scroll-mt-24">
      {/* scroll-mt: Bei Sprunglinks (#id) Platz für die feste Such- und Sortierleiste lassen
          (die Navigationsleiste ist schon über scroll-padding in globals.css berücksichtigt) */}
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
            {/* relative: Bezugsrahmen für das versetzte Viereck hinter dem Bild.
                hover:scale-105 vergrößert Bild und Viereck zusammen um 5 % (sanft über 300 ms);
                motion-reduce: kein Zoom, wenn jemand im System "Bewegung reduzieren" eingestellt hat. */}
            <div className="relative transition-transform duration-300 ease-out hover:scale-105 motion-reduce:transition-none motion-reduce:hover:scale-100">
              {/* Dekoratives Viereck, leicht nach oben versetzt – zur Außenseite hin:
                  Bild rechts → nach oben rechts, Bild links → nach oben links */}
              <div
                aria-hidden
                className={`absolute inset-0 -translate-y-3 rounded-md bg-accent ${
                  pictureRight ? "translate-x-3" : "-translate-x-3"
                }`}
              />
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
                  alt={`${text.photo}: ${heading}`}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </a>
            </div>
            <figcaption className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
              {text.picture}:{" "}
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
          {level && (
            <p
              className={`mb-4 w-fit rounded-full border px-3 py-0.5 text-center text-xs font-bold ${level.className}`}
            >
              {level.label}
            </p>
          )}
          {plant.tags.length > 0 && (
            <ul className="mb-4 flex flex-wrap gap-3" aria-label={config.tagsAriaLabel}>
              {plant.tags.map((area) => (
                <li
                  key={area}
                  className="rounded-full border border-accent bg-accent/40 px-3 py-0.5 text-xs"
                >
                  {config.tagLabels[area] ?? area}
                </li>
              ))}
            </ul>
          )}
          {plant.text ? (
            <p className="leading-7">{plant.text}</p>
          ) : (
            // Ohne Text, aber mit Detailzeilen (Poisonous Plants) braucht es keinen Hinweis
            !plant.details?.length && (
              <p className="leading-7 text-zinc-600 dark:text-zinc-400">{config.emptyText}</p>
            )
          )}
          {/* Detailzeilen, z. B. "Giftige Teile: …", "Folgen der Vergiftung: …" */}
          {plant.details && plant.details.length > 0 && (
            <dl className="space-y-3 leading-7">
              {plant.details.map(({ label, value }) => (
                <div key={label}>
                  <dt className="text-sm font-bold">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {plant.otherSpecies.length > 0 && (
            <p className="mt-4 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
              {text.otherSpecies}:{" "}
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
              {plant.sources.length === 1 ? text.source : text.sources}:{" "}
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
