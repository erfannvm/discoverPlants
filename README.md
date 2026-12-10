# Discover Plants

An interactive, bilingual (German / English) website with two plant lists:

- **Medicinal plants:** 261 plants with their areas of use, factual descriptions, sources and a label showing how well the effect is supported.
- **Poisonous plants:** 64 plants with their toxicity, poisonous parts, active substances and the effects of poisoning.

Both lists can be searched by name, filtered (by area of use or poisonous plant part, with multiple selection) and sorted (alphabetically, by evidence or by toxicity).

## Tech stack

- [Next.js](https://nextjs.org) 16 (App Router, Server and Client Components, static generation)
- React 19 and TypeScript
- Tailwind CSS v4
- Python (`requests`, `beautifulsoup4`) for extracting the plant data from Wikipedia
- Node.js with [sharp](https://sharp.pixelplumbing.com) for converting the images to WebP

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). You will be redirected to the German version at `/de`; the English version is at `/en`.

Other commands:

```bash
npm run build   # production build
npm run start   # serve the production build
npm run lint    # ESLint
```

## Features

- **Search, filter, sort:** filtering with several tags shows only plants that match all selected tags, and each filter shows the number of matches.
- **Two languages:** a flag in the header switches between German (default) and English and keeps you on the same page.
- **Evidence and toxicity labels:** medicinal plants are labelled from "supported by studies" to "no recommended use", poisonous plants from "mildly toxic" to "highly toxic".
- **Local images:** all photos are stored as WebP in two sizes, and the browser picks the right one via `srcset`.
- **Per-page accent colour:** mint green for medicinal plants, lilac for poisonous plants, set through a single CSS variable.

## Project structure

```
app/
  [lang]/                  all pages, under /de and /en
    page.tsx               start page
    medicinal-plants/      medicinal plants list
    poisonous-plants/      poisonous plants list
    about/                 about the project
    language-switcher.tsx  flag menu in the header
  globals.css              colours, fonts, Tailwind theme
components/                PlantList, SearchBar, SortSelect, TagFilter, PlantEntry
lib/
  i18n.ts                  languages and interface texts
  plant-list.ts            settings for both lists (labels, filters, sorting)
  translations.ts          applies the English translations of the plant data
data/                      plant data as JSON (see below)
scripts/                   scripts that generate the data and images
proxy.ts                   redirects addresses without a language to /de
```

## Updating the data

The plant data is generated from the German Wikipedia lists in three layers, where each layer takes priority over the one before:

1. **Wikipedia:** the scripts read the table of the list. Empty cells are filled from the plant's Wikipedia article.
2. **Research:** researched additions with sources (`data/medicinal-plants-research.json`, `data/poisonous-plants-researched.json`).
3. **Curated:** manual corrections (`data/*-curated.json`).

This means corrections are kept when the data is fetched again. Edit the curated files, not `data/medicinal-plants.json` or `data/poisonous-plants.json`, because every run overwrites those.

Set up the Python environment once:

```bash
python3 -m venv scripts/.venv
scripts/.venv/bin/pip install requests beautifulsoup4
```

Fetch the lists again:

```bash
scripts/.venv/bin/python scripts/medicinal_plants_to_json.py
scripts/.venv/bin/python scripts/poisonous_plants_to_json.py
```

Both scripts accept `--limit 5` to test with only a few plants.

Then download the images and convert them to WebP. Existing images are skipped; `--force` regenerates all of them:

```bash
node scripts/download_images.mjs
```

The English texts are in `data/medicinal-plants.en.json` and `data/poisonous-plants.en.json`. New plants are shown with their German text on the English pages until they are added there.

## Sources and licences

- **Plant data:** German Wikipedia ([Liste von Heilpflanzen](https://de.wikipedia.org/wiki/Liste_von_Heilpflanzen), [Liste giftiger Pflanzen](https://de.wikipedia.org/wiki/Liste_giftiger_Pflanzen)) and the herbal monographs of the [European Medicines Agency (EMA)](https://www.ema.europa.eu). Each entry lists its sources.
- **Images:** freely licensed photos from [Wikimedia Commons](https://commons.wikimedia.org). The caption of each image links to its file page with author and licence.
- **Exception:** the photo of the myrrh tree is from [iNaturalist](https://www.inaturalist.org) under CC BY-NC (© Faisal Jama) and may only be used non-commercially.

## Disclaimer

The texts are for information only and are not a substitute for medical advice. If you suspect poisoning, call a poison control centre or the emergency number (112 in Europe) immediately.

## About

This project was built with the help of [Claude Code](https://claude.com/claude-code). The About page on the website explains how it was made.
