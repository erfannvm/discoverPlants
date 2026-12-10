#!/usr/bin/env python3
"""
Medicinal Plants → JSON
=======================

Liest die Tabelle auf https://de.wikipedia.org/wiki/Liste_von_Heilpflanzen
und schreibt für jede Pflanze einen Eintrag in eine JSON-Datei
(Standard: data/medicinal-plants.json im Projektordner). Diese Datei liest
die Next.js-Seite /medicinal-plants ein (Typ `Plant` in lib/plant.ts).

- Trivialname, botanischer Name: direkt aus der Liste.
- Anwendung: die medizinisch aussagekräftigsten Sätze aus dem
  Wikipedia-Artikel der Pflanze. Ist kein brauchbarer Artikel verlinkt, sucht
  das Skript selbst auf Wikipedia nach dem botanischen Namen. Findet es im
  Artikel nichts Medizinisches, nimmt es den Text aus der Listenspalte
  "Arzneimittelgruppe".
- Bild: 1. Bild aus der Liste, 2. Hauptbild des Artikels, 3. keins (null).
- Bleibt die Anwendung leer, wird sie aus data/medicinal-plants-research.json
  ergänzt (von Hand recherchierte Texte mit Quelle, Schlüssel = id der Pflanze).
- Überarbeitete Texte aus data/medicinal-plants-curated.json haben Vorrang vor
  allem anderen: Steht eine Pflanze dort, ersetzt ihr Text samt Quellen den
  automatisch erzeugten (siehe kuratiert_anwenden).
- Verwandte Arten werden zu einem Eintrag zusammengefasst (siehe
  ZUSAMMENFASSEN weiter unten); die übrigen Arten stehen dann in "otherSpecies".

Benötigte Pakete:  pip install requests beautifulsoup4

Aufruf (Beispiele):
    python medicinal_plants_to_json.py
    python medicinal_plants_to_json.py --limit 10           # zum Testen nur 10 Pflanzen
    python medicinal_plants_to_json.py -o ../data/test.json  # andere Zieldatei

Danach die Bilder lokal speichern (sonst zeigt die Seite die Bilder von Wikimedia):
    node download_images.mjs
"""

import argparse
import json
import os
import re
import sys
import time
from urllib.parse import unquote, urljoin, urlparse

import requests
from bs4 import BeautifulSoup

LISTEN_URL = "https://de.wikipedia.org/wiki/Liste_von_Heilpflanzen"
API_URL = "https://de.wikipedia.org/w/api.php"
ARTIKEL_URL = "https://de.wikipedia.org/wiki/"

# Das Skript liegt in <Projektordner>/scripts/
SKRIPT_ORDNER = os.path.dirname(os.path.abspath(__file__))
PROJEKT_ORDNER = os.path.dirname(SKRIPT_ORDNER)
JSON_STANDARD = os.path.join(PROJEKT_ORDNER, "data", "medicinal-plants.json")
CACHE_STANDARD = os.path.join(SKRIPT_ORDNER, ".medicinal_plants_cache.json")
RECHERCHE_STANDARD = os.path.join(PROJEKT_ORDNER, "data", "medicinal-plants-research.json")
KURATIERT_STANDARD = os.path.join(PROJEKT_ORDNER, "data", "medicinal-plants-curated.json")

# Wikipedia verlangt einen aussagekräftigen User-Agent. Bewusst generisch,
# ohne Namen oder E-Mail-Adresse.
HEADERS = {
    "User-Agent": "MedicinalPlantsJsonExport/3.0 (Lernprojekt; python-requests)"
}

PAUSE = 2.0          # Sekunden zwischen API-Anfragen (Wikipedia nicht überlasten)
MAX_VERSUCHE = 6     # Versuche pro Anfrage, wenn Wikipedia "zu viele Anfragen" meldet
MAX_ZEICHEN = 450    # Maximale Länge des Anwendungstextes pro Pflanze
MAX_SAETZE = 3       # Höchstens so viele Sätze pro Anwendungstext

# Spaltenüberschriften der Wikipedia-Tabelle
COL_BOTANISCH = "Botanischer Name"
COL_TRIVIAL = "Trivialname"
COL_LATEIN = "Lateinischer Name"
COL_GRUPPE = "Arzneimittelgruppe"
COL_BILD = "Bild"

# Platzhalter in der Liste, die "kein Trivialname" bedeuten
KEIN_NAME = {"n.n.", "n. n.", "-", "–", "?"}

# Vorschaubild-Pfad -> Original (siehe bild_aus_zelle)
THUMB_RE = re.compile(
    r"/wikipedia/(?P<projekt>[^/]+)/thumb/(?P<hash>[0-9a-f]/[0-9a-f]{2})/(?P<datei>[^/]+)/"
)
ORIGINAL_RE = re.compile(
    r"/wikipedia/(?P<projekt>[^/]+)/(?P<hash>[0-9a-f]/[0-9a-f]{2})/(?P<datei>[^/?]+)"
)


# ---------------------------------------------------------------------------
# 1. Die Liste einlesen
# ---------------------------------------------------------------------------

def zellentext(zelle) -> str:
    """Sichtbarer Text einer Tabellenzelle, ohne Fußnoten wie [1]."""
    if zelle is None:
        return ""
    for fussnote in zelle.select("sup.reference"):
        fussnote.decompose()
    text = zelle.get_text(separator=" ", strip=True)
    return re.sub(r"\s+", " ", text)


def bild_aus_zelle(zelle) -> str:
    """
    Direkte URL der Originaldatei auf upload.wikimedia.org.
    Im HTML steht nur ein Vorschaubild; dessen Pfad enthält Projekt,
    Hash-Ordner und Dateinamen des Originals.
    """
    img = zelle.find("img") if zelle is not None else None
    if img is None:
        return ""
    treffer = THUMB_RE.search(img.get("src", "")) or ORIGINAL_RE.search(img.get("src", ""))
    if treffer:
        return (f"https://upload.wikimedia.org/wikipedia/"
                f"{treffer['projekt']}/{treffer['hash']}/{treffer['datei']}")
    link = img.find_parent("a")
    return urljoin(LISTEN_URL, link["href"]) if link and link.get("href") else ""


def artikellinks(zelle) -> list:
    """Titel aller Artikel, auf die die Zelle verlinkt – ohne Rotlinks."""
    titel = []
    if zelle is None:
        return titel
    for link in zelle.find_all("a", href=True):
        href = link["href"]
        if "new" in (link.get("class") or []) or "redlink=1" in href:
            continue  # Rotlink: Artikel existiert nicht
        pfad = urlparse(urljoin(LISTEN_URL, href)).path
        if not pfad.startswith("/wiki/"):
            continue
        name = unquote(pfad[len("/wiki/"):]).replace("_", " ")
        if ":" not in name:  # keine Datei-, Kategorie- usw. Seiten
            titel.append(name)
    return titel


def liste_auslesen(html: str) -> list:
    soup = BeautifulSoup(html, "html.parser")
    tabelle = None
    for kandidat in soup.find_all("table", class_="wikitable"):
        if COL_BOTANISCH in [zellentext(th) for th in kandidat.find_all("th")]:
            tabelle = kandidat
            break
    if tabelle is None:
        sys.exit("Tabelle mit 'Botanischer Name' nicht gefunden – hat sich die Seite geändert?")

    zeilen = tabelle.find_all("tr")
    kopf = [zellentext(th) for th in next(z for z in zeilen if z.find("th")).find_all(["th", "td"])]
    try:
        i_bot, i_triv, i_bild = (kopf.index(COL_BOTANISCH), kopf.index(COL_TRIVIAL),
                                 kopf.index(COL_BILD))
    except ValueError as fehler:
        sys.exit(f"Erwartete Spalte fehlt im Tabellenkopf: {fehler}")
    i_lat = kopf.index(COL_LATEIN) if COL_LATEIN in kopf else None
    i_gruppe = kopf.index(COL_GRUPPE) if COL_GRUPPE in kopf else None

    pflanzen = []
    for zeile in zeilen:
        zellen = zeile.find_all("td")
        # Kopfzeile und Buchstaben-Zwischenzeilen ("A", "B", …) überspringen
        if len(zellen) <= max(i_bot, i_triv, i_bild):
            continue

        def zelle(i):
            return zellen[i] if i is not None and i < len(zellen) else None

        # Links zuerst lesen (zellentext entfernt Fußnoten aus der Zelle).
        # Reihenfolge: lateinische Namen vor dem Trivialnamen.
        links = artikellinks(zelle(i_bot)) + artikellinks(zelle(i_lat)) + artikellinks(zelle(i_triv))

        botanisch = zellentext(zelle(i_bot))
        trivial = zellentext(zelle(i_triv))
        if trivial.lower() in KEIN_NAME:
            trivial = ""
        if not botanisch and not trivial:
            continue

        pflanzen.append({
            "trivial": trivial,
            "botanisch": botanisch,
            "gruppe": zellentext(zelle(i_gruppe)),
            "links": list(dict.fromkeys(links)),  # Duplikate entfernen, Reihenfolge behalten
            "bild": bild_aus_zelle(zelle(i_bild)),
            "anwendung": "",
            "quelle": None,  # {"label": …, "url": …}
        })
    return pflanzen


# ---------------------------------------------------------------------------
# 2. Wikipedia-API (mit Zwischenspeicher)
# ---------------------------------------------------------------------------

class Wikipedia:
    """
    Kleine Hilfsklasse für die MediaWiki-API.
    Antworten werden in einer JSON-Datei zwischengespeichert, damit ein
    zweiter Lauf nicht alles erneut herunterladen muss.
    """

    def __init__(self, cache_datei):
        self.session = requests.Session()
        self.session.headers.update(HEADERS)
        self.cache_datei = cache_datei
        self.cache = {}
        if cache_datei and os.path.exists(cache_datei):
            with open(cache_datei, encoding="utf-8") as datei:
                self.cache = json.load(datei)

    def speichern(self):
        if self.cache_datei:
            with open(self.cache_datei, "w", encoding="utf-8") as datei:
                json.dump(self.cache, datei, ensure_ascii=False)

    def _anfrage(self, params):
        """
        Schickt eine API-Anfrage. Meldet Wikipedia "zu viele Anfragen" (429)
        oder "überlastet" (503), wird gewartet und es erneut versucht.
        """
        params = {"action": "query", "format": "json", "formatversion": "2", **params}
        for versuch in range(1, MAX_VERSUCHE + 1):
            try:
                antwort = self.session.get(API_URL, params=params, timeout=30)
                if antwort.status_code in (429, 503) and versuch < MAX_VERSUCHE:
                    wartezeit = self._wartezeit(antwort, versuch)
                    print(f"  Wikipedia bremst (Status {antwort.status_code}) – warte "
                          f"{wartezeit} s, dann Versuch {versuch + 1}/{MAX_VERSUCHE} …",
                          file=sys.stderr)
                    time.sleep(wartezeit)
                    continue
                antwort.raise_for_status()
                return antwort.json()
            except (requests.RequestException, ValueError) as fehler:
                print(f"  Warnung: API-Anfrage fehlgeschlagen ({fehler})", file=sys.stderr)
                return None
            finally:
                time.sleep(PAUSE)
        return None

    @staticmethod
    def _wartezeit(antwort, versuch):
        """
        Wie lange warten? Wikipedia schickt oft den Header 'Retry-After'
        (Sekunden) mit – den nehmen wir. Sonst verdoppeln wir die Wartezeit
        mit jedem Versuch: 10, 20, 40, 80 … Sekunden (höchstens 5 Minuten).
        """
        angabe = antwort.headers.get("Retry-After", "")
        if angabe.isdigit():
            return min(int(angabe), 300)
        return min(10 * 2 ** (versuch - 1), 300)

    def artikel(self, titel):
        """
        Holt Volltext, Hauptbild und Begriffsklärungs-Markierung eines Artikels
        in EINER Anfrage. Gibt None zurück, wenn es den Artikel nicht gibt.
        """
        schluessel = "artikel:" + titel
        if schluessel not in self.cache:
            daten = self._anfrage({
                "prop": "extracts|pageimages|pageprops",
                "explaintext": "1",          # reiner Text statt HTML
                "exsectionformat": "wiki",   # Überschriften als "== Titel =="
                "piprop": "original",        # Original-Bild-URL
                "ppprop": "disambiguation",  # ist es eine Begriffsklärung?
                "redirects": "1",            # Weiterleitungen folgen
                "titles": titel,
            })
            if daten is None:
                return None  # Fehler nicht cachen, beim nächsten Lauf erneut versuchen
            seiten = daten.get("query", {}).get("pages", [])
            seite = seiten[0] if seiten else {}
            if not seite or seite.get("missing") or seite.get("invalid"):
                self.cache[schluessel] = None
            else:
                self.cache[schluessel] = {
                    "titel": seite["title"],
                    "text": seite.get("extract", ""),
                    "bild": seite.get("original", {}).get("source", ""),
                    "begriffsklaerung": "disambiguation" in seite.get("pageprops", {}),
                }
        return self.cache[schluessel]

    def suche(self, begriff):
        """Volltextsuche auf de.wikipedia.org, liefert bis zu 3 Artikeltitel."""
        schluessel = "suche:" + begriff
        if schluessel not in self.cache:
            daten = self._anfrage({
                "list": "search",
                "srsearch": f'"{begriff}"',  # exakte Wortfolge
                "srnamespace": "0",
                "srlimit": "3",
            })
            if daten is None:
                return []
            self.cache[schluessel] = [t["title"] for t in daten.get("query", {}).get("search", [])]
        return self.cache[schluessel]


def kurzname(botanisch: str) -> str:
    """'Achillea millefolium L. agg.' -> 'Achillea millefolium' (Gattung + Art)."""
    return " ".join(botanisch.split()[:2])


def passender_artikel(wiki, pflanze):
    """
    Sucht den Artikel zur Pflanze. Gibt (artikel, art) zurück, wobei art
    "verlinkt" oder "recherchiert" ist – oder (None, "") wenn nichts passt.
    """
    # a) Links aus der Liste (Begriffsklärungen überspringen)
    for titel in pflanze["links"]:
        artikel = wiki.artikel(titel)
        if artikel and not artikel["begriffsklaerung"]:
            return artikel, "verlinkt"

    # b) Selbst recherchieren über den botanischen Namen
    name = kurzname(pflanze["botanisch"])
    if not name:
        return None, ""
    # Viele Arten haben eine Weiterleitung vom botanischen Namen auf den Artikel.
    kandidaten = [name] + wiki.suche(name)
    for titel in dict.fromkeys(kandidaten):
        artikel = wiki.artikel(titel)
        # Nur akzeptieren, wenn der botanische Name im Text vorkommt –
        # sonst könnte die Suche einen unpassenden Artikel liefern.
        if (artikel and not artikel["begriffsklaerung"]
                and name.lower() in artikel["text"].lower()):
            return artikel, "recherchiert"
    return None, ""


# ---------------------------------------------------------------------------
# 3. Anwendung aus dem Artikeltext herausziehen
# ---------------------------------------------------------------------------
#
# Idee: Jeder Satz des Artikels bekommt Punkte – je mehr er über medizinische
# Nutzung sagt, desto mehr. Die besten Sätze (in ihrer ursprünglichen
# Reihenfolge) ergeben den Anwendungstext.

# Starke Hinweise auf medizinische Nutzung: je 2 Punkte
MED_STARK = re.compile(
    r"heilpflanze|heilkraut|heilkräuter|heilkunde|heilmittel|heilwirkung|heilend|"
    r"arznei|droge\b|drogen\b|medizin|phytotherap|kommission e|volksheil|naturheil|"
    r"homöopath|indikation|therapeut|pharmazeut|offizinell|wirkstoff",
    re.I,
)
# Wirkungen, Beschwerden, Zubereitungen: je 1 Punkt
MED_WIRKUNG = re.compile(
    r"entzündung|husten|bronchi|erkältung|fieber|verdauung|magen|darm\b|darms|darmtrakt|"
    r"galle\b|gallen(?:blase|wege|fluss|säure)|leber|niere|harn|blase|schmerz|krampf|"
    r"wunde|wundheil|haut(?:krank|ausschlag|leiden)|ekzem|rheuma|gicht|durchfall|"
    r"verstopfung|abführ|schlafstörung|einschlaf|beruhig|nervös|herz(?!förm)|kreislauf|"
    r"blutdruck|blutung|menstruation|wechseljahr|übelkeit|erbrechen|appetit|"
    r"antibakteriell|antimikrobiell|antiviral|antiseptisch|desinfizier|adstringier|"
    r"harntreibend|schweißtreibend|schleimlösend|auswurf|\btee\b|aufguss|tinktur|salbe|"
    r"umschlag|extrakt|behandl|linder|beschwerden|leiden\b|erkrankung|gift|"
    r"wirkt|wirkung|wirkend|wirksam",
    re.I,
)
# Hinweise, dass es NICHT um Heilwirkung geht: je -2 Punkte
NICHT_MED = re.compile(
    r"schädling|resistent|holz|forstwirt|zierpflanze|ziergehölz|zierstrauch|bienenweide|"
    r"futterpflanze|winterhart|raupe|schmetterling|bestäub|gallwespe|chromosom|"
    r"gartenbau|sorte[n]?\b|aussaat|keimung",
    re.I,
)

# Abschnittsüberschriften -> Punkte für jeden Satz darin
UEBERSCHRIFT_MED = re.compile(r"heil|medizin|arznei|pharma|therap|droge|wirkung", re.I)
UEBERSCHRIFT_NUTZ = re.compile(r"verwendung|nutzung|anwendung", re.I)
UEBERSCHRIFT_UNPASSEND = re.compile(
    r"beschreibung|merkmal|erscheinungsbild|vorkommen|verbreitung|standort|systematik|"
    r"taxonomie|ökologie|etymologie|name|bestäubung|anbau|kultur|krankheiten und schädlinge",
    re.I,
)
UEBERSCHRIFT_IGNORIEREN = re.compile(
    r"nachweis|literatur|weblink|beleg|siehe auch|quelle|anmerkung|einzelnachweis", re.I
)

# Sätze, die mit diesen Wörtern beginnen, beziehen sich meist auf den Satz
# davor ("Sie …", "Dabei …") und sind allein schwer verständlich.
BEZUG_ANFANG = re.compile(
    r"^(sie|er|es|dies\w*|diese\w*|dabei|daher|deshalb|dadurch|außerdem|ferner|"
    r"zudem|auch|ihm|ihr|ihre\w*|sein\w*|dazu|hierzu|darüber hinaus)\b",
    re.I,
)

# Abkürzungen, nach deren Punkt KEIN neuer Satz beginnt ("z. B.", "u. a." …)
ABKUERZUNGEN = {
    "bzw", "ca", "etc", "evtl", "ggf", "inkl", "insb", "lat", "griech", "sog", "vgl",
    "usw", "chr", "jh", "jhd", "dr", "prof", "st", "nr", "abb", "spp", "subsp", "ssp",
    "var", "agg", "syn", "cf", "mill", "hrsg", "bzgl", "max", "min", "mind", "evtl",
}


def abschnitte(text: str) -> list:
    """
    Zerlegt den Artikeltext in Abschnitte: [(überschrift, text), …].
    Die Einleitung bekommt die Überschrift "". Überschriften wie
    "== Verwendung ==" werden dabei entfernt.
    """
    teile = re.split(r"^(=+) *(.*?) *\1 *$", text, flags=re.M)
    # teile = [einleitung, "==", "Titel", inhalt, "===", "Titel", inhalt, …]
    ergebnis = [("", teile[0])]
    for i in range(1, len(teile) - 2, 3):
        ergebnis.append((teile[i + 1].strip(), teile[i + 2]))
    return ergebnis


def saetze(text: str) -> list:
    """
    Teilt Text in Sätze. Nach Abkürzungen ("z. B.", "u. a.", "ca.") und
    Ordnungszahlen ("12. Jahrhundert") wird NICHT getrennt.
    """
    ergebnis = []
    for absatz in text.split("\n"):
        absatz = re.sub(r"\s+", " ", absatz).strip()
        if not absatz:
            continue
        stuecke = re.split(r"(?<=[.!?])\s+(?=[A-ZÄÖÜ„\"(])", absatz)
        aktuell = ""
        for stueck in stuecke:
            aktuell = f"{aktuell} {stueck}".strip() if aktuell else stueck
            letztes_wort = re.search(r"(\S+)\.$", aktuell)
            wort = letztes_wort.group(1).lower() if letztes_wort else ""
            ist_abkuerzung = (
                len(wort) == 1                      # "z.", "B.", "L."
                or re.fullmatch(r"\d{1,2}", wort)  # "12." Jahrhundert
                or wort in ABKUERZUNGEN
            )
            if not ist_abkuerzung:
                ergebnis.append(aktuell)
                aktuell = ""
        if aktuell:
            ergebnis.append(aktuell)
    return ergebnis


def satz_punkte(satz: str, ueberschrift: str) -> int:
    """Wie medizinisch aussagekräftig ist ein Satz? (höher = besser)"""
    stark = {m.lower() for m in MED_STARK.findall(satz)}
    wirkung = {m.lower() for m in MED_WIRKUNG.findall(satz)}
    nicht = NICHT_MED.findall(satz)

    # Ohne jeden medizinischen Hinweis ist der Satz nicht brauchbar
    if not stark and len(wirkung) < 2:
        return 0

    punkte = 2 * min(len(stark), 2) + min(len(wirkung), 3) - 2 * len(nicht)
    if UEBERSCHRIFT_MED.search(ueberschrift):
        punkte += 2
    elif UEBERSCHRIFT_NUTZ.search(ueberschrift):
        punkte += 1
    elif UEBERSCHRIFT_UNPASSEND.search(ueberschrift):
        punkte -= 2
    if BEZUG_ANFANG.match(satz):
        punkte -= 1
    if len(satz) < 40:  # Satzfetzen
        punkte -= 1
    return punkte


def anwendung_aus_artikel(text: str, min_punkte: int = 3):
    """
    Gibt (anwendungstext, punkte) zurück. punkte = Bewertung des besten
    Satzes; 0 bedeutet: nichts Medizinisches gefunden.
    Es werden nur Sätze mit mindestens `min_punkte` Punkten verwendet.
    """
    kandidaten = []  # (punkte, position, satz)
    position = 0
    for ueberschrift, inhalt in abschnitte(text):
        if UEBERSCHRIFT_IGNORIEREN.search(ueberschrift):
            continue
        for satz in saetze(inhalt):
            position += 1
            punkte = satz_punkte(satz, ueberschrift)
            if punkte >= min_punkte and len(satz) <= MAX_ZEICHEN:
                kandidaten.append((punkte, position, satz))

    if not kandidaten:
        return "", 0

    # Beste Sätze zuerst (bei Gleichstand der frühere), solange sie passen …
    kandidaten.sort(key=lambda k: (-k[0], k[1]))
    auswahl, laenge = [], 0
    for punkte, position, satz in kandidaten:
        if len(auswahl) == MAX_SAETZE:
            break
        if laenge + len(satz) + 1 > MAX_ZEICHEN:
            continue
        auswahl.append((position, satz))
        laenge += len(satz) + 1

    # … dann wieder in die Reihenfolge des Artikels bringen
    auswahl.sort()
    return " ".join(satz for _, satz in auswahl), kandidaten[0][0]


def anwendung_aus_liste(gruppe: str) -> str:
    """
    Text aus der Listenspalte "Arzneimittelgruppe", ohne Literaturangaben wie
    "(Bundesanzeiger Nr. 22a vom 1. Februar 1990)" oder "(H. Schilcher … S. 287)".
    """
    text = re.sub(
        r"\s*\([^()]*(?:Bundesanzeiger|Schilcher|Leitfaden|Seite|S\. ?\d|ISBN|Auflage)[^()]*\)",
        "", gruppe,
    )
    text = re.sub(r",\s*[A-ZÄÖÜ][a-zäöüß]+ u\. a\.:\s*", ". ", text)  # ", Schilcher u. a.:"
    text = re.sub(r"\s+([:;,.])", r"\1", text)      # "Kommission E :" -> "Kommission E:"
    text = re.sub(r":\s*:", ":", text)               # "Erfahrungsheilkunde: :" -> "…:"
    text = re.sub(r":(?=\S)", ": ", text).strip()   # "):Hämatom" -> ": Hämatom"

    ergebnis = ""
    for satz in saetze(text):
        if len(ergebnis) + len(satz) + 1 > MAX_ZEICHEN:
            break
        ergebnis = f"{ergebnis} {satz}".strip()
    if not ergebnis and text:  # schon der erste Satz ist zu lang
        ergebnis = text[:MAX_ZEICHEN - 1].rsplit(" ", 1)[0] + " …"
    return ergebnis


def anwendung_bestimmen(pflanze, artikel, art):
    """
    Entscheidet, welcher Text in die Spalte "Anwendung" kommt:
    1. medizinisch aussagekräftige Sätze aus dem Artikel,
    2. sonst der Text aus der Liste ("Arzneimittelgruppe"),
    3. sonst schwächere Sätze aus dem Artikel (auch solche mit nur 2 Punkten),
    4. sonst nichts – lieber kein Text als einer über Holz oder Gartenbau.
    """
    artikel_text, punkte = anwendung_aus_artikel(artikel["text"]) if artikel else ("", 0)
    artikel_quelle = None
    if artikel:
        artikel_quelle = {
            "label": ("Wikipedia" if art == "verlinkt" else "Wikipedia (recherchiert)")
                     + f": {artikel['titel']}",
            "url": ARTIKEL_URL + artikel["titel"].replace(" ", "_"),
        }

    if artikel_text and punkte >= 5:
        return artikel_text, artikel_quelle
    if pflanze["gruppe"]:
        return anwendung_aus_liste(pflanze["gruppe"]), {
            "label": "Wikipedia: Liste von Heilpflanzen", "url": LISTEN_URL,
        }
    if artikel_text:
        return artikel_text, artikel_quelle
    if artikel:
        schwacher_text, _ = anwendung_aus_artikel(artikel["text"], min_punkte=2)
        if schwacher_text:
            return schwacher_text, artikel_quelle
    return "", None


# ---------------------------------------------------------------------------
# 4. JSON für die Website erzeugen
# ---------------------------------------------------------------------------

# Original-URL auf upload.wikimedia.org -> Projekt ("commons"/"de") und Dateiname
UPLOAD_RE = re.compile(
    r"^https://upload\.wikimedia\.org/wikipedia/(?P<projekt>[^/]+)/[0-9a-f]/[0-9a-f]{2}/(?P<datei>[^/?]+)$"
)


def slug(text: str) -> str:
    """'Achillea millefolium' -> 'achillea-millefolium' (für React-Keys/Anker)."""
    text = text.lower().replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("ß", "ss")
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-") or "pflanze"


def bild_infos(url: str):
    """
    Gibt (bild_url, dateiseite) zurück.
    - bild_url: direkte Bilddatei für <Image src=…>, sonst None
    - dateiseite: Seite mit Urheber und Lizenz des Bildes, sonst None
    """
    if not url:
        return None, None
    # Bilder aus der API haben Zusätze wie "?utm_source=…" – die brauchen wir nicht.
    url = url.split("?", 1)[0]
    treffer = UPLOAD_RE.match(url)
    if not treffer:
        # Notlösung aus der Liste: Link auf die Dateiseite, aber keine Bilddatei
        return None, url
    datei = treffer["datei"]
    if treffer["projekt"] == "commons":
        return url, f"https://commons.wikimedia.org/wiki/File:{datei}"
    return url, f"https://{treffer['projekt']}.wikipedia.org/wiki/Datei:{datei}"


def recherche_laden(pfad) -> dict:
    """
    Liest die von Hand recherchierten Anwendungstexte:
    {"<id>": {"useCase": "…", "source": {"label": "…", "url": "…"}}, …}
    """
    if not pfad or not os.path.exists(pfad):
        return {}
    with open(pfad, encoding="utf-8") as datei:
        return json.load(datei)


def als_json(pflanzen, recherche=None) -> list:
    """
    Wandelt die Pflanzen in die Form des TypeScript-Typs `Plant`
    (siehe lib/plant.ts) um. Die Feldnamen müssen dazu passen!
    Leere Anwendungen werden aus `recherche` ergänzt.
    """
    recherche = recherche or {}
    ergebnis, vergeben = [], set()
    for p in pflanzen:
        # Eindeutige ID, auch wenn ein botanischer Name doppelt vorkommt
        basis = slug(p["botanisch"] or p["trivial"])
        pid, nr = basis, 2
        while pid in vergeben:
            pid, nr = f"{basis}-{nr}", nr + 1
        vergeben.add(pid)

        anwendung, quelle = p["anwendung"], p["quelle"]
        if not anwendung and pid in recherche:
            anwendung = recherche[pid]["useCase"]
            quelle = recherche[pid]["source"]

        bild, bildseite = bild_infos(p["bild"])
        ergebnis.append({
            "id": pid,
            "title": p["trivial"],
            "scientificTitle": p["botanisch"],
            "useCase": anwendung,
            "picture": bild,
            "pictureSource": bildseite,
            "pictureCredit": None,  # nur bei Bildern außerhalb von Wikimedia (siehe kuratiert_anwenden)
            "sources": [quelle] if anwendung and quelle else [],
            "evidence": None,   # wird von kuratiert_anwenden() gesetzt
            "areas": [],        # dito
            "otherSpecies": [],
        })
    return ergebnis


# Verwandte Arten, die auf der Website nur EINEN Eintrag bekommen:
# ID des Haupteintrags → Gattung. Alle anderen Arten dieser Gattung gehen im
# Haupteintrag auf. Gattungen mit deutlich verschiedenen Heilpflanzen
# (z. B. Allium: Knoblauch/Bärlauch, Papaver: Schlaf-/Klatschmohn) stehen
# absichtlich NICHT hier. Einträge derselben Art (z. B. Artischocke und Cardy,
# beide Cynara cardunculus) werden immer zusammengefasst.
ZUSAMMENFASSEN = {
    "achillea-millefolium": "Achillea",       # Schafgarben
    "acorus-calamus": "Acorus",               # Kalmus
    "aesculus-hippocastanum": "Aesculus",     # Rosskastanien
    "aquilegia-vulgaris": "Aquilegia",        # Akeleien
    "betonica-officinalis": "Betonica",       # Betonien
    "betula-spec": "Betula",                  # Birken
    "boswellia-spec": "Boswellia",            # Weihrauch
    "cannabis-indica": "Cannabis",            # Hanf
    "clinopodium-vulgare": "Clinopodium",     # Bergminzen / Wirbeldost
    "colchicum-autumnale": "Colchicum",       # Zeitlosen
    "echinacea-purpurea": "Echinacea",        # Sonnenhut
    "hamamelis-spec": "Hamamelis",            # Zaubernuss
    "hypericum-perforatum": "Hypericum",      # Johanniskraut
    "malva-sylvestris": "Malva",              # Malven
    "matricaria-chamomilla": "Matricaria",    # Kamillen
    "paeonia-officinalis": "Paeonia",         # Pfingstrosen
    "sanguisorba-officinalis": "Sanguisorba", # Wiesenknopf
    "symphytum-officinale": "Symphytum",      # Beinwell
    "thymus-vulgaris": "Thymus",              # Thymian
    "urtica-dioica": "Urtica",                # Brennnesseln
}


def _gattung(eintrag) -> str:
    return eintrag["scientificTitle"].split()[0] if eintrag["scientificTitle"] else ""


def _art(eintrag) -> str:
    """'Mentha × piperita' → 'mentha piperita' (Gattung + Art, ohne Zusätze)"""
    woerter = [w for w in eintrag["scientificTitle"].lower().split() if w != "×"]
    return " ".join(woerter[:2])


def zusammenfassen(daten) -> list:
    """
    Fasst verwandte Arten zu einem Eintrag zusammen. Der Haupteintrag behält
    seinen Namen, Text und sein Bild; die übrigen Arten landen in
    "otherSpecies". Fehlt dem Haupteintrag Text oder Bild, wird es von einer
    der zusammengefassten Arten übernommen.
    """
    ids = {e["id"] for e in daten}
    gattung_zu_haupt = {}
    for haupt_id, gattung in ZUSAMMENFASSEN.items():
        if haupt_id in ids:
            gattung_zu_haupt[gattung] = haupt_id
        else:
            print(f"  Hinweis: Haupteintrag '{haupt_id}' nicht gefunden – "
                  f"{gattung} wird nicht zusammengefasst.", file=sys.stderr)

    # Zu welchem Haupteintrag gehört jeder Eintrag? (sonst zu sich selbst)
    erste_der_art = {}
    haupt_von = {}
    for e in daten:
        erste_der_art.setdefault(_art(e), e["id"])
        haupt_von[e["id"]] = gattung_zu_haupt.get(_gattung(e), erste_der_art[_art(e)])

    nach_id = {e["id"]: e for e in daten}
    ergebnis = []
    for e in daten:
        haupt = nach_id[haupt_von[e["id"]]]
        if e is haupt:
            ergebnis.append(haupt)
            continue
        haupt["otherSpecies"].append(
            {"title": e["title"], "scientificTitle": e["scientificTitle"]})
        if not haupt["useCase"] and e["useCase"]:
            haupt["useCase"], haupt["sources"] = e["useCase"], e["sources"]
        if not haupt["picture"] and e["picture"]:
            haupt["picture"], haupt["pictureSource"] = e["picture"], e["pictureSource"]
    return ergebnis


def kuratiert_anwenden(daten, kuratiert) -> list:
    """
    Ersetzt Anwendungstext und Quellen durch die überarbeitete Fassung aus
    data/medicinal-plants-curated.json und übernimmt Evidenzstufe und Anwendungsgebiete:
    {"<id>": {"useCase": "…", "evidence": "belegt|traditionell|volksmedizin|keine",
              "areas": ["Verdauung & Magen", …],
              "sources": [{"label": "…", "url": "…"}, …],
              "picture": "…", "pictureSource": "…", "pictureCredit": "…"}, …}
    "picture"/"pictureSource" sind optional: Damit wird eine Zeichnung aus der
    Wikipedia-Liste durch ein echtes Foto ersetzt. "pictureCredit" (Urheber und Lizenz)
    ist nur nötig, wenn das Foto nicht von Wikimedia Commons stammt.
    Läuft NACH zusammenfassen(), die IDs sind also die der Haupteinträge.
    """
    ids = {e["id"] for e in daten}
    for pid in kuratiert:
        if pid not in ids:
            print(f"  Hinweis: überarbeiteter Text für '{pid}' passt zu keinem Eintrag.",
                  file=sys.stderr)
    for e in daten:
        if e["id"] in kuratiert:
            e["useCase"] = kuratiert[e["id"]]["useCase"]
            e["sources"] = kuratiert[e["id"]]["sources"]
            e["evidence"] = kuratiert[e["id"]].get("evidence")
            e["areas"] = kuratiert[e["id"]].get("areas", [])
            if kuratiert[e["id"]].get("picture"):
                e["picture"] = kuratiert[e["id"]]["picture"]
                e["pictureSource"] = kuratiert[e["id"]].get("pictureSource")
                e["pictureCredit"] = kuratiert[e["id"]].get("pictureCredit")
    return daten


# Einträge, die bewusst NICHT auf die Website sollen: ID → Grund
AUSGESCHLOSSEN = {
    "jateorhiza-palmata": "kein echtes Foto der Pflanze verfügbar (Kalumba)",
}


def ohne_trivialnamen_entfernen(daten) -> list:
    """
    Entfernt Einträge ohne deutschen Trivialnamen (z. B. "Smilax officinalis"),
    nicht sicher bestimmbare Pflanzen ("nicht identifiziert", z. B. Silphium) und
    alle Einträge aus AUSGESCHLOSSEN.
    Auf der Website soll jeder Eintrag einen Trivialnamen UND einen botanischen Namen haben.
    """
    behalten = []
    for e in daten:
        if e["id"] in AUSGESCHLOSSEN:
            grund = AUSGESCHLOSSEN[e["id"]]
        elif not e["title"].strip() or e["title"].lower().startswith("nicht identifiziert"):
            grund = "kein Trivialname"
        else:
            behalten.append(e)
            continue
        print(f"  Entfernt ({grund}): {e['scientificTitle']}", file=sys.stderr)
    return behalten


# ---------------------------------------------------------------------------
# 5. Hauptprogramm
# ---------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(
        description="Wikipedia-Liste von Heilpflanzen als JSON für die Website exportieren")
    parser.add_argument("-o", "--output", default=JSON_STANDARD,
                        help="Zieldatei (Standard: data/medicinal-plants.json im Projektordner)")
    parser.add_argument("--cache", default=CACHE_STANDARD,
                        help="Zwischenspeicher für API-Antworten ('' = keiner)")
    parser.add_argument("--recherche", default=RECHERCHE_STANDARD,
                        help="Von Hand recherchierte Anwendungstexte ('' = keine)")
    parser.add_argument("--kuratiert", default=KURATIERT_STANDARD,
                        help="Überarbeitete Anwendungstexte, haben Vorrang ('' = keine)")
    parser.add_argument("--limit", type=int, default=0,
                        help="Nur die ersten N Pflanzen verarbeiten (zum Testen)")
    args = parser.parse_args()

    try:
        antwort = requests.get(LISTEN_URL, headers=HEADERS, timeout=30)
        antwort.raise_for_status()
    except requests.RequestException as fehler:
        sys.exit(f"Fehler beim Laden der Liste: {fehler}")

    pflanzen = liste_auslesen(antwort.text)
    if args.limit:
        pflanzen = pflanzen[:args.limit]

    wiki = Wikipedia(args.cache or None)
    try:
        for nr, p in enumerate(pflanzen, start=1):
            print(f"[{nr}/{len(pflanzen)}] {p['botanisch'] or p['trivial']}", file=sys.stderr)
            artikel, art = passender_artikel(wiki, p)
            p["anwendung"], p["quelle"] = anwendung_bestimmen(p, artikel, art)

            # Bild: nur aus dem Artikel nehmen, wenn die Liste keins hat
            if not p["bild"] and artikel and artikel["bild"]:
                p["bild"] = artikel["bild"]
    finally:
        wiki.speichern()  # auch bei Abbruch (Strg+C) den Fortschritt behalten

    daten = zusammenfassen(als_json(pflanzen, recherche_laden(args.recherche)))
    daten = ohne_trivialnamen_entfernen(daten)
    daten = kuratiert_anwenden(daten, recherche_laden(args.kuratiert))
    os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)
    with open(args.output, "w", encoding="utf-8") as datei:
        json.dump(daten, datei, ensure_ascii=False, indent=2)
        datei.write("\n")

    ohne_bild = sum(1 for p in daten if not p["picture"])
    ohne_anw = sum(1 for p in daten if not p["useCase"])
    print(f"\nFertig: {len(daten)} Einträge in {args.output} gespeichert "
          f"({len(pflanzen) - len(daten)} verwandte Arten zusammengefasst, "
          f"{ohne_anw} ohne Anwendung, {ohne_bild} ohne Bild).", file=sys.stderr)


if __name__ == "__main__":
    main()
