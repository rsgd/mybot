# MyBot

iPad-App zum Steuern eines Makeblock mBot2: selbst fahren, einer Linie folgen, erkunden.

- **Verbindung:** Bluetooth (Web Bluetooth). Auf dem iPad läuft das nur im Browser „Bluefy“.
- **Aufbau:** Vite, TypeScript, SCSS; ausgeliefert als statische Seite bei Cloudflare.
- **Layout:** Figma-Datei „MyBot“.
- **Roboterprogramm:** liegt im Projekt `my-mbot2` (MicroPython, `robot/linie.py`).

## Entwickeln

```
npm install
npm run dev      # http://localhost:5175
npm run build
npm run deploy   # baut und lädt hoch
```
