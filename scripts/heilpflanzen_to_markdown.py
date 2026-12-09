#!/usr/bin/env python3
"""
Heilpflanzen-Export – finale Version
====================================

Liest die Tabelle auf https://de.wikipedia.org/wiki/Liste_von_Heilpflanzen
und schreibt eine Markdown-Tabelle mit vier Spalten:

    Trivialname | Botanischer Name | Anwendung | Bild

- Trivialname, Botanischer Name: direkt aus der Liste.
- Anwendung: aus dem Wikipedia-Artikel der Pflanze (Abschnitte wie
  "Verwendung als Heilpflanze", "Nutzung", "In der Heilkunde" …).
  Ist in der Zeile kein (brauchbarer) Artikel verlinkt, sucht das Skript
  selbst auf Wikipedia nach dem botanischen Namen. Findet es im Artikel
  nichts, wird der Text aus der Listenspalte "Arzneimittelgruppe" genommen.
- Bild: 1. Bild aus der Liste, 2. Hauptbild des Artikels, 3. "Kein Bild gefunden".

Benötigte Pakete:  pip install requests beautifulsoup4

Aufruf (Beispiele):
    python heilpflanzen_to_markdown.py
    python heilpflanzen_to_markdown.py -o meine_liste.md
    python heilpflanzen_to_markdown.py --limit 10      # zum Testen nur 10 Pflanzen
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

# Wikipedia verlangt einen aussagekräftigen User-Agent. Bewusst generisch,
# ohne Namen oder E-Mail-Adresse.
HEADERS = {
    "User-Agent": "HeilpflanzenMarkdownExport/2.0 (Lernprojekt; python-requests)"
}

PAUSE = 0.3          # Sekunden zwischen API-Anfragen (Wikipedia nicht überlasten)
MAX_ZEICHEN = 450    # Maximale Länge des Anwendungstextes pro Pflanze

# Spaltenüberschriften der Wikipedia-Tabelle
COL_BOTANISCH = "Botanischer Name"
COL_TRIVIAL = "Trivialname"
COL_LATEIN = "Lateinischer Name"
COL_GRUPPE = "Arzneimittelgruppe"
COL_BILD = "Bild"

# Platzhalter in der Liste, die "kein Trivialname" bedeuten
KEIN_NAME = {"n.n.", "n. n.", "-", "–", "?"}

# Überschriften, die auf medizinische Nutzung hindeuten (höchste Priorität) …
MED_UEBERSCHRIFT = re.compile(r"heil|medizin|arznei|pharma|therap|droge|volksmedizin", re.I)
# … und allgemeine Nutzungs-Überschriften (zweite Wahl)
NUTZ_UEBERSCHRIFT = re.compile(r"verwendung|nutzung|anwendung|wirkung", re.I)
# Abschnitte ohne Inhalt für uns
IGNORIEREN = re.compile(r"nachweis|literatur|weblink|beleg|siehe auch", re.I)
# Wörter, an denen man medizinisch relevante Sätze erkennt
MED_SATZ = re.compile(
    r"heil|arznei|medizin|wirk|gegen |behandl|beschwerde|entzünd|husten|tee|droge|"
    r"verdauung|schmerz|krampf|kommission e|phytotherap|indikation|haut|magen|"
    r"galle|leber|niere|harn|erkältung|schlaf|beruhig|wunde",
    re.I,
)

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
        bild = bild_aus_zelle(zelle(i_bild))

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
            "bild": bild,
            "bild_quelle": "liste" if bild else "",
            "anwendung": "",
            "anwendung_quelle": "",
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
        params = {"action": "query", "format": "json", "formatversion": "2", **params}
        try:
            antwort = self.session.get(API_URL, params=params, timeout=30)
            antwort.raise_for_status()
            return antwort.json()
        except (requests.RequestException, ValueError) as fehler:
            print(f"  Warnung: API-Anfrage fehlgeschlagen ({fehler})", file=sys.stderr)
            return None
        finally:
            time.sleep(PAUSE)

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

def abschnitte(text: str) -> list:
    """
    Zerlegt den Artikeltext in Abschnitte: [(ebene, überschrift, text), …].
    Der Text eines Abschnitts umfasst auch seine Unterabschnitte.
    """
    teile = re.split(r"^(=+) (.*?) \1\s*$", text, flags=re.M)
    # teile = [einleitung, "==", "Titel", inhalt, "===", "Titel", inhalt, …]
    roh = [(len(teile[i]), teile[i + 1].strip(), teile[i + 2])
           for i in range(1, len(teile) - 2, 3)]
    ergebnis = []
    for i, (ebene, titel, inhalt) in enumerate(roh):
        gesamt = [inhalt]
        for unter_ebene, unter_titel, unter_inhalt in roh[i + 1:]:
            if unter_ebene <= ebene:
                break
            gesamt.append(unter_inhalt)
        ergebnis.append((ebene, titel, " ".join(gesamt)))
    return ergebnis


def saetze(text: str) -> list:
    """Teilt Text grob in Sätze (Satzende + Großbuchstabe danach)."""
    text = re.sub(r"\s+", " ", text).strip()
    return [s for s in re.split(r"(?<=[.!?])\s+(?=[A-ZÄÖÜ])", text) if len(s) > 20]


def kuerzen(saetze_liste, nur_medizinisch=False) -> str:
    """Nimmt Sätze (bevorzugt medizinische), bis MAX_ZEICHEN erreicht ist."""
    auswahl = [s for s in saetze_liste if MED_SATZ.search(s)]
    if not auswahl and not nur_medizinisch:
        auswahl = saetze_liste
    ergebnis = ""
    for satz in auswahl:
        if len(ergebnis) + len(satz) > MAX_ZEICHEN:
            if not ergebnis:  # schon der erste Satz ist zu lang
                ergebnis = satz[:MAX_ZEICHEN - 1].rsplit(" ", 1)[0] + " …"
            break
        ergebnis = f"{ergebnis} {satz}".strip()
    return ergebnis


def anwendung_aus_artikel(text: str) -> str:
    """Bester Abschnitt zur Anwendung; sonst medizinische Sätze aus dem ganzen Text."""
    bester, beste_punkte = None, 0
    for ebene, titel, inhalt in abschnitte(text):
        if IGNORIEREN.search(titel) or not inhalt.strip():
            continue
        punkte = 3 if MED_UEBERSCHRIFT.search(titel) else 2 if NUTZ_UEBERSCHRIFT.search(titel) else 0
        if punkte > beste_punkte:  # bei Gleichstand gewinnt der erste Abschnitt
            bester, beste_punkte = inhalt, punkte
    if bester:
        return kuerzen(saetze(bester))
    # Kein passender Abschnitt: im ganzen Text nur medizinische Sätze suchen
    return kuerzen(saetze(text), nur_medizinisch=True)


# ---------------------------------------------------------------------------
# 4. Markdown erzeugen
# ---------------------------------------------------------------------------

def md_escape(text: str) -> str:
    """'|' würde in einer Markdown-Tabelle eine neue Spalte beginnen."""
    return text.replace("\\", "\\\\").replace("|", "\\|").replace("\n", " ")


def als_markdown(pflanzen) -> str:
    zeilen = [
        "# Liste von Heilpflanzen",
        "",
        f"Quelle: <{LISTEN_URL}> und die jeweils genannten Wikipedia-Artikel "
        "(Lizenz CC BY-SA 4.0). Die Anwendungstexte sind automatisch gekürzte "
        "Auszüge und ersetzen keine ärztliche Beratung.",
        "",
        "¹ Bild stammt aus dem Wikipedia-Artikel, nicht aus der Liste.",
        "",
        "| Trivialname | Botanischer Name | Anwendung | Bild |",
        "| --- | --- | --- | --- |",
    ]
    for p in pflanzen:
        trivial = md_escape(p["trivial"]) if p["trivial"] else "–"
        botanisch = f"*{md_escape(p['botanisch'])}*" if p["botanisch"] else "–"

        if p["anwendung"]:
            anwendung = f"{md_escape(p['anwendung'])} _({md_escape(p['anwendung_quelle'])})_"
        else:
            anwendung = "Keine Angaben gefunden"

        if p["bild"]:
            name = md_escape(unquote(p["bild"].rsplit("/", 1)[-1]))
            bild = f"[{name}](<{p['bild']}>)" + (" ¹" if p["bild_quelle"] == "artikel" else "")
        else:
            bild = "Kein Bild gefunden"

        zeilen.append(f"| {trivial} | {botanisch} | {anwendung} | {bild} |")
    return "\n".join(zeilen) + "\n"


# ---------------------------------------------------------------------------
# 5. Hauptprogramm
# ---------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(description="Wikipedia-Liste von Heilpflanzen als Markdown exportieren")
    parser.add_argument("-o", "--output", default="heilpflanzen.md",
                        help="Zieldatei (Standard: heilpflanzen.md im aktuellen Ordner)")
    parser.add_argument("--cache", default=".heilpflanzen_cache.json",
                        help="Zwischenspeicher für API-Antworten ('' = keiner)")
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

            # Anwendung: Artikel -> Listenspalte "Arzneimittelgruppe"
            if artikel:
                p["anwendung"] = anwendung_aus_artikel(artikel["text"])
                quelle = "Wikipedia-Artikel" if art == "verlinkt" else "recherchiert, Wikipedia-Artikel"
                p["anwendung_quelle"] = f"{quelle} „{artikel['titel']}“"
            if not p["anwendung"] and p["gruppe"]:
                p["anwendung"] = kuerzen(saetze(p["gruppe"])) or p["gruppe"][:MAX_ZEICHEN]
                p["anwendung_quelle"] = "Liste von Heilpflanzen"

            # Bild: nur suchen, wenn die Liste keins hat
            if not p["bild"] and artikel and artikel["bild"]:
                p["bild"] = artikel["bild"]
                p["bild_quelle"] = "artikel"
    finally:
        wiki.speichern()  # auch bei Abbruch (Strg+C) den Fortschritt behalten

    with open(args.output, "w", encoding="utf-8") as datei:
        datei.write(als_markdown(pflanzen))

    ohne_bild = sum(1 for p in pflanzen if not p["bild"])
    ohne_anw = sum(1 for p in pflanzen if not p["anwendung"])
    print(f"\nFertig: {len(pflanzen)} Pflanzen in {args.output} gespeichert "
          f"({ohne_anw} ohne Anwendung, {ohne_bild} ohne Bild).", file=sys.stderr)


if __name__ == "__main__":
    main()
