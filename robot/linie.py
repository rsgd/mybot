# Linienfahrer für den mBot2. Läuft allein auf dem Roboter.
#
#   B              = losfahren
#   A              = anhalten
#   Joystick hoch  = schneller
#   Joystick runter= langsamer
#   Joystick drücken = umschalten: helle Linie <-> dunkle Linie (nur im Stand)
#
# Lichtfarben beim Fahren: grün = fährt, weiß = Turbo, gelb = dreht und sucht, lila = Haltestelle,
# rot = Linie weg, blau = wartet auf B. Text gibt es nur im Stand, weil das Display den Roboter
# beim Schreiben fast eine Sekunde lang blind macht.
#
# Ein Querstrich aus Klebeband über die Linie ist eine Haltestelle: Er hält kurz an und fährt dann weiter.
# Zwei Querstriche kurz hintereinander schalten den Turbo an, die nächsten zwei wieder aus.
#
# Fernsteuerung: Die Web-App "MyBot" schickt über Bluetooth Fahrbefehle. Sie gelten nur, solange
# der Roboter auf B wartet. Kommt eine halbe Sekunde lang kein Befehl mehr (Verbindung weg, App zu),
# bleibt er von selbst stehen. Die App kann auch die Linienfahrt und das Erkunden starten und stoppen.
#
# Erkunden: Er fährt geradeaus, bis vorne etwas im Weg ist. Dann setzt er kurz zurück, dreht sich
# zufällig ein Stück und fährt weiter, wie ein Rasenmäher-Roboter. Lichtfarbe dabei: violett.
# Kommt er dabei über eine Linie, folgt er ihr (grün). Verliert er sie ganz, erkundet er weiter.
#
# Verliert der Roboter die Linie, dreht er sich auf der Stelle, bis er sie wiederfindet.
# Am Linienende dreht er so um und fährt zurück. Findet er nichts, bleibt er stehen.

import time

import cyberpi
import event
import mbot2
import mbuild

# ===================== ZUM AUSPROBIEREN =====================

TEMPO_START = 30        # Tempo beim Losfahren (Rad-Umdrehungen pro Minute). 15 = sehr langsam, 30 = gemütlich
TEMPO_SCHRITT = 5       # so viel ändert ein Joystick-Tipp
TEMPO_MIN = 10          # langsamer geht nicht
TEMPO_MAX = 80          # schneller geht nicht

LENKSTAERKE = 0.35      # wie kräftig er zur Linie lenkt. Schlingert er: kleiner. Fliegt er aus der Kurve: größer
DAEMPFUNG = 0.02        # bremst das Hin-und-her-Pendeln. Schlingert er: größer. Zuckt er nervös: kleiner
GLAETTUNG = 0.6         # wie schnell er einer neuen Messung glaubt (1 = sofort, 0.3 = träge und ruhig)
LENK_VOLL_BIS = 30      # bis zu diesem Tempo lenkt er voll mit, darüber nur noch halb so stark zusätzlich
KURVEN_BREMSE = 0.5     # so stark wird er langsamer, wenn die Linie zur Seite wandert (0 = gar nicht, 0.8 = stark)
HOECHSTDREHZAHL = 120   # mehr bekommt kein Rad, egal was gerechnet wird

HELLE_LINIE = True      # True = helle Linie auf dunklem Boden, False = dunkle Linie auf hellem Boden

# Der Roboter eicht sich selbst: Wie hell der Boden ist, misst er beim Start und lernt es beim Fahren
# laufend nach (Tageslicht, Lampe, hellere und dunklere Dielen). Man muss nichts von Hand einstellen.
# Zum Start mit B muss er nur auf der Linie stehen.
KONTRAST = 35           # so viel heller als der Boden ist die Linie (Sensorwerte 0 bis 100). Gemessen: Holz 22, Band 60
SCHWELLE = 0.4          # ab hier gilt ein Messpunkt als "sieht die Linie" (0 bis 1). Fängt Maserung und Fugen ab
SCHWELLE_HALTEN = 0.28  # ist er schon auf der Linie, reicht dieser schwächere Wert, um dranzubleiben
RAUSCHEN = 0.15         # alles darunter zählt als Boden und lenkt nicht mit

LUECKE_SEKUNDEN = 0.25  # so lange darf die Linie kurz weg sein (Fuge, Knick), bevor er anhält und sucht
AM_ENDE_WENDEN = True   # True = am Linienende umdrehen und zurückfahren, False = nur kurz suchen und stehen bleiben
SUCH_TEMPO = 15         # Drehtempo beim Suchen und Wenden
SCHWENK_SEKUNDEN = 1.2  # erst schaut er so lange zur einen Seite, dann doppelt so lange zur anderen (wie Kopfschütteln)
WENDE_SEKUNDEN = 9      # findet er dabei nichts, dreht er höchstens so lange weiter (Linienende), dann bleibt er stehen

QUER_SCHWELLE = 0.6     # sehen ALLE vier Messpunkte so viel Linie, ist das ein Querstrich
STOPP_SEKUNDEN = 3      # so lange wartet er an einer Haltestelle
DOPPEL_CM = 3.3         # ist der helle Querbereich länger als so, sind das zwei Striche dicht beieinander (Turbo)
SIRENE = True           # im Turbo Tatütata und Blaulicht
ZWEITER_STRICH_CM = 8   # kommt nach einem Querstrich innerhalb dieser Strecke ein zweiter, ist das das Turbo-Zeichen
TURBO_FAKTOR = 3        # so viel schneller fährt er im Turbo (3 = dreimal so schnell)
TURBO_LENKEN = 0.6      # im Turbo lenkt er sanfter (1 = so kräftig wie sonst). Turbostrecken gerade kleben!
TURBO_AUS_LAGE = 1.0    # liegt die Linie im Turbo so weit seitlich (Kurve!) ...
TURBO_AUS_RUNDEN = 3    # ... und das so viele Messrunden hintereinander, geht der Turbo von selbst aus
RADUMFANG_CM = 20       # ungefähr, nur zum Umrechnen von Tempo in Strecke

FERN_PAUSE_MS = 500     # Fernsteuerung: kommt so lange kein Befehl von der App, bleibt er stehen
FERN_STOPP_CM = 12      # Fernsteuerung: ist vorne weniger Platz als so, fährt er nicht mehr vorwärts (0 = aus)
FERN_BREMSWEG = 0.15    # ... und bei hohem Tempo entsprechend früher: so viele cm mehr pro Tempo-Punkt
FERN_HOECHSTDREHZAHL = 200  # so schnell dürfen die Räder bei der Fernsteuerung drehen (mehr schaffen die Motoren nicht)
FERN_HUPE = 330         # Tonhöhe der Hupe
FERN_AUTO_PAUSE_MS = 2000   # von der App gestartete Linienfahrt oder Erkunden: meldet sich die App so lange nicht, hält er an

ERKUNDEN_ABSTAND_CM = 20    # Erkunden: ist vorne weniger Platz als so (bei hohem Tempo etwas mehr), weicht er aus
ERKUNDEN_ZURUECK_MS = 500   # so lange setzt er vor dem Drehen zurück
ERKUNDEN_DREH_TEMPO = 30    # Tempo beim Zurücksetzen und Drehen
ERKUNDEN_DREH_MS = 400      # so lange dreht er mindestens ...
ERKUNDEN_DREH_ZUFALL_MS = 900   # ... und zufällig bis zu so viel länger
ERKUNDEN_LINIE = True       # beim Erkunden einer Linie folgen, wenn er eine findet
ERKUNDEN_LINIE_RUNDEN = 2   # so viele Messrunden hintereinander muss er die Linie sehen (fängt Maserung ab)
ERKUNDEN_LINIE_PAUSE_MS = 2000  # nach einer verlorenen Linie sucht er so lange keine neue (sonst findet er dieselbe gleich wieder)

LENKUNG_UMDREHEN = False  # auf True stellen, falls er von der Linie weg lenkt statt zu ihr hin

# ===================== AB HIER DAS PROGRAMM =====================

SENSOR = mbuild.quad_rgb_sensor
PUNKTE = ("L2", "L1", "R1", "R2")      # die vier Messpunkte von links nach rechts
ORTE = (-1.5, -0.5, 0.5, 1.5)          # wo sie sitzen: minus = links, plus = rechts

# Ein Messpunkt zu lesen dauert 33 Millisekunden. Deshalb liest er in jeder Runde nur die zwei
# inneren und EINEN äußeren: den auf der Seite, zu der die Linie gerade wandert, sonst abwechselnd.
grau = [0, 0, 0, 0]
aussen_dran = [0]
auf_linie = [False]                    # hat er die Linie gerade?
war_breit = [False]                    # war die letzte Runde auf einem Querstrich?
boden = [25.0]                         # so hell ist der Boden gerade (wird laufend nachgelernt)


def begrenze(wert, unten, oben):
    return max(unten, min(oben, wert))


def fahre(links, rechts, hoechst=HOECHSTDREHZAHL):
    # Der rechte Motor ist gespiegelt eingebaut: vorwärts ist dort negativ.
    links = begrenze(links, -hoechst, hoechst)
    rechts = begrenze(rechts, -hoechst, hoechst)
    mbot2.drive_speed(links, -rechts)


def halt():
    mbot2.drive_speed(0, 0)
    mbot2.EM_stop("all")


def lies_alle():
    for i in range(4):
        grau[i] = SENSOR.get_gray(PUNKTE[i])


def eiche(helle_linie):
    # Beim Start: Der dunkelste der vier Messpunkte liegt neben der Linie, das ist der Boden.
    lies_alle()
    if helle_linie:
        boden[0] = float(min(grau))
    else:
        boden[0] = 100.0 - max(grau)


def lies_linie(helle_linie, seite):
    """Gibt (gefunden, lage, quer) zurück. lage: -1.5 = ganz links, 0 = mittig, +1.5 = ganz rechts.
    quer = True, wenn alle vier Messpunkte die Linie sehen (Querstrich).
    seite: wo die Linie zuletzt lag, damit er den passenden äußeren Messpunkt liest."""
    grau[1] = SENSOR.get_gray("L1")
    grau[2] = SENSOR.get_gray("R1")
    if seite < -0.3:
        welcher = 0
    elif seite > 0.3:
        welcher = 3
    else:
        aussen_dran[0] = 3 - aussen_dran[0]     # abwechselnd 0 und 3
        welcher = aussen_dran[0]
    grau[welcher] = SENSOR.get_gray(PUNKTE[welcher])

    # w = wie "linienartig" jeder Messpunkt ist. Bei dunkler Linie wird einfach umgedreht gerechnet.
    if helle_linie:
        w = [grau[0], grau[1], grau[2], grau[3]]
    else:
        w = [100 - grau[0], 100 - grau[1], 100 - grau[2], 100 - grau[3]]
    b = boden[0]
    # Sehen beide inneren UND der gelesene äußere die Linie, ist das wohl ein Querstrich.
    # Dann sofort auch den anderen äußeren lesen. Sonst wäre dessen Wert alt, die Linie sähe
    # einseitig aus und er würde am Querstrich hart zur Seite lenken.
    ab = b + SCHWELLE * KONTRAST
    breit = w[1] >= ab and w[2] >= ab and w[welcher] >= ab
    # Auch in der Runde direkt NACH einem Querstrich beide äußeren lesen: Sonst bleibt einer auf
    # dem alten Wert "hell" stehen, die Linie sieht schief aus, und der Turbo geht gleich wieder aus.
    if breit or war_breit[0]:
        ander = 3 - welcher
        grau[ander] = SENSOR.get_gray(PUNKTE[ander])
        w[ander] = grau[ander] if helle_linie else 100 - grau[ander]
    war_breit[0] = breit
    # Boden nachlernen: Der dunkelste Messpunkt liegt fast immer neben der Linie.
    kleinstes = min(w)
    if kleinstes < b + 0.3 * KONTRAST:
        boden[0] = b + 0.2 * (kleinstes - b)
    else:
        boden[0] = b + 0.02 * (kleinstes - b)   # alle vier hell (Querstrich): nur ganz langsam nachziehen
    summe = 0.0
    gewichtet = 0.0
    staerkstes = 0.0
    schwaechstes = 1.0
    for i in range(4):
        anteil = begrenze((w[i] - b) / KONTRAST, 0.0, 1.0)   # 0 = Boden, 1 = Linie
        staerkstes = max(staerkstes, anteil)
        schwaechstes = min(schwaechstes, anteil)
        weich = anteil - RAUSCHEN       # schwache Werte (Maserung) zählen wenig, ohne harten Sprung
        if weich > 0:
            summe += weich
            gewichtet += weich * ORTE[i]
    if staerkstes < (SCHWELLE_HALTEN if auf_linie[0] else SCHWELLE):
        auf_linie[0] = False
        return False, 0.0, False
    auf_linie[0] = True
    if breit:
        # Auf einem Querstrich (oder an einer Ecke) nicht neu lenken, sondern die Richtung halten.
        return True, seite, schwaechstes >= QUER_SCHWELLE
    # Ist das Signal schwach, rechnet er vorsichtig: lieber geradeaus als wild lenken.
    lage = gewichtet / max(summe, 0.4)
    if LENKUNG_UMDREHEN:
        lage = -lage
    return True, lage, False


# --- Fernsteuerung aus der App ---
# Die App ruft mehrmals pro Sekunde cyberpi.f(links, rechts, schalter, tempo) auf.
# schalter: 1 = Sirene, 2 = Hupe (3 = beides). tempo: Fahrstufe für Linienfahrt und Erkunden.
# Mit cyberpi.m(modus, tempo) startet und stoppt sie die Automatik: 0 = Stopp, 1 = Linie folgen, 2 = Erkunden.
# Beide geben zurück: [Abstand vorne in cm, Akku in Prozent, Zustand, Tempo, Turbo, Linie weg]
# Zustand: 0 = wartet, 1 = folgt der Linie, 2 = sucht die Linie, 3 = erkundet
fern = [0, 0, 0, time.ticks_add(time.ticks_ms(), -10000), 0]   # Rad links, Rad rechts, Schalter, Zeit des letzten Befehls, Tempo
auto = [0]                                                     # was die App gestartet haben will
werte = [300, 0, 0, 0, 0, 0]
ZUSTAND_NR = {"bereit": 0, "faehrt": 1, "sucht": 2, "erkundet": 3}


def fern_befehl(links, rechts, schalter=0, tempo=0):
    fern[0] = links
    fern[1] = rechts
    fern[2] = schalter
    fern[3] = time.ticks_ms()
    fern[4] = tempo
    return werte


def fern_modus(modus, tempo=0):
    auto[0] = modus
    fern[0] = 0
    fern[1] = 0
    fern[3] = time.ticks_ms()
    fern[4] = tempo
    return werte


cyberpi.f = fern_befehl
cyberpi.m = fern_modus
cyberpi.mybot = 1       # Stand der Schnittstelle. Die App prüft ihn und bietet sonst an, das Programm neu aufzuspielen

sirene = [False, False, 0]      # läuft sie, hoher Ton, wann der nächste Wechsel kommt


def sirene_schritt():
    # Tatütata mit Blaulicht: alle knapp halbe Sekunde Ton und Farbe wechseln
    if not sirene[0] or time.ticks_diff(time.ticks_ms(), sirene[2]) >= 0:
        sirene[0] = True
        sirene[1] = not sirene[1]
        sirene[2] = time.ticks_add(time.ticks_ms(), 450)
        cyberpi.audio.play_tone(587 if sirene[1] else 440)
        if sirene[1]:
            cyberpi.led.on(0, 0, 255)
        else:
            cyberpi.led.on(255, 255, 255)


SCHREIBER_LAENGE = 100      # so viele Runden merkt sich der Fahrtenschreiber (rund 10 Sekunden)
schreiber = [None] * SCHREIBER_LAENGE
schreiber_pos = [0]


def merke(eintrag):
    schreiber[schreiber_pos[0]] = eintrag
    schreiber_pos[0] = (schreiber_pos[0] + 1) % SCHREIBER_LAENGE


def schreiber_ausgeben():
    # Zeile: Millisekunden, Helligkeit L2 L1 R1 R2, Lage*100, Zustand, Rad links, Rad rechts,
    # gelernter Boden, und zum Vergleich die schnellen Werte des Sensors (Abweichung, Linienmuster)
    print("FS-ANFANG")
    for k in range(SCHREIBER_LAENGE):
        e = schreiber[(schreiber_pos[0] + k) % SCHREIBER_LAENGE]
        if e is not None:
            print(*e)
            time.sleep(0.03)
    print("FS-ENDE")
    for k in range(SCHREIBER_LAENGE):
        schreiber[k] = None


def zeige(zeile1, zeile2, zeile3):
    cyberpi.display.show_label(zeile1, 24, 4, 8, index=0)
    cyberpi.display.show_label(zeile2, 16, 4, 52, index=1)
    cyberpi.display.show_label(zeile3, 12, 4, 92, index=2)


@event.start
def los():
    tempo = TEMPO_START
    helle_linie = HELLE_LINIE
    zustand = "bereit"          # bereit, faehrt, sucht
    meldung = "B = Start"
    letzte_lage = 0.0
    zuletzt_gesehen = 0         # wann die Linie zuletzt gesehen wurde
    letzte_runde = time.ticks_ms()
    such_ende = 0
    such_start = 0
    such_seite = 1              # +1 = zuerst nach rechts schauen, -1 = zuerst nach links
    such_dreht = 0
    quer_frei_ab = 0            # ab wann wieder ein Querstrich zählt
    striche = 0                 # wie viele Querstriche gerade gezählt sind
    auf_strich = False
    fenster_ende = 0
    turbo = False
    turbo_schief = 0            # wie viele Runden die Linie im Turbo schon weit seitlich liegt
    sperre_ms = 300             # so lange zählt nach einem Strich kein neuer
    strich_start = 0            # wann der Querstrich anfing
    letzter_quer = 0            # wann er zuletzt einen Querstrich sah
    fern_faehrt = False         # drehen sich die Räder gerade auf Befehl der App?
    fern_hupt = False
    fern_messen = 0             # wann Abstand und Akku das nächste Mal gelesen werden
    fern_runde = 0
    fern_gestartet = False      # hat die App die laufende Fahrt gestartet (und nicht der Knopf B)?
    erk_phase = "vor"           # Erkunden: vor, zurueck, dreh
    erk_bis = 0
    erk_treffer = 0             # wie viele Runden hintereinander er beim Erkunden eine Linie sah
    erk_linie_ab = 0            # ab wann er beim Erkunden wieder auf Linien achtet
    gedrueckt = {"up": False, "down": False, "middle": False}
    anzeige_alt = None
    licht_alt = None

    halt()
    SENSOR.get_gray("L2")       # der erste Messwert nach dem Einschalten ist unbrauchbar
    cyberpi.display.clear()

    try:
        while True:
            # --- Knöpfe ---
            neu = {}
            for k in gedrueckt:
                jetzt = cyberpi.controller.is_press(k)
                neu[k] = jetzt and not gedrueckt[k]     # nur der Moment des Drückens zählt
                gedrueckt[k] = jetzt
            if neu["up"]:
                tempo = min(TEMPO_MAX, tempo + TEMPO_SCHRITT)
            if neu["down"]:
                tempo = max(TEMPO_MIN, tempo - TEMPO_SCHRITT)
            if neu["middle"] and zustand == "bereit":
                helle_linie = not helle_linie
            # Was will die App? Meldet sie sich zu lange nicht, gilt das als Stopp.
            fern_alter = time.ticks_diff(time.ticks_ms(), fern[3])
            if fern_alter > FERN_AUTO_PAUSE_MS:
                auto[0] = 0
            wunsch = auto[0]
            if fern_gestartet and fern[4]:
                tempo = begrenze(fern[4], TEMPO_MIN, TEMPO_MAX)
            fern_stopp = fern_gestartet and wunsch == 0
            if (cyberpi.controller.is_press("a") or fern_stopp) and zustand != "bereit":
                halt()
                war_linie = zustand != "erkundet"
                zustand = "bereit"
                meldung = "B = Start"
                turbo = False
                auto[0] = 0
                anzeige_alt = None
                if war_linie and not fern_gestartet:
                    schreiber_ausgeben()
                fern_gestartet = False
            elif zustand == "bereit" and wunsch == 2:
                # Erkunden, von der App gestartet
                fern_gestartet = True
                fern_faehrt = False
                tempo = begrenze(fern[4] or tempo, TEMPO_MIN, TEMPO_MAX)
                zustand = "erkundet"
                erk_phase = "vor"
                erk_treffer = 0
                erk_linie_ab = time.ticks_ms()
                eiche(helle_linie)      # wie hell ist der Boden hier?
                cyberpi.led.on(150, 0, 255)
            elif (cyberpi.controller.is_press("b") or wunsch == 1) and zustand == "bereit":
                fern_faehrt = False
                fern_gestartet = wunsch == 1
                if fern_gestartet and fern[4]:
                    tempo = begrenze(fern[4], TEMPO_MIN, TEMPO_MAX)
                cyberpi.led.on(0, 255, 0)
                zeige("Tempo " + str(tempo), "faehrt   ", "A = Stopp")
                anzeige_alt = None
                eiche(helle_linie)
                zustand = "faehrt"
                striche = 0
                letzte_lage = 0.0
                quer_frei_ab = time.ticks_ms()
                zuletzt_gesehen = time.ticks_ms()
                letzte_runde = time.ticks_ms()

            # --- Erkunden ---
            if zustand == "erkundet":
                jetzt_ms = time.ticks_ms()
                werte[0] = int(mbuild.ultrasonic2.get(1))
                if erk_phase == "vor":
                    if werte[0] < ERKUNDEN_ABSTAND_CM + tempo * 0.2:
                        # etwas im Weg: erst ein Stück zurück
                        erk_phase = "zurueck"
                        erk_bis = time.ticks_add(jetzt_ms, ERKUNDEN_ZURUECK_MS)
                        fahre(-ERKUNDEN_DREH_TEMPO, -ERKUNDEN_DREH_TEMPO)
                    else:
                        fahre(tempo, tempo)
                        if ERKUNDEN_LINIE and time.ticks_diff(jetzt_ms, erk_linie_ab) >= 0:
                            gefunden, lage, quer = lies_linie(helle_linie, 0.0)
                            erk_treffer = erk_treffer + 1 if gefunden else 0
                            if erk_treffer >= ERKUNDEN_LINIE_RUNDEN:
                                # Linie gefunden: ab jetzt ihr folgen
                                erk_treffer = 0
                                zustand = "faehrt"
                                striche = 0
                                turbo = False
                                letzte_lage = lage
                                quer_frei_ab = time.ticks_add(time.ticks_ms(), 500)
                                zuletzt_gesehen = time.ticks_ms()
                                letzte_runde = time.ticks_ms()
                elif time.ticks_diff(jetzt_ms, erk_bis) >= 0:
                    if erk_phase == "zurueck":
                        # dann zufällig nach links oder rechts drehen, zufällig lange
                        erk_phase = "dreh"
                        seite = 1 if (jetzt_ms // 7) % 2 else -1
                        erk_bis = time.ticks_add(jetzt_ms, ERKUNDEN_DREH_MS + jetzt_ms % ERKUNDEN_DREH_ZUFALL_MS)
                        fahre(ERKUNDEN_DREH_TEMPO * seite, -ERKUNDEN_DREH_TEMPO * seite)
                    else:
                        erk_phase = "vor"
                time.sleep(0.02)

            # --- Linie folgen ---
            if zustand == "faehrt" or zustand == "sucht":
                gefunden, lage, quer = lies_linie(helle_linie, letzte_lage)
                jetzt_ms = time.ticks_ms()
                dt = max(0.02, time.ticks_diff(jetzt_ms, letzte_runde) / 1000)   # Sekunden seit der letzten Runde
                letzte_runde = jetzt_ms
                fahrtempo = min(HOECHSTDREHZAHL, tempo * TURBO_FAKTOR) if turbo else tempo
                gefahren = (0, 0)

                # Querstriche zählen: 1 Strich = Haltestelle, 2 Striche kurz hintereinander = Turbo an/aus.
                # Nach dem ersten Strich fährt er deshalb noch ein Stückchen weiter und schaut, ob ein zweiter kommt.
                haltestelle = False
                if zustand == "sucht":
                    striche = 0
                elif not gefunden:
                    pass                        # ein einzelner Aussetzer löscht die Zählung nicht
                elif turbo and striche == 0:
                    # Im Turbo ist er zu schnell, um zwei Striche zu zählen: Schon EIN Querstrich schaltet ihn aus.
                    if quer and time.ticks_diff(jetzt_ms, quer_frei_ab) >= 0:
                        turbo = False
                        striche = 2
                        sperre_ms = 1500        # der zweite Strich des Paars soll nicht als Haltestelle zählen
                elif striche == 0:
                    if quer and time.ticks_diff(jetzt_ms, quer_frei_ab) >= 0:
                        striche = 1
                        auf_strich = True
                        strich_start = jetzt_ms
                        letzter_quer = jetzt_ms
                elif striche == 1:
                    cm_pro_sekunde = fahrtempo * RADUMFANG_CM / 60
                    if auf_strich and quer:
                        letzter_quer = jetzt_ms
                    elif auf_strich and time.ticks_diff(letzter_quer, strich_start) * cm_pro_sekunde / 1000 >= DOPPEL_CM:
                        # Der helle Bereich war lang: zwei Striche so dicht beieinander, dass er die Lücke nicht sah.
                        striche = 0
                        turbo = True
                        turbo_schief = 0
                        quer_frei_ab = time.ticks_add(jetzt_ms, 500)
                    elif auf_strich:
                        auf_strich = False      # erster Strich ist vorbei, jetzt läuft die Wartestrecke
                        fenster_ende = time.ticks_add(jetzt_ms, int(1000 * ZWEITER_STRICH_CM / cm_pro_sekunde))
                    elif not auf_strich and quer:
                        striche = 2             # zweiter Strich: Turbo an
                        turbo = True
                        turbo_schief = 0
                        sperre_ms = 500
                    elif not auf_strich and time.ticks_diff(jetzt_ms, fenster_ende) >= 0:
                        haltestelle = True      # es kam kein zweiter Strich
                elif not quer:
                    striche = 0                 # zweiter Strich ist vorbei
                    quer_frei_ab = time.ticks_add(jetzt_ms, sperre_ms)
                    sperre_ms = 300

                if haltestelle:
                    # anhalten, piepen, warten, dann weiter. A bricht ab.
                    striche = 0
                    halt()
                    cyberpi.led.on(255, 0, 255)
                    licht_alt = None
                    cyberpi.audio.play_tone(660, 0.2)
                    warte_bis = time.ticks_add(time.ticks_ms(), int(STOPP_SEKUNDEN * 1000))
                    while time.ticks_diff(warte_bis, time.ticks_ms()) > 0:
                        if cyberpi.controller.is_press("a") or (fern_gestartet and auto[0] == 0):
                            fern_gestartet = False
                            auto[0] = 0
                            zustand = "bereit"
                            meldung = "B = Start"
                            turbo = False
                            break
                        time.sleep(0.02)
                    lies_alle()
                    quer_frei_ab = time.ticks_add(time.ticks_ms(), 300)
                    zuletzt_gesehen = time.ticks_ms()
                    letzte_runde = time.ticks_ms()
                elif gefunden:
                    if zustand == "sucht":
                        letzte_lage = lage      # Linie wiedergefunden: ruhig weiterfahren, nicht zucken
                    zustand = "faehrt"
                    zuletzt_gesehen = jetzt_ms
                    lage = letzte_lage + GLAETTUNG * (lage - letzte_lage)   # glätten: nicht jeder Messung sofort glauben
                    wandert = (lage - letzte_lage) / dt         # wie schnell die Linie zur Seite wandert
                    letzte_lage = lage
                    if turbo:
                        turbo_schief = turbo_schief + 1 if abs(lage) > TURBO_AUS_LAGE else 0
                        if turbo_schief >= TURBO_AUS_RUNDEN:
                            turbo = False       # Kurve: Turbo aus
                            fahrtempo = tempo
                    # Lenken: je weiter die Linie seitlich liegt, desto stärker. Die Dämpfung lenkt früh dagegen.
                    grund = fahrtempo * (1 - KURVEN_BREMSE * abs(lage) / 1.5)
                    if turbo:
                        # Im Turbo sanft lenken: nur so kräftig wie bei normalem Tempo und ohne Gegenzucken.
                        lenken = tempo * LENKSTAERKE * TURBO_LENKEN * lage
                    else:
                        # Bei höherem Tempo wächst das Lenken nur noch halb so stark mit, sonst schaukelt er sich auf.
                        lenk_tempo = min(fahrtempo, LENK_VOLL_BIS + 0.5 * (fahrtempo - LENK_VOLL_BIS))
                        lenken = lenk_tempo * (LENKSTAERKE * lage + DAEMPFUNG * wandert)
                    fahre(grund + lenken, grund - lenken)
                    gefahren = (int(grund + lenken), int(grund - lenken))
                elif zustand == "faehrt":
                    if time.ticks_diff(jetzt_ms, zuletzt_gesehen) >= int(LUECKE_SEKUNDEN * 1000):
                        # Linie weg: nicht weiterfahren, sondern auf der Stelle dorthin drehen, wo sie zuletzt war
                        # (am Linienende findet er sie so nach einer halben Drehung hinter sich wieder)
                        # Erst ein Stück zu dieser Seite schauen, dann zur anderen. So findet er eine Linie,
                        # die vor ihm weitergeht, bevor er umdreht. Erst danach dreht er ganz herum (Linienende).
                        zustand = "sucht"
                        turbo = False
                        # Beim Erkunden dreht er am Linienende nicht um, sondern erkundet weiter.
                        wenden = AM_ENDE_WENDEN and not (fern_gestartet and auto[0] == 2)
                        dauer = 3 * SCHWENK_SEKUNDEN + (WENDE_SEKUNDEN if wenden else 0)
                        such_start = jetzt_ms
                        such_ende = time.ticks_add(jetzt_ms, int(dauer * 1000))
                        such_seite = 1 if letzte_lage >= 0 else -1
                        such_dreht = such_seite
                        fahre(SUCH_TEMPO * such_dreht, -SUCH_TEMPO * such_dreht)
                        gefahren = (SUCH_TEMPO * such_dreht, -SUCH_TEMPO * such_dreht)
                elif time.ticks_diff(such_ende, jetzt_ms) > 0:
                    if such_dreht == such_seite and time.ticks_diff(jetzt_ms, such_start) >= int(SCHWENK_SEKUNDEN * 1000):
                        such_dreht = -such_seite        # jetzt zur anderen Seite
                        fahre(SUCH_TEMPO * such_dreht, -SUCH_TEMPO * such_dreht)
                    gefahren = (SUCH_TEMPO * such_dreht, -SUCH_TEMPO * such_dreht)
                elif fern_gestartet and auto[0] == 2:
                    # Linie ganz verloren: weiter erkunden
                    zustand = "erkundet"
                    erk_phase = "vor"
                    erk_treffer = 0
                    erk_linie_ab = time.ticks_add(jetzt_ms, ERKUNDEN_LINIE_PAUSE_MS)
                    turbo = False
                else:
                    halt()
                    zustand = "bereit"
                    meldung = "Linie weg!"
                    turbo = False
                    auto[0] = 0
                    if not fern_gestartet:
                        schreiber_ausgeben()
                    fern_gestartet = False
                merke((jetzt_ms % 100000, grau[0], grau[1], grau[2], grau[3], int(lage * 100),
                       zustand[0], gefahren[0], gefahren[1], int(boden[0]),
                       int(SENSOR.get_offset_track(1)), SENSOR.get_line_sta(1)))

            # --- Fernsteuerung: Fahren gilt nur im Stand (wartet auf B) und nur, solange Befehle kommen ---
            fern_alter = time.ticks_diff(time.ticks_ms(), fern[3])
            fern_da = zustand == "bereit" and fern_alter < FERN_PAUSE_MS
            schalter = fern[2] if fern_alter < 1000 else 0
            fern_sirene = schalter & 1
            if zustand == "bereit":
                links = fern[0] if fern_da else 0
                rechts = fern[1] if fern_da else 0
                if FERN_STOPP_CM and links + rechts > 0 \
                        and werte[0] < FERN_STOPP_CM + FERN_BREMSWEG * (links + rechts) / 2:
                    links = 0           # vorne ist es zu eng: nicht mehr vorwärts
                    rechts = 0
                if links or rechts:
                    fahre(links, rechts, FERN_HOECHSTDREHZAHL)
                    fern_faehrt = True
                elif fern_faehrt:
                    halt()
                    fern_faehrt = False
            hupe = schalter & 2
            if hupe and not fern_hupt and not sirene[0]:
                cyberpi.audio.play_tone(FERN_HUPE)
            elif fern_hupt and not hupe and not sirene[0]:
                cyberpi.audio.stop()
            fern_hupt = hupe
            if zustand != "erkundet" and time.ticks_diff(time.ticks_ms(), fern_messen) >= 0:
                # Abstand zehnmal pro Sekunde (geht schnell), Akku nur ab und zu (ändert sich langsam)
                fern_messen = time.ticks_add(time.ticks_ms(), 100)
                werte[0] = int(mbuild.ultrasonic2.get(1))
                if fern_runde % 100 == 0:
                    werte[1] = int(cyberpi.get_battery())
                fern_runde += 1
            if fern_gestartet and auto[0] == 2 and zustand != "erkundet" and zustand != "bereit" \
                    and werte[0] < ERKUNDEN_ABSTAND_CM:
                # Beim Erkunden steht auf der Linie etwas im Weg: ausweichen wie sonst auch
                zustand = "erkundet"
                turbo = False
                erk_phase = "zurueck"
                erk_bis = time.ticks_add(time.ticks_ms(), ERKUNDEN_ZURUECK_MS)
                erk_linie_ab = time.ticks_add(time.ticks_ms(), ERKUNDEN_LINIE_PAUSE_MS)
                fahre(-ERKUNDEN_DREH_TEMPO, -ERKUNDEN_DREH_TEMPO)
            werte[2] = ZUSTAND_NR[zustand]
            werte[3] = tempo
            werte[4] = 1 if turbo else 0
            werte[5] = 1 if meldung == "Linie weg!" else 0

            if sirene[0] and not (turbo and zustand != "bereit") and not fern_sirene:
                cyberpi.audio.stop()
                sirene[0] = False

            # --- Licht beim Fahren (schnell), Text nur im Stand (langsam) ---
            if zustand == "bereit":
                anzeige = (tempo, helle_linie, meldung)
                if anzeige != anzeige_alt:
                    anzeige_alt = anzeige
                    licht_alt = None
                    if meldung == "Linie weg!":
                        cyberpi.led.on(255, 0, 0)
                    else:
                        cyberpi.led.on(0, 0, 255)
                    zeige("Tempo " + str(tempo), meldung + "  ", "helle Linie " if helle_linie else "dunkle Linie")
                if fern_sirene:
                    sirene_schritt()
                time.sleep(0.02)
            elif (turbo and SIRENE and zustand != "erkundet") or fern_sirene:
                sirene_schritt()
                licht_alt = None
            else:
                if zustand == "erkundet":
                    licht = (150, 0, 255)
                else:
                    licht = (255, 160, 0) if zustand == "sucht" else ((255, 255, 255) if turbo else (0, 255, 0))
                if licht != licht_alt:
                    licht_alt = licht
                    cyberpi.led.on(licht[0], licht[1], licht[2])
    finally:
        halt()
        cyberpi.audio.stop()
