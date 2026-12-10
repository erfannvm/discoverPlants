#!/usr/bin/env python3
"""
Poisonous Plants → JSON
=======================

Liest die Tabelle auf https://de.wikipedia.org/wiki/Liste_giftiger_Pflanzen
und schreibt für jede Pflanze einen Eintrag in data/poisonous-plants.json.
Diese Datei liest die Next.js-Seite /poisonous-plants ein (Typ `PoisonousPlant`
in lib/poisonous-plant.ts – wenn du hier ein Feld umbenennst, dort ebenfalls).

Was aus der Liste kommt (Spalten der Wikipedia-Tabelle):
- Wissenschaftlicher Name, Trivialname
- Einstufung        → "toxicity" (sehr-giftig / giftig / gering-giftig, siehe lib/toxicity.ts)
- Giftige Teile     → "toxicPartsText" (Originaltext) und "toxicParts" (Filterfelder)
- Wichtigste Wirkstoffe → "toxins"
- Folgen der Vergiftung → "symptoms"
- Bild              → "picture" und "pictureSource"

Ist eine Zelle leer, geht das Skript vor wie beim Heilpflanzen-Skript: Es sucht
den Wikipedia-Artikel der Pflanze (verlinkt oder über den botanischen Namen) und
nimmt die passendsten Sätze daraus. Der Artikel steht dann auch unter "sources".
Fehlt das Bild in der Liste, wird das Hauptbild des Artikels genommen.

Danach werden die recherchierten Ergänzungen aus data/poisonous-plants-researched.json
angewendet: Sie füllen Lücken, korrigieren unklare Angaben und bringen pro Pflanze einen
kurzen Hinweissatz ("note", medizinisch oder historisch) mit eigener Quelle.

Von Hand korrigierte Angaben gehören in data/poisonous-plants-curated.json
({"<id>": {"symptoms": "…", …}, …}). Sie haben Vorrang und bleiben bei jedem
neuen Lauf erhalten – data/poisonous-plants.json selbst wird überschrieben.

Benötigte Pakete:  pip install requests beautifulsoup4
Das Skript nutzt Hilfsfunktionen aus medicinal_plants_to_json.py (gleicher Ordner).

Aufruf (Beispiele):
    python poisonous_plants_to_json.py
    python poisonous_plants_to_json.py --limit 5            # zum Testen nur 5 Pflanzen

Danach die Bilder lokal speichern:
    node download_images.mjs
"""

import argparse
import json
import os
import re
import sys

import requests
from bs4 import BeautifulSoup

# Gemeinsame Bausteine aus dem Heilpflanzen-Skript wiederverwenden
from medicinal_plants_to_json import (
    ARTIKEL_URL,
    HEADERS,
    PROJEKT_ORDNER,
    SKRIPT_ORDNER,
    Wikipedia,
    abschnitte,
    artikellinks,
    bild_aus_zelle,
    bild_infos,
    passender_artikel,
    saetze,
    slug,
    zellentext,
)

LISTEN_URL = "https://de.wikipedia.org/wiki/Liste_giftiger_Pflanzen"
LISTEN_QUELLE = {"label": "Wikipedia: Liste giftiger Pflanzen", "url": LISTEN_URL}

JSON_STANDARD = os.path.join(PROJEKT_ORDNER, "data", "poisonous-plants.json")
KURATIERT_STANDARD = os.path.join(PROJEKT_ORDNER, "data", "poisonous-plants-curated.json")
RECHERCHE_STANDARD = os.path.join(PROJEKT_ORDNER, "data", "poisonous-plants-researched.json")
CACHE_STANDARD = os.path.join(SKRIPT_ORDNER, ".poisonous_plants_cache.json")

MAX_ZEICHEN = 400  # Höchstlänge eines Textes, der aus einem Artikel ergänzt wird
MAX_SAETZE = 2

# Spaltenüberschriften der Wikipedia-Tabelle
COL_BOTANISCH = "Wissenschaftlicher Name"
COL_TRIVIAL = "Trivialname"
COL_EINSTUFUNG = "Einstufung"
COL_TEILE = "Giftige Teile"
COL_WIRKSTOFFE = "Wichtigste Wirkstoffe"
COL_FOLGEN = "Folgen der Vergiftung"
COL_BILD = "Bild"

# ---------------------------------------------------------------------------
# 1. Giftigkeit und giftige Pflanzenteile einordnen
# ---------------------------------------------------------------------------

# Stufen von harmlos nach gefährlich. Nennt die Liste eine Spanne
# ("gering giftig – sehr giftig"), nehmen wir zur Sicherheit die höchste.
STUFEN = [
    ("gering-giftig", re.compile(r"(gering|leicht|schwach)\s*giftig", re.I)),
    ("giftig", re.compile(r"(?<![a-zäöüß])giftig", re.I)),
    ("sehr-giftig", re.compile(r"(sehr|stark|hoch|äußerst|tödlich)\s*giftig|hochgiftig", re.I)),
]


def giftigkeit(text: str):
    """'gering giftig – sehr giftig' -> 'sehr-giftig'; nichts erkannt -> None"""
    gefunden = None
    rest = text
    # Von der gefährlichsten Stufe aus suchen und Treffer entfernen, damit
    # "sehr giftig" nicht zusätzlich als "giftig" zählt
    for stufe, muster in reversed(STUFEN):
        if muster.search(rest):
            gefunden = gefunden or stufe
            rest = muster.sub(" ", rest)
    return gefunden


# Filterfelder der Website (gleiche Namen wie TOXIC_PARTS in lib/toxicity.ts!)
TEILE = [
    ("Ganze Pflanze", re.compile(r"alle\s+(pflanzen)?teile|ganze\s+pflanze", re.I)),
    ("Wurzel & Knolle", re.compile(r"wurzel|knolle|zwiebel|rhizom|im boden", re.I)),
    ("Blätter & Stängel", re.compile(r"bl[äa]tt|grüne teile|nadel|trieb|kraut|zweig|stängel|stiel", re.I)),
    ("Blüten", re.compile(r"blüte", re.I)),
    ("Früchte & Beeren", re.compile(r"beere|frucht|früchte|hülse|bohne", re.I)),
    ("Samen", re.compile(r"samen|kern", re.I)),
    ("Rinde & Holz", re.compile(r"rinde|holz", re.I)),
    ("Pflanzensaft", re.compile(r"saft", re.I)),
]


def teile_einordnen(text: str) -> list:
    """'alle Pflanzenteile, vor allem Beeren' -> ['Ganze Pflanze', 'Früchte & Beeren']"""
    return [name for name, muster in TEILE if muster.search(text)]


# ---------------------------------------------------------------------------
# 2. Die Liste einlesen
# ---------------------------------------------------------------------------

def bereinigen(text: str) -> str:
    """
    Entfernt Leerzeichen, die beim Auslesen der Links entstehen:
    'Oxalsäure , Anthrachinon' -> 'Oxalsäure, Anthrachinon',
    'Scopoletin ( Cumarin -Derivate)' -> 'Scopoletin (Cumarin-Derivate)'
    """
    text = re.sub(r"\s+([,.;:)])", r"\1", text)
    text = re.sub(r"\(\s+", "(", text)
    text = re.sub(r"(\w) -(?=\w)", r"\1-", text)
    return text.strip()


def liste_auslesen(html: str) -> list:
    soup = BeautifulSoup(html, "html.parser")
    tabelle = None
    for kandidat in soup.find_all("table", class_="wikitable"):
        if COL_BOTANISCH in [zellentext(th) for th in kandidat.find_all("th")]:
            tabelle = kandidat
            break
    if tabelle is None:
        sys.exit(f"Tabelle mit '{COL_BOTANISCH}' nicht gefunden – hat sich die Seite geändert?")

    zeilen = tabelle.find_all("tr")
    kopf = [zellentext(th) for th in next(z for z in zeilen if z.find("th")).find_all(["th", "td"])]
    try:
        spalten = {name: kopf.index(name) for name in (
            COL_BOTANISCH, COL_TRIVIAL, COL_EINSTUFUNG, COL_TEILE, COL_WIRKSTOFFE,
            COL_FOLGEN, COL_BILD)}
    except ValueError as fehler:
        sys.exit(f"Erwartete Spalte fehlt im Tabellenkopf: {fehler}")

    pflanzen = []
    for zeile in zeilen:
        zellen = zeile.find_all("td")
        if len(zellen) < 2:
            continue  # Kopfzeile

        def zelle(name):
            i = spalten[name]
            return zellen[i] if i < len(zellen) else None

        def text(name):
            return bereinigen(zellentext(zelle(name)))

        # Links zuerst lesen (zellentext entfernt Fußnoten aus der Zelle)
        links = artikellinks(zelle(COL_TRIVIAL)) + artikellinks(zelle(COL_BOTANISCH))
        einstufung = text(COL_EINSTUFUNG)
        # Verweiszeilen wie "Schierling – siehe Gefleckter Schierling, Wasserschierling"
        if einstufung.lower().startswith("siehe"):
            continue

        pflanzen.append({
            "botanisch": text(COL_BOTANISCH),
            "trivial": text(COL_TRIVIAL),
            "einstufung": einstufung,
            "teile": text(COL_TEILE),
            "wirkstoffe": text(COL_WIRKSTOFFE),
            "folgen": text(COL_FOLGEN),
            "bild": bild_aus_zelle(zelle(COL_BILD)),
            "links": list(dict.fromkeys(links)),
        })
    return pflanzen


# ---------------------------------------------------------------------------
# 3. Leere Zellen aus dem Wikipedia-Artikel ergänzen
# ---------------------------------------------------------------------------

GIFT = re.compile(r"gift|toxisch|vergift", re.I)
SYMPTOM = re.compile(
    r"übelkeit|erbrech|durchfall|krampf|krämpfe|lähmung|herzrhythmus|atem|kreislauf|"
    r"schwindel|halluzin|benommen|bewusstlos|tod|tödlich|reizung|entzündung|blasen|"
    r"schleimhaut|magen|darm|puls|pupillen|koma",
    re.I,
)
WIRKSTOFF = re.compile(
    r"alkaloid|glykosid|glycosid|saponin|cumarin|oxalat|lektin|terpen|toxin|"
    r"enthält|inhaltsstoff|wirkstoff",
    re.I,
)
TEIL = re.compile("|".join(m.pattern for _, m in TEILE), re.I)

# Abschnitte, deren Sätze fast nie zur Giftigkeit passen
UNPASSEND = re.compile(r"beschreibung|merkmal|verbreitung|systematik|etymolog|name|literatur|"
                       r"weblinks|einzelnachweise|geschichte|mytholog|kultur", re.I)


def beste_saetze(text: str, muster: re.Pattern, schon_benutzt=()) -> str:
    """
    Die bis zu MAX_SAETZE Sätze des Artikels, die von Gift sprechen UND am
    meisten Treffer für `muster` haben – in der Reihenfolge des Artikels.
    Sätze aus `schon_benutzt` (für ein anderes Feld gewählt) werden übersprungen.
    """
    kandidaten = []  # (punkte, position, satz)
    position = 0
    for ueberschrift, inhalt in abschnitte(text):
        for satz in saetze(inhalt):
            position += 1
            if not GIFT.search(satz) or len(satz) > MAX_ZEICHEN or satz in schon_benutzt:
                continue
            punkte = len(set(m.lower() for m in muster.findall(satz)))
            if punkte == 0:
                continue  # der Satz sagt nichts zu diesem Feld
            if GIFT.search(ueberschrift):
                punkte += 2  # Abschnitt "Giftigkeit", "Toxikologie" …
            elif UNPASSEND.search(ueberschrift):
                punkte -= 1
            if punkte >= 1:
                kandidaten.append((punkte, position, satz))

    kandidaten.sort(key=lambda k: (-k[0], k[1]))
    auswahl, laenge = [], 0
    for _, position, satz in kandidaten:
        if len(auswahl) == MAX_SAETZE or laenge + len(satz) > MAX_ZEICHEN:
            break
        auswahl.append((position, satz))
        laenge += len(satz) + 1
    return " ".join(satz for _, satz in sorted(auswahl))


def luecken_fuellen(pflanze, artikel) -> bool:
    """Füllt leere Angaben aus dem Artikel. Gibt True zurück, wenn etwas ergänzt wurde."""
    if not artikel:
        return False
    text = artikel["text"]
    ergaenzt = False
    if not giftigkeit(pflanze["einstufung"]):
        # Erste Aussage zur Giftigkeit im Artikel, z. B. "Alle Teile sind stark giftig."
        for satz in saetze(text):
            stufe = giftigkeit(satz) if GIFT.search(satz) else None
            if stufe:
                pflanze["einstufung"], ergaenzt = stufe.replace("-", " "), True
                break
    benutzt = set()
    for feld, muster in (("folgen", SYMPTOM), ("teile", TEIL), ("wirkstoffe", WIRKSTOFF)):
        if not pflanze[feld]:
            gefunden = beste_saetze(text, muster, benutzt)
            if gefunden:
                pflanze[feld], ergaenzt = gefunden, True
                benutzt.update(saetze(gefunden))
    return ergaenzt


# ---------------------------------------------------------------------------
# 4. JSON für die Website erzeugen
# ---------------------------------------------------------------------------

def als_json(pflanzen) -> list:
    ergebnis, vergeben = [], set()
    for p in pflanzen:
        basis = slug(p["botanisch"] or p["trivial"])
        pid, nr = basis, 2
        while pid in vergeben:  # eindeutige ID, auch bei doppelten Namen
            pid, nr = f"{basis}-{nr}", nr + 1
        vergeben.add(pid)

        bild, bildseite = bild_infos(p["bild"])
        ergebnis.append({
            "id": pid,
            "title": p["trivial"],
            "scientificTitle": p["botanisch"],
            "toxicity": giftigkeit(p["einstufung"]),
            "toxicParts": teile_einordnen(p["teile"]),
            "toxicPartsText": p["teile"],
            "toxins": p["wirkstoffe"],
            "symptoms": p["folgen"],
            "note": "",
            "picture": bild,
            "pictureSource": bildseite,
            "pictureCredit": None,
            "sources": [LISTEN_QUELLE] + ([p["artikelquelle"]] if p.get("artikelquelle") else []),
            "otherSpecies": [],
        })
    return ergebnis


def recherche_anwenden(daten, pfad) -> list:
    """
    Übernimmt die recherchierten Ergänzungen (Schlüssel = id): Felder wie "symptoms"
    werden ersetzt, "note" kommt dazu, und die Quellen werden an die vorhandenen angehängt.
    Ändert sich "toxicPartsText", werden die Filterfelder ("toxicParts") neu eingeordnet.
    """
    if not pfad or not os.path.exists(pfad):
        return daten
    with open(pfad, encoding="utf-8") as datei:
        recherche = json.load(datei)
    for eintrag in daten:
        ergaenzung = dict(recherche.get(eintrag["id"], {}))
        quellen = ergaenzung.pop("sources", [])
        eintrag.update(ergaenzung)
        if "toxicPartsText" in ergaenzung:
            eintrag["toxicParts"] = teile_einordnen(eintrag["toxicPartsText"])
        urls = {q["url"] for q in eintrag["sources"]}
        eintrag["sources"] += [q for q in quellen if q["url"] not in urls]
    return daten


def kuratiert_anwenden(daten, pfad) -> list:
    """Überschreibt Felder mit den von Hand korrigierten Angaben (Schlüssel = id)."""
    if not pfad or not os.path.exists(pfad):
        return daten
    with open(pfad, encoding="utf-8") as datei:
        kuratiert = json.load(datei)
    for eintrag in daten:
        eintrag.update(kuratiert.get(eintrag["id"], {}))
    return daten


# ---------------------------------------------------------------------------
# 5. Hauptprogramm
# ---------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(
        description="Wikipedia-Liste giftiger Pflanzen als JSON für die Website exportieren")
    parser.add_argument("-o", "--output", default=JSON_STANDARD,
                        help="Zieldatei (Standard: data/poisonous-plants.json)")
    parser.add_argument("--cache", default=CACHE_STANDARD,
                        help="Zwischenspeicher für API-Antworten ('' = keiner)")
    parser.add_argument("--recherche", default=RECHERCHE_STANDARD,
                        help="Recherchierte Ergänzungen mit Hinweissatz ('' = keine)")
    parser.add_argument("--kuratiert", default=KURATIERT_STANDARD,
                        help="Von Hand korrigierte Angaben, haben Vorrang ('' = keine)")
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
            luecken = [f for f in ("einstufung", "teile", "wirkstoffe", "folgen", "bild")
                       if not (giftigkeit(p[f]) if f == "einstufung" else p[f])]
            if not luecken:
                continue  # alles da – kein Artikel nötig
            print(f"[{nr}/{len(pflanzen)}] {p['botanisch']}: ergänze {', '.join(luecken)}",
                  file=sys.stderr)
            artikel, art = passender_artikel(wiki, p)
            if luecken_fuellen(p, artikel):
                p["artikelquelle"] = {
                    "label": ("Wikipedia" if art == "verlinkt" else "Wikipedia (recherchiert)")
                             + f": {artikel['titel']}",
                    "url": ARTIKEL_URL + artikel["titel"].replace(" ", "_"),
                }
            if not p["bild"] and artikel and artikel["bild"]:
                p["bild"] = artikel["bild"]
    finally:
        wiki.speichern()  # auch bei Abbruch (Strg+C) den Fortschritt behalten

    daten = recherche_anwenden(als_json(pflanzen), args.recherche)
    daten = kuratiert_anwenden(daten, args.kuratiert)
    os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)
    with open(args.output, "w", encoding="utf-8") as datei:
        json.dump(daten, datei, ensure_ascii=False, indent=2)
        datei.write("\n")

    def zaehle(bedingung):
        return sum(1 for e in daten if bedingung(e))

    print(f"\nFertig: {len(daten)} Einträge in {args.output} gespeichert.\n"
          f"  ohne Giftigkeit: {zaehle(lambda e: not e['toxicity'])}, "
          f"ohne giftige Teile: {zaehle(lambda e: not e['toxicPartsText'])}, "
          f"ohne Wirkstoffe: {zaehle(lambda e: not e['toxins'])}, "
          f"ohne Folgen: {zaehle(lambda e: not e['symptoms'])}, "
          f"ohne Bild: {zaehle(lambda e: not e['picture'])}", file=sys.stderr)


if __name__ == "__main__":
    main()
