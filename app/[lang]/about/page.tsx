// app/[lang]/about/page.tsx — Server Component: Vorstellung und Erklärung, wie das Projekt entstanden ist.
// Die Code-Schnipsel sind gekürzte Auszüge aus den echten Dateien des Projekts.
// Texte in `Backticks` werden als Code dargestellt (siehe <Rich>).
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hasLocale, NAV, type Locale } from "@/lib/i18n";

export async function generateMetadata({ params }: PageProps<"/[lang]/about">): Promise<Metadata> {
  const { lang } = await params;
  return { title: NAV[hasLocale(lang) ? lang : "de"].about };
}

const SNIPPET_SERVER = `// app/[lang]/medicinal-plants/page.tsx — Server Component
export default async function MedicinalPlantsPage({ params }) {
  const { lang } = await params;

  // Die Daten werden auf dem Server aus der JSON-Datei gelesen …
  const json = await readFile(DATA_FILE, "utf-8");
  const plants = JSON.parse(json) as Plant[];

  // … und als Prop an die interaktive Liste weitergegeben.
  return <PlantList plants={plants.map(toListPlant)} variant="medicinal" lang={lang} />;
}`;

const SNIPPET_CLIENT = `// components/PlantList.tsx — Client Component (gekürzt)
"use client";

const hasAllTags = (plant: ListPlant, tags: string[]) =>
  tags.every((tag) => plant.tags.includes(tag));

export default function PlantList({ plants, variant, lang }: Props) {
  const [term, setTerm] = useState("");
  const [order, setOrder] = useState<SortOrder>("asc");
  const [selectedAreas, setSelectedAreas] = useState<string[]>([]);

  const visible = plants
    .filter((plant) => matchesSearch(plant, term))
    .filter((plant) => hasAllTags(plant, selectedAreas)) // UND-Verknüpfung
    .sort((a, b) => a.title.localeCompare(b.title, lang));
  // …
}`;

const SNIPPET_CSS = `/* app/globals.css */
:root {
  --background: #faf8f3; /* Pastellweiß */
  --accent: #bfe7d2;     /* Mintgrün (Heilpflanzen) */
  --poisonous: #d3d3ff;  /* Lila (Giftpflanzen) */
}

/* app/[lang]/poisonous-plants/page.tsx: eine Klasse färbt die ganze Seite um */
<main className="… [--accent:var(--poisonous)]">`;

const SNIPPET_I18N = `// proxy.ts — Adressen ohne Sprache landen auf Deutsch
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (LOCALES.some((l) => pathname === \`/\${l}\` || pathname.startsWith(\`/\${l}/\`))) return;
  request.nextUrl.pathname = \`/de\${pathname === "/" ? "" : pathname}\`;
  return NextResponse.redirect(request.nextUrl);
}

// lib/translations.ts — bei Englisch die übersetzten Felder einsetzen
const translations = await readTranslations("medicinal-plants.en.json");
return entries.map((entry) => ({ ...entry, ...translations[entry.id] }));`;

const SNIPPET_PYTHON = `# scripts/poisonous_plants_to_json.py (gekürzt)
def liste_auslesen(html: str) -> list:
    soup = BeautifulSoup(html, "html.parser")
    for kandidat in soup.find_all("table", class_="wikitable"):
        if COL_BOTANISCH in [zellentext(th) for th in kandidat.find_all("th")]:
            tabelle = kandidat
            break
    # Spalten über die Überschriften finden statt über feste Positionen
    spalten = {name: kopf.index(name) for name in (
        COL_BOTANISCH, COL_TRIVIAL, COL_EINSTUFUNG, COL_TEILE,
        COL_WIRKSTOFFE, COL_FOLGEN, COL_BILD)}
    …`;

const SNIPPET_LAYERS = `# Drei Schichten, die letzte hat Vorrang
daten = als_json(pflanzen)                        # 1. automatisch aus Wikipedia
daten = recherche_anwenden(daten, args.recherche) # 2. recherchierte Ergänzungen
daten = kuratiert_anwenden(daten, args.kuratiert) # 3. meine eigenen Korrekturen`;

const SNIPPET_IMAGES = `// scripts/download_images.mjs
function saveWebp(image, width, target) {
  return sharp(image)
    .resize({ width, height: Math.round((width * 3) / 4), fit: "cover" })
    .webp({ quality: QUALITY })
    .toFile(target);
}`;

type Block = string | { code: string } | { list: string[] };
type SectionText = { title: string; blocks: Block[] };

const TEXT: Record<
  Locale,
  {
    title: string;
    intro: [string, string, string, string, string, string];
    sections: SectionText[];
  }
> = {
  de: {
    title: "Über uns",
    // [Satz 1, Satz 2 vor Link 1, zwischen den Links, nach Link 2, Technik-Absatz, Next.js-Wort]
    intro: [
      "Hallo, ich bin Erfan. Ich beschäftige mich mit Full-Stack Development, und diese Website ist eines meiner eigenen Projekte, an dem ich zeige, wie ich Ideen von den Daten bis zur fertigen Oberfläche umsetze.",
      "Schon lange wollte ich eine interaktive Liste mit Pflanzen bauen: eine Seite, auf der man Heilpflanzen und Giftpflanzen durchsuchen, nach Anwendungsgebiet oder giftigem Pflanzenteil filtern und nach Name, Evidenz oder Giftigkeit sortieren kann. Daraus sind die Seiten",
      "und",
      "entstanden.",
      "-App mit React, TypeScript und Tailwind CSS. Die Pflanzendaten kommen aus Wikipedia und werden mit Python-Skripten automatisch in JSON-Dateien umgewandelt. Die ganze Seite gibt es auf Deutsch und auf Englisch.",
      "Technisch ist das Projekt eine",
    ],
    sections: [
      {
        title: "Server und Client Components",
        blocks: [
          "Next.js trennt zwischen Server Components und Client Components. Jede Seite ist eine Server Component: Sie liest die Pflanzendaten auf dem Server und schickt fertiges HTML an den Browser. Die Datei selbst muss dafür nie an den Browser ausgeliefert werden.",
          { code: SNIPPET_SERVER },
          "Alles Interaktive (Suche, Filter und Sortierung) steckt in Client Components, erkennbar an `\"use client\"`. Sie halten den Zustand mit `useState` und berechnen bei jeder Eingabe neu, welche Pflanzen sichtbar sind. Wählt man mehrere Filter, bleiben nur Pflanzen übrig, die alle gewählten Gebiete haben.",
          { code: SNIPPET_CLIENT },
          "Eine Funktion kann ich nicht vom Server an eine Client Component übergeben, weil sie sich nicht zum Browser übertragen lässt. Deshalb bekommt `PlantList` nur Daten und Texte wie `variant=\"poisonous\"` und `lang=\"en\"`, und der Zustand lebt komplett im Client.",
        ],
      },
      {
        title: "Eine Liste, zwei Seiten",
        blocks: [
          "Heilpflanzen und Giftpflanzen nutzen dieselben Komponenten. Unterschiede wie Beschriftungen, Filterfelder oder Markierungen stehen in einer Konfiguration. Sogar die Farbe wechselt über eine einzige CSS-Variable: Alle Komponenten verwenden `bg-accent`, und die Giftpflanzen-Seite setzt `--accent` auf Lila.",
          { code: SNIPPET_CSS },
        ],
      },
      {
        title: "Zwei Sprachen: Deutsch und Englisch",
        blocks: [
          "Oben rechts im Header sitzt eine Flagge. Deutsch ist die Standardsprache; ein Klick auf die Flagge öffnet die Auswahl, und mit der englischen Flagge wechselt man zur gleichen Seite auf Englisch. So läuft das ab:",
          {
            list: [
              "Die Sprache steht in der Adresse: Alle Seiten liegen im Ordner `app/[lang]/`, also unter `/de/…` und `/en/…`. Beide Sprachen werden beim Build als statische Seiten erzeugt.",
              "Ruft jemand eine Adresse ohne Sprache auf, etwa `/`, leitet `proxy.ts` auf die deutsche Fassung weiter.",
              "Der Flaggen-Umschalter tauscht nur den ersten Teil der Adresse aus, aus `/de/about` wird `/en/about`. Man bleibt also auf derselben Seite.",
              "Texte der Oberfläche wie Navigation, Suche, Filter und Markierungen stehen in `lib/i18n.ts`, Seitentexte direkt in der jeweiligen Seite.",
              "Die Pflanzendaten bleiben auf Deutsch die Grundlage. Für Englisch liegt daneben je eine Datei mit den übersetzten Feldern, `medicinal-plants.en.json` und `poisonous-plants.en.json`, die der Server beim Laden einsetzt. Die Filter arbeiten intern mit denselben Schlüsseln und zeigen nur eine andere Beschriftung.",
            ],
          },
          { code: SNIPPET_I18N },
        ],
      },
      {
        title: "Listen automatisch erstellen",
        blocks: [
          "Über 300 Pflanzen von Hand abzutippen wäre viel Arbeit und fehleranfällig gewesen. Stattdessen lesen zwei Python-Skripte die Tabellen der Wikipedia-Listen aus. Sie suchen die Tabelle über ihre Spaltenüberschriften, damit das Skript auch dann funktioniert, wenn sich die Reihenfolge der Spalten ändert.",
          { code: SNIPPET_PYTHON },
          "Ist eine Zelle leer, öffnet das Skript den Wikipedia-Artikel der Pflanze und übernimmt passende Sätze daraus. Danach kommen zwei weitere Schichten: recherchierte Ergänzungen mit Quellenangaben und meine eigenen Korrekturen. So bleiben alle Verbesserungen erhalten, auch wenn ich die Liste neu aus Wikipedia abrufe.",
          { code: SNIPPET_LAYERS },
          "Die Bilder lädt ein weiteres Skript einmal herunter, schneidet sie auf 4:3 zu und speichert sie als WebP in zwei Größen. Der Browser wählt dann selbst die passende Größe, und die Seite ist nicht mehr von fremden Servern abhängig.",
          { code: SNIPPET_IMAGES },
        ],
      },
      {
        title: "Wie Claude meinen Workflow beschleunigt hat",
        blocks: [
          "Bei diesem Projekt habe ich mit Claude Code gearbeitet, einem KI-Assistenten von Anthropic, der direkt in meinem Projekt Code schreiben, Befehle ausführen und die Seite im Browser testen kann. Ich habe beschrieben, was ich möchte, und Claude hat es umgesetzt, erklärt und überprüft.",
          {
            list: [
              "Skripte statt Handarbeit: Die Python-Skripte zum Auslesen der Wikipedia-Listen und das Bild-Skript sind in kurzer Zeit entstanden.",
              "Recherche und Texte: Claude hat die Anwendungstexte der Heilpflanzen mit den Monographien der Europäischen Arzneimittel-Agentur (EMA) abgeglichen, sachlich neu formuliert und Quellen angegeben. Bei den Giftpflanzen hat es fehlende Angaben ergänzt.",
              "Übersetzung: Alle Seitentexte und über 300 Pflanzeneinträge wurden ins Englische übertragen.",
              "Bilder: Zeichnungen wurden durch frei lizenzierte Fotos von Wikimedia Commons ersetzt.",
              "Design in kleinen Schritten: Farben, Hover-Effekte oder ein fixierter Header waren jeweils nur eine kurze Anweisung entfernt und wurden direkt im Browser geprüft.",
              "Lernen nebenbei: Zu jeder Änderung habe ich eine Erklärung bekommen, zum Beispiel warum eine Funktion nicht vom Server an eine Client Component übergeben werden kann.",
            ],
          },
          "Die Entscheidungen habe ich selbst getroffen, und die Inhalte prüfe ich weiterhin selbst. Die KI hat mir aber viel Tipparbeit abgenommen, sodass ich mich auf Ideen und Gestaltung konzentrieren konnte.",
        ],
      },
    ],
  },
  en: {
    title: "About",
    intro: [
      "Hi, I'm Erfan. I work on full-stack development, and this website is one of my own projects, showing how I take an idea from the data all the way to a finished interface.",
      "For a long time I wanted to build an interactive list of plants: a site where you can search medicinal and poisonous plants, filter them by area of use or poisonous plant part, and sort them by name, evidence or toxicity. The result is the",
      "and",
      "pages.",
      " app built with React, TypeScript and Tailwind CSS. The plant data comes from Wikipedia and is converted into JSON files automatically by Python scripts. The whole site is available in German and English.",
      "Technically, the project is a",
    ],
    sections: [
      {
        title: "Server and Client Components",
        blocks: [
          "Next.js distinguishes between Server Components and Client Components. Every page is a Server Component: it reads the plant data on the server and sends finished HTML to the browser. The data file itself never has to be delivered to the browser.",
          { code: SNIPPET_SERVER },
          "Everything interactive (search, filters and sorting) lives in Client Components, marked with `\"use client\"`. They keep their state with `useState` and recalculate which plants are visible on every input. If you select several filters, only plants that have all the selected areas remain.",
          { code: SNIPPET_CLIENT },
          "A function cannot be passed from the server to a Client Component, because it cannot be transferred to the browser. That is why `PlantList` only receives data and strings such as `variant=\"poisonous\"` and `lang=\"en\"`, and the state lives entirely on the client.",
        ],
      },
      {
        title: "One list, two pages",
        blocks: [
          "Medicinal and poisonous plants use the same components. Differences such as labels, filter fields or badges are kept in a configuration. Even the colour changes through a single CSS variable: all components use `bg-accent`, and the poisonous plants page sets `--accent` to lilac.",
          { code: SNIPPET_CSS },
        ],
      },
      {
        title: "Two languages: German and English",
        blocks: [
          "There is a flag in the top right corner of the header. German is the default language; clicking the flag opens the selection, and the British flag switches to the same page in English. This is how it works:",
          {
            list: [
              "The language is part of the address: all pages live in the folder `app/[lang]/`, so under `/de/…` and `/en/…`. Both languages are generated as static pages at build time.",
              "If someone opens an address without a language, such as `/`, `proxy.ts` redirects to the German version.",
              "The flag switcher only swaps the first part of the address, so `/de/about` becomes `/en/about`. You stay on the same page.",
              "Interface texts such as navigation, search, filters and badges are stored in `lib/i18n.ts`, page texts directly in each page.",
              "The German plant data remains the basis. For English there is a file with the translated fields next to each data file, `medicinal-plants.en.json` and `poisonous-plants.en.json`, which the server applies when loading. Internally the filters use the same keys and only show a different label.",
            ],
          },
          { code: SNIPPET_I18N },
        ],
      },
      {
        title: "Creating the lists automatically",
        blocks: [
          "Typing out more than 300 plants by hand would have been a lot of work and error-prone. Instead, two Python scripts read the tables of the Wikipedia lists. They find the table by its column headings, so the script still works if the order of the columns changes.",
          { code: SNIPPET_PYTHON },
          "If a cell is empty, the script opens the plant's Wikipedia article and takes suitable sentences from it. Two more layers follow: researched additions with sources, and my own corrections. That way every improvement is kept, even when I fetch the list from Wikipedia again.",
          { code: SNIPPET_LAYERS },
          "Another script downloads the images once, crops them to 4:3 and saves them as WebP in two sizes. The browser then picks the right size itself, and the site no longer depends on external servers.",
          { code: SNIPPET_IMAGES },
        ],
      },
      {
        title: "How Claude sped up my workflow",
        blocks: [
          "For this project I worked with Claude Code, an AI assistant by Anthropic that can write code, run commands and test the site in the browser directly in my project. I described what I wanted, and Claude implemented it, explained it and checked it.",
          {
            list: [
              "Scripts instead of manual work: the Python scripts for reading the Wikipedia lists and the image script were written in a short time.",
              "Research and texts: Claude compared the medicinal plant texts with the monographs of the European Medicines Agency (EMA), rewrote them factually and added sources. For the poisonous plants it filled in missing information.",
              "Translation: all page texts and more than 300 plant entries were translated into English.",
              "Images: drawings were replaced with freely licensed photos from Wikimedia Commons.",
              "Design in small steps: colours, hover effects or a sticky header were each just a short instruction away and were checked directly in the browser.",
              "Learning along the way: I got an explanation for every change, for example why a function cannot be passed from the server to a Client Component.",
            ],
          },
          "I made the decisions myself, and I keep checking the content myself. But the AI took a lot of typing off my hands, so I could focus on ideas and design.",
        ],
      },
    ],
  },
};

/** Text mit `Backticks` → Code-Stellen */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/`([^`]+)`/).map((part, index) =>
        index % 2 === 1 ? <code key={index}>{part}</code> : part,
      )}
    </>
  );
}

function Code({ children }: { children: string }) {
  return (
    <pre className="mt-4 overflow-x-auto rounded-lg border border-accent bg-accent/15 p-4 text-sm leading-6">
      <code>{children}</code>
    </pre>
  );
}

function Section({ section }: { section: SectionText }) {
  return (
    <section className="mt-14">
      <h2 className="text-2xl font-semibold tracking-tight">{section.title}</h2>
      <div className="mt-4 space-y-4 leading-7">
        {section.blocks.map((block, index) =>
          typeof block === "string" ? (
            <p key={index}>
              <Rich text={block} />
            </p>
          ) : "code" in block ? (
            <Code key={index}>{block.code}</Code>
          ) : (
            <ul key={index} className="list-disc space-y-2 pl-6">
              {block.list.map((item) => (
                <li key={item}>
                  <Rich text={item} />
                </li>
              ))}
            </ul>
          ),
        )}
      </div>
    </section>
  );
}

export default async function About({ params }: PageProps<"/[lang]/about">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = TEXT[lang];
  const nav = NAV[lang];
  const [hello, wanted, and, created, tech, techStart] = t.intro;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">{t.title}</h1>

      {/* Intro */}
      <div className="mt-6 space-y-4 text-lg leading-8">
        <p>{hello}</p>
        <p>
          {wanted}{" "}
          <Link href={`/${lang}/medicinal-plants`} className="underline underline-offset-4">
            {nav.medicinal}
          </Link>{" "}
          {and}{" "}
          <Link href={`/${lang}/poisonous-plants`} className="underline underline-offset-4">
            {nav.poisonous}
          </Link>{" "}
          {created}
        </p>
        <p>
          {techStart} <strong>Next.js</strong>
          {tech}
        </p>
      </div>

      {t.sections.map((section) => (
        <Section key={section.title} section={section} />
      ))}
    </main>
  );
}
