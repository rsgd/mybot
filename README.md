# MyBot

Eine Web-App, mit der man einen Makeblock **mBot2** steuert: selbst fahren mit zwei Hebeln oder den Roboter allein erkunden lassen. Beim Erkunden weicht er Hindernissen aus und folgt Linien aus Klebeband, die man auf den Boden klebt.

Die App läuft im Browser auf Tablet, Handy oder Rechner und spricht per Bluetooth direkt mit dem Roboter. Sie ist bewusst einfach gehalten: große Flächen, keine Menüs, kein Scrollen. Am besten bedient sie sich im Querformat mit zwei Daumen.

| Steuern | Erkunden |
| --- | --- |
| ![Cockpit im Modus Steuern](docs/steuern.png) | ![Cockpit im Modus Erkunden](docs/erkunden.png) |

## Inhalt

- [Was man braucht](#was-man-braucht)
- [Schnellstart](#schnellstart)
- [Bedienung](#bedienung)
- [Strecken kleben](#strecken-kleben)
- [Knöpfe am Roboter](#knöpfe-am-roboter)
- [Sicherheit](#sicherheit)
- [Roboterprogramm aufspielen](#roboterprogramm-aufspielen)
- [App entwickeln](#app-entwickeln)
- [Auf Cloudflare veröffentlichen](#auf-cloudflare-veröffentlichen)
- [Einstellen und anpassen](#einstellen-und-anpassen)
- [Wie App und Roboter miteinander sprechen](#wie-app-und-roboter-miteinander-sprechen)
- [Wenn etwas nicht geht](#wenn-etwas-nicht-geht)
- [Lizenz](#lizenz)

## Was man braucht

- **Makeblock mBot2** mit CyberPi, Ultraschallsensor vorne und Vierfach-Farbsensor unten (so wie er aus dem Karton kommt). Entwickelt mit Firmware 44.01.017.
- **Ein Gerät mit einem Browser, der Web Bluetooth kann:** Chrome oder Edge auf Android, Windows, macOS, Linux und ChromeOS. Auf iPad und iPhone geht es mit dem kostenlosen Browser **Bluefy** aus dem App Store, weil Safari kein Web Bluetooth kann.
- **Helles Klebeband** für die Strecken, zum Beispiel Malerkrepp auf dunklem Holzboden. Dunkles Band auf hellem Boden geht auch.
- Für eine eigene Adresse: ein kostenloses **Cloudflare-Konto** und Node.js 22.

## Schnellstart

1. **App bereitstellen:** selbst bauen und veröffentlichen, siehe [Auf Cloudflare veröffentlichen](#auf-cloudflare-veröffentlichen).
2. **Verbinden:** Roboter einschalten, die Adresse der App im Browser öffnen, „Verbinden“ tippen und den Eintrag „Makeblock_LE…“ wählen.
3. **Programm aufspielen:** Beim ersten Mal bietet die App an, das Roboterprogramm aufzuspielen. Das dauert zwei bis drei Minuten.
4. **Fahren.**

Wichtig: Der Roboter kann immer nur mit einem Gerät verbunden sein. Die Makeblock-App, mBlock und das Upload-Werkzeug müssen geschlossen sein, sonst findet der Browser ihn nicht.

## Bedienung

Unten wählt man den Modus. Oben steht, ob die Verbindung steht und wie voll der Akku ist.

### Steuern

- **Beschleunigung (rechts):** Finger auf den Griff legen, schon rollt der Roboter langsam los. Hochschieben macht ihn schneller, bis zum vollen Tempo der Motoren. Herunterziehen fährt rückwärts. Loslassen hält an.
- **Lenkung (links):** Griff nach links oder rechts ziehen. Je weiter, desto enger die Kurve. Ohne Beschleunigung dreht er auf der Stelle.
- **Anzeige (Mitte):** Der Ring zeigt das Tempo. Bei hohem Tempo färben sich Anzeige und Fahrhebel rot.
- **Abstandsbalken:** Der schmale Balken rechts in der Anzeige zeigt, wie viel Platz vorne ist. Er läuft leer, je näher ein Hindernis kommt, und wird unter 25 cm rot.

### Erkunden

- **Start / Stopp (links):** Nach „Start“ fährt der Roboter allein. Er fährt geradeaus, bis vorne etwas im Weg ist, setzt kurz zurück, dreht sich zufällig ein Stück und fährt weiter, ähnlich wie ein Rasenmäher-Roboter.
- **Linien:** Kommt er über eine Linie aus Klebeband, folgt er ihr. Die Anzeige wird dann grün. Verliert er die Linie ganz, erkundet er weiter.
- **Fahrstufe (rechts):** vier Stufen für das Tempo, auch während der Fahrt umschaltbar.

### In beiden Modi

- **Hupe:** tönt, solange man drückt.
- **Sirene:** an und aus, mit Blaulicht.
- **Sprechen:** Ein Tipp auf ein Wort, und der Roboter sagt es (Hello, Bye, Yeah, Wow, Laugh, Meow).
- **Licht:** Ein Farbpunkt schaltet die Lampen in dieser Farbe an, der schwarze Punkt schaltet sie aus.

## Strecken kleben

Der Roboter erkennt Linien am Helligkeitsunterschied zum Boden. Er misst beim Start selbst, wie hell der Boden ist, und lernt beim Fahren nach. Man muss nichts von Hand eichen.

### Die Linie

- **Kontrast:** helles Band auf dunklem Boden oder dunkles Band auf hellem Boden. Je deutlicher der Unterschied, desto ruhiger fährt er. Welche Art Linie er sucht, schaltet man am Roboter um (Joystick drücken, siehe [Knöpfe am Roboter](#knöpfe-am-roboter)).
- **Glatt aufkleben:** Falten und lose Ecken werfen Schatten und verwirren den Sensor.
- **Kurven weich:** lieber einen weiten Bogen aus mehreren kurzen Stücken als einen scharfen Knick. Bei hohem Tempo fliegt er sonst aus der Kurve.
- **Kurze Lücken sind in Ordnung:** Dielenfugen und kleine Unterbrechungen überfährt er einfach.
- **Unruhiger Boden:** Stark gemaserte oder gefleckte Böden können wie eine Linie aussehen. Dann lieber einen ruhigeren Untergrund suchen oder eine Bahn aus Packpapier auslegen.

### Zeichen auf der Strecke

Zeichen sind kurze Streifen **quer über die Linie**, so lang, dass sie unter dem ganzen Sensor durchreichen: Alle vier Messpunkte müssen den Streifen gleichzeitig sehen.

| Zeichen | So wird geklebt | Was der Roboter tut |
| --- | --- | --- |
| **Haltestelle** | ein Querstreifen | hält an, piept, leuchtet lila, wartet 3 Sekunden, fährt weiter |
| **Turbo an** | zwei Querstreifen kurz hintereinander, höchstens 8 cm Abstand (sie dürfen sich auch berühren) | fährt dreimal so schnell, mit Sirene und Blaulicht |
| **Turbo aus** | ein Querstreifen auf der Turbo-Strecke | fährt wieder normal |

Tipps dazu:

- **Turbo-Strecken gerade kleben.** Im Turbo lenkt der Roboter nur sanft. In einer Kurve schaltet er den Turbo von selbst ab.
- **Abstand halten:** Zwischen zwei verschiedenen Zeichen großzügig Platz lassen (bei uns mindestens 30 cm), sonst liest er sie als ein Zeichen.
- **Haltestelle und Turbo nicht mischen:** Ein einzelner Streifen kurz vor einem Turbo-Paar wird leicht als Teil des Paars gelesen.

### Das Ende der Linie

- **Beim Erkunden** (aus der App gestartet): Am Linienende schaut er kurz nach links und rechts. Findet er nichts, erkundet er weiter.
- **Mit Knopf B gestartet:** Am Linienende dreht er um und fährt zurück. Eine Linie mit zwei offenen Enden wird so zur Pendelstrecke.

### Ideen für Strecken

- ein Oval mit einer Haltestelle als „Bahnhof“
- eine lange Gerade mit Turbo-Paar am Anfang und einem Streifen am Ende als Rennstrecke
- mehrere kurze Linien im Raum verteilt: Beim Erkunden findet er sie zufällig und fährt sie ab

## Knöpfe am Roboter

Das Roboterprogramm funktioniert auch ohne App:

| Knopf | Wirkung |
| --- | --- |
| **B** | Linie folgen starten (Roboter auf die Linie stellen) |
| **A** | anhalten |
| **Joystick hoch / runter** | schneller / langsamer |
| **Joystick drücken** | helle Linie ↔ dunkle Linie (nur im Stand) |

Die Lampen zeigen, was er tut: blau = wartet, grün = folgt der Linie, weiß/blau blinkend = Turbo, gelb = sucht die Linie, lila = Haltestelle, violett = erkundet, rot = Linie verloren.

## Sicherheit

- **Verbindung weg, Roboter steht:** Beim Steuern hält er an, wenn eine halbe Sekunde lang kein Befehl mehr kommt. Beim Erkunden hält er an, wenn sich die App zwei Sekunden lang nicht meldet (Gerät gesperrt, Browser geschlossen, außer Reichweite).
- **Hindernis-Schutz beim Steuern:** Ist vorne zu wenig Platz, fährt er nicht mehr vorwärts. Bei hohem Tempo greift das früher. Drehen und Rückwärtsfahren gehen weiter.
- **Grenzen:** Der Ultraschallsensor sieht nur geradeaus. Tischbeine, schräge Flächen, weiche Stoffe und Treppenstufen nach unten erkennt er nicht zuverlässig. Bei vollem Tempo ist der Roboter schnell. Kinder sollten in der Nähe von Treppen und zerbrechlichen Dingen nicht allein fahren.
- **Knopf A** am Roboter hält ihn immer an.

## Roboterprogramm aufspielen

Das Programm liegt in [`robot/linie.py`](robot/linie.py) (MicroPython). Es muss als Hauptprogramm auf dem CyberPi laufen.

**Aus der App (am einfachsten):** Nach dem Verbinden prüft die App, ob das Programm auf dem Roboter läuft. Fehlt es oder ist es zu alt, bietet sie „Programm aufspielen“ an. Das dauert zwei bis drei Minuten, der Roboter startet danach neu. Ein Rechner ist dafür nicht nötig. Wer das Programm absichtlich neu aufspielen will, hängt `?aufspielen` an die Adresse der App.

**Mit dem Werkzeug mbot2-ble (für die Entwicklung):** [mbot2-ble](https://github.com/Coletronix/mbot2-ble) lädt Programme per Bluetooth vom Rechner hoch, ohne mBlock und ohne Kabel. Es gibt eine Erweiterung für VS Code und ein Kommandozeilen-Werkzeug. Die Installation steht in dessen README. Danach:

```console
mbot2 scan                     # zeigt Roboter in der Nähe
mbot2 upload robot/linie.py    # lädt hoch, der Roboter startet neu
```

In beiden Fällen muss der Akkuschalter des mBot2 an sein, und kein anderes Gerät darf mit ihm verbunden sein. Der Roboter sollte stehen. Nach dem Neustart leuchtet er blau und wartet.

Wer `linie.py` so ändert, dass App und Roboter nicht mehr zusammenpassen, erhöht die Zahl `cyberpi.mybot` im Programm und `PROGRAMM_VERSION` in `src/ts/robot/aufspielen.ts`. Dann bietet die App das Aufspielen von selbst an.

## App entwickeln

Die App ist eine statische Seite: Vite, TypeScript, SCSS, keine Laufzeit-Abhängigkeiten, kein Server.

```console
npm install
npm run dev        # Entwicklungsserver auf http://localhost:5175
npm run build      # prüft die Typen und baut nach dist/
npm run format     # Code formatieren (Prettier)
```

- **Vorschau ohne Roboter:** `http://localhost:5175/?demo` zeigt das Cockpit mit erfundenen Messwerten, `?demo=erkunden` den zweiten Modus. Praktisch für Layout-Arbeit.
- **Mit Roboter am Rechner:** Chrome kann Web Bluetooth. `localhost` gilt als sichere Adresse, es geht also direkt aus dem Entwicklungsserver.
- **Auf anderen Geräten** (Tablet, Handy) braucht die Seite HTTPS, also eine veröffentlichte Adresse.

### Aufbau

```
index.html
src/ts/main.ts               Start, Verbinden-Screen
src/ts/cockpit.ts            das Cockpit mit beiden Modi
src/ts/robot/ble.ts          Bluetooth-Verbindung und Rahmenformat des CyberPi
src/ts/robot/steuerung.ts    Takt der Fahrbefehle, Stellwerte der App
src/ts/robot/aufspielen.ts   spielt das Roboterprogramm aus der App auf
src/styles/                  Farben (_tokens.scss) und Layout (main.scss)
src/icons/                   Phosphor Icons (MIT)
robot/linie.py               das Programm auf dem Roboter
```

Das Layout füllt immer den ganzen Bildschirm und scrollt nie. Die Flächen passen sich über ein CSS-Grid der Bildschirmgröße an.

## Auf Cloudflare veröffentlichen

Die App läuft als statische Seite bei Cloudflare (Workers mit statischen Dateien). Das kostenlose Konto reicht.

1. **Konto anlegen** auf [cloudflare.com](https://www.cloudflare.com/).
2. **Anmelden** auf dem Rechner:
   ```console
   npx wrangler login
   ```
3. **Namen wählen:** In `wrangler.jsonc` steht bei `name` der Projektname. Er bestimmt die Adresse: `https://<name>.<dein-konto>.workers.dev`.
4. **Veröffentlichen:**
   ```console
   npm run deploy
   ```
   Das baut die App und lädt den Ordner `dist/` hoch. Am Ende steht die Adresse in der Ausgabe.
5. **Auf dem Gerät** die Adresse im Browser öffnen (auf iPad und iPhone in Bluefy) und als Lesezeichen ablegen.

Hat man mehrere Cloudflare-Konten, wählt man das Konto vorher mit `export CLOUDFLARE_ACCOUNT_ID=…`. Eine eigene Domain lässt sich im Cloudflare-Dashboard beim Worker unter „Domains & Routes“ eintragen.

Jeder, der die Adresse kennt, kann die Seite öffnen. Steuern kann er aber nur einen Roboter, der eingeschaltet in seiner Bluetooth-Reichweite steht. Die App speichert und überträgt keine Daten.

## Einstellen und anpassen

Alle Stellwerte stehen als kommentierte Zahlen am Anfang der jeweiligen Datei.

**In der App** (`src/ts/robot/steuerung.ts`, danach neu veröffentlichen):

| Wert | Bedeutung |
| --- | --- |
| `TEMPO_VOR`, `TEMPO_ZURUECK` | Höchsttempo des Fahrhebels vorwärts und rückwärts |
| `TEMPO_ANTIPPEN` | Tempo beim bloßen Auflegen des Fingers |
| `DREH_TEMPO`, `KURVE_INNEN` | wie schnell er auf der Stelle dreht, wie eng die Kurve bei vollem Lenkausschlag ist |
| `FAHRSTUFEN` | Tempo der vier Fahrstufen beim Erkunden |
| `TEMPO_ROT`, `ABSTAND_ROT_CM` | ab wann Anzeige und Abstandsbalken rot werden |

Die Wörter unter „Sprechen“ und die Lichtfarben stehen oben in `src/ts/cockpit.ts`.

**Im Roboterprogramm** (`robot/linie.py`, danach neu aufspielen):

| Wert | Bedeutung |
| --- | --- |
| `LENKSTAERKE`, `DAEMPFUNG`, `GLAETTUNG` | wie kräftig und wie ruhig er der Linie folgt |
| `KONTRAST`, `SCHWELLE` | wie deutlich sich die Linie vom Boden abheben muss |
| `STOPP_SEKUNDEN`, `TURBO_FAKTOR`, `SIRENE` | Haltestelle und Turbo |
| `AM_ENDE_WENDEN` | am Linienende umdrehen oder stehen bleiben |
| `FERN_PAUSE_MS`, `FERN_AUTO_PAUSE_MS` | nach wie viel Funkstille er anhält |
| `FERN_STOPP_CM`, `FERN_BREMSWEG` | Hindernis-Schutz beim Steuern (0 schaltet ihn aus) |
| `ERKUNDEN_…` | Abstand zum Ausweichen, Drehdauer, ob er Linien folgt |

## Wie App und Roboter miteinander sprechen

Der CyberPi nimmt über Bluetooth kurze Python-Ausdrücke entgegen und schickt das Ergebnis zurück. Die App nutzt das so:

- Das Roboterprogramm stellt zwei Funktionen bereit:
  - `cyberpi.f(links, rechts, schalter, tempo)`: Tempo für das linke und rechte Rad, Schalter für Sirene (1) und Hupe (2), Fahrstufe fürs Erkunden.
  - `cyberpi.m(modus, tempo)`: 0 = Stopp, 1 = Linie folgen, 2 = Erkunden.
- Beide antworten mit `[Abstand in cm, Akku in %, Zustand, Tempo, Turbo, Linie verloren]`.
- Die App ruft `f` beim Fahren etwa zehnmal pro Sekunde auf. Jeder Aufruf ist zugleich das Lebenszeichen: Bleibt er aus, hält der Roboter an.
- Licht und Töne schickt die App als einzelne Befehle (`cyberpi.led.on(…)`, `cyberpi.audio.play(…)`).

Das Rahmenformat der Bluetooth-Pakete steht in `src/ts/robot/ble.ts` und stammt aus dem Projekt [mbot2-ble](https://github.com/Coletronix/mbot2-ble).

Eine Besonderheit des Farbsensors, die viel Zeit gekostet hat: Nur `get_gray` liefert frische Messwerte, braucht aber rund 33 Millisekunden pro Messpunkt. Die schnellen Funktionen (`is_line`, `get_offset_track` und ähnliche) lesen einen Zwischenspeicher, der sich nur selten ändert, und taugen nicht zum Regeln. Außerdem: keine Einstellbefehle an den Sensor schicken (etwa `close_led`). Das kann die Sensorleitung lahmlegen, bis man den Roboter aus- und wieder einschaltet.

## Wenn etwas nicht geht

| Problem | Ursache und Abhilfe |
| --- | --- |
| „Dieser Browser kann kein Bluetooth“ | Chrome oder Edge benutzen, auf iPad und iPhone Bluefy statt Safari. |
| Der Roboter taucht in der Liste nicht auf | Akkuschalter an? Ein anderes Gerät oder eine andere App ist noch verbunden: Makeblock-App, mBlock, einen zweiten Browser-Tab oder das Upload-Werkzeug schließen. Notfalls den Roboter aus- und einschalten. |
| Verbunden, aber nichts reagiert | Auf dem Roboter läuft ein anderes Programm. Die App mit `?aufspielen` in der Adresse öffnen und das Programm neu aufspielen. |
| Er fährt nicht vorwärts | Vorne ist etwas im Weg, der Abstandsbalken ist rot. Zurücksetzen oder drehen. |
| Er bleibt immer wieder stehen | Funkverbindung schwach: mit dem Gerät näher herangehen. |
| Er hält den Boden für eine Linie | Boden zu unruhig. `ERKUNDEN_LINIE = False` schaltet das Linienfolgen beim Erkunden ab, ein höherer `SCHWELLE`-Wert macht ihn strenger. |
| Haltestelle oder Turbo werden nicht erkannt | Querstreifen breiter kleben, sodass er über den ganzen Sensor reicht. Zeichen weiter auseinander setzen. Langsamer fahren. |
| Abstand zeigt dauerhaft 300 | Der Ultraschallsensor meldet „nichts in Sicht“. Stecker prüfen, Roboter aus- und einschalten. |

## Lizenz

[MIT](LICENSE). Die Icons stammen von [Phosphor Icons](https://phosphoricons.com/) (MIT).

MyBot ist ein privates Projekt und steht in keiner Verbindung zu Makeblock. „mBot2“ und „CyberPi“ sind Marken von Makeblock.
