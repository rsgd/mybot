// Das Cockpit „Selbst fahren“: Lenktasten links, Anzeige in der Mitte, Fahrhebel rechts.

import { EXEC } from '@ts/robot/ble';
import { EINSTELLUNG, Steuerung, type Verbindung } from '@ts/robot/steuerung';
import iconAkku from '../icons/battery-high.svg?raw';
import iconBluetooth from '../icons/bluetooth.svg?raw';
import iconErkunden from '../icons/compass.svg?raw';
import iconHupe from '../icons/megaphone.svg?raw';
import iconLicht from '../icons/lightbulb.svg?raw';
import iconLinie from '../icons/path.svg?raw';
import iconSelbst from '../icons/steering-wheel.svg?raw';
import iconSirene from '../icons/siren.svg?raw';

// Farbpunkt in der App und die Farbe, die die Lampen am Roboter dazu zeigen.
const LICHTFARBEN: { punkt: string; lampe: [number, number, number] }[] = [
    { punkt: '#f2f2ef', lampe: [255, 255, 255] },
    { punkt: '#1bd3f5', lampe: [0, 200, 255] },
    { punkt: '#1afcb9', lampe: [0, 255, 120] },
    { punkt: '#ffe069', lampe: [255, 200, 0] },
    { punkt: '#f88fff', lampe: [255, 0, 200] },
    { punkt: '#c9acff', lampe: [120, 60, 255] },
    { punkt: '#ff5a4f', lampe: [255, 0, 0] },
];

const RING_UMFANG = 2 * Math.PI * 141;

/** Meldet, solange ein Finger auf dem Element liegt. */
function halten(el: HTMLElement, melde: (gedrueckt: boolean) => void): void {
    const los = () => {
        el.classList.remove('ist-gedrueckt');
        melde(false);
    };
    el.addEventListener('pointerdown', (ev) => {
        el.setPointerCapture(ev.pointerId);
        el.classList.add('ist-gedrueckt');
        melde(true);
    });
    el.addEventListener('pointerup', los);
    el.addEventListener('pointercancel', los);
    el.addEventListener('lostpointercapture', los);
}

export function zeigeCockpit(app: HTMLElement, roboter: Verbindung, name: string): Steuerung {
    const steuerung = new Steuerung(roboter);
    app.innerHTML = `
        <div class="cockpit">
            <header class="kopf">
                <div class="kopf__gruppe">
                    <span class="titel">MyBot</span>
                    <span class="kopf__status">${iconBluetooth}<span data-status>Verbunden</span></span>
                </div>
                <div class="kopf__gruppe">
                    <span class="kopf__akku">${iconAkku}<span data-akku>Akku –</span></span>
                </div>
            </header>

            <section class="spalte spalte--links">
                <button class="taste" type="button" data-hupe>${iconHupe}<span>Hupe</span></button>
                <button class="taste" type="button" data-sirene>${iconSirene}<span>Sirene</span></button>
                <div class="lenk" data-lenk>
                    <div class="lenk__kopf">
                        <span class="titel">Lenkung</span>
                        <span class="lenk__richtung" data-lenkrichtung></span>
                    </div>
                    <div class="lenk__griff" data-lenkgriff><i></i></div>
                </div>
                <button class="taste taste--breit" type="button" data-licht>${iconLicht}<span>Licht</span></button>
                <div class="karte karte--farben">
                    <span class="titel">Lichtfarbe</span>
                    <div class="farben" data-farben></div>
                </div>
            </section>

            <section class="anzeige">
                <div class="anzeige__kopf">
                    <span class="titel">Selbst fahren</span>
                    <span data-fahrer>Du steuerst</span>
                </div>
                <div class="anzeige__mitte">
                    <div class="ring">
                        <svg viewBox="0 0 300 300" aria-hidden="true">
                            <circle class="ring__spur" cx="150" cy="150" r="141" />
                            <circle class="ring__bogen" cx="150" cy="150" r="141" data-bogen />
                            <circle class="ring__kreis" cx="150" cy="150" r="126" />
                        </svg>
                        <div class="ring__wert">
                            <span class="ring__zahl" data-tempo>0</span>
                            <span class="titel">Tempo</span>
                        </div>
                    </div>
                </div>
                <div class="abstand" data-abstand-balken>
                    <div class="abstand__bahn"><i data-fuellung></i></div>
                    <span class="abstand__zahl" data-abstand>–</span>
                    <span class="abstand__einheit">cm</span>
                </div>
            </section>

            <section class="hebel" data-hebel>
                <div class="hebel__kopf">
                    <span class="titel">Beschleunigung</span>
                    <span class="hebel__richtung" data-richtung></span>
                </div>
                <div class="hebel__griff" data-griff><i></i></div>
            </section>

            <nav class="tabs">
                <button class="tab ist-aktiv" type="button">${iconSelbst}<span>Selbst fahren</span></button>
                <button class="tab" type="button" disabled>${iconLinie}<span>Linie folgen</span></button>
                <button class="tab" type="button" disabled>${iconErkunden}<span>Erkunden</span></button>
            </nav>
        </div>`;

    const finde = <T extends HTMLElement>(wahl: string) => app.querySelector<T>(wahl)!;
    const tempoEl = finde('[data-tempo]');
    const bogen = app.querySelector<SVGCircleElement>('[data-bogen]')!;
    const balken = finde('[data-abstand-balken]');
    const fuellung = finde('[data-fuellung]');
    const hebel = finde('[data-hebel]');
    const griff = finde('[data-griff]');
    const richtung = finde('[data-richtung]');

    finde('[data-status]').textContent = name ? `Verbunden · ${name}` : 'Verbunden';

    function zeichne(): void {
        const tempo = steuerung.tempo;
        tempoEl.textContent = String(Math.abs(tempo));
        const anteil = Math.abs(tempo) / EINSTELLUNG.TEMPO_VOR;
        bogen.style.strokeDasharray = `${anteil * RING_UMFANG} ${RING_UMFANG}`;
        richtung.textContent = tempo > 0 ? 'Vorwärts' : tempo < 0 ? 'Rückwärts' : '';
        hebel.classList.toggle('ist-vor', tempo > 0);
        hebel.classList.toggle('ist-zurueck', tempo < 0);
    }

    // --- Fahrhebel: Griff hochziehen = vorwärts, runterziehen = rückwärts, loslassen = halt ---
    let startY = 0;
    let zieht = false;
    const antippen = EINSTELLUNG.TEMPO_ANTIPPEN / EINSTELLUNG.TEMPO_VOR;
    const spiel = 10; // so viele Pixel darf der Finger nach unten rutschen, bevor es rückwärts geht
    const setzeHebel = (wert: number, auf: number, ab: number) => {
        steuerung.hebel = Math.abs(wert) < 0.06 ? 0 : wert;
        hebel.style.setProperty('--auf', `${auf}px`);
        hebel.style.setProperty('--ab', `${ab}px`);
        zeichne();
        steuerung.anstoss();
    };
    griff.addEventListener('pointerdown', (ev) => {
        griff.setPointerCapture(ev.pointerId);
        startY = ev.clientY;
        zieht = true;
        hebel.classList.add('ist-gezogen');
        // Schon das Auflegen des Fingers fährt langsam an.
        setzeHebel(antippen, 0, 0);
    });
    griff.addEventListener('pointermove', (ev) => {
        if (!zieht) return;
        const hoehe = hebel.clientHeight;
        const wegVor = hoehe * 0.24;
        const wegZurueck = hoehe * 0.11;
        const weg = startY - ev.clientY;
        if (weg >= 0) {
            const auf = Math.min(weg, wegVor);
            setzeHebel(antippen + (1 - antippen) * (auf / wegVor), auf, 0);
        } else if (-weg < spiel) {
            setzeHebel(antippen, 0, 0);
        } else {
            const ab = Math.min(-weg, wegZurueck);
            setzeHebel(-(ab - spiel) / (wegZurueck - spiel), 0, ab);
        }
    });
    const hebelLos = () => {
        if (!zieht) return;
        zieht = false;
        hebel.classList.remove('ist-gezogen');
        setzeHebel(0, 0, 0);
    };
    griff.addEventListener('pointerup', hebelLos);
    griff.addEventListener('pointercancel', hebelLos);
    griff.addEventListener('lostpointercapture', hebelLos);

    // --- Lenkhebel: Griff nach links oder rechts ziehen, je weiter desto enger die Kurve ---
    const lenk = finde('[data-lenk]');
    const lenkGriff = finde('[data-lenkgriff]');
    const lenkRichtung = finde('[data-lenkrichtung]');
    let lenkStartX = 0;
    let lenkZieht = false;
    const setzeLenkung = (wert: number, links: number, rechts: number) => {
        steuerung.lenken = Math.abs(wert) < 0.08 ? 0 : wert;
        lenk.style.setProperty('--links', `${links}px`);
        lenk.style.setProperty('--rechts', `${rechts}px`);
        lenk.classList.toggle('ist-links', steuerung.lenken < 0);
        lenk.classList.toggle('ist-rechts', steuerung.lenken > 0);
        lenkRichtung.textContent =
            steuerung.lenken < 0 ? 'Links' : steuerung.lenken > 0 ? 'Rechts' : '';
        steuerung.anstoss();
    };
    lenkGriff.addEventListener('pointerdown', (ev) => {
        lenkGriff.setPointerCapture(ev.pointerId);
        lenkStartX = ev.clientX;
        lenkZieht = true;
        lenk.classList.add('ist-gezogen');
    });
    lenkGriff.addEventListener('pointermove', (ev) => {
        if (!lenkZieht) return;
        const hoechst = lenk.clientWidth * 0.36;
        const weg = Math.max(-hoechst, Math.min(hoechst, ev.clientX - lenkStartX));
        setzeLenkung(weg / hoechst, weg < 0 ? -weg : 0, weg > 0 ? weg : 0);
    });
    const lenkLos = () => {
        if (!lenkZieht) return;
        lenkZieht = false;
        lenk.classList.remove('ist-gezogen');
        setzeLenkung(0, 0, 0);
    };
    lenkGriff.addEventListener('pointerup', lenkLos);
    lenkGriff.addEventListener('pointercancel', lenkLos);
    lenkGriff.addEventListener('lostpointercapture', lenkLos);

    // --- Hupe (solange gedrückt) und Sirene (an/aus) ---
    halten(finde('[data-hupe]'), (gedrueckt) => {
        steuerung.hupe = gedrueckt;
        steuerung.anstoss();
    });

    // --- Licht ---
    let lichtAn = false;
    let farbe = 1;
    const lichtTaste = finde('[data-licht]');
    const farben = finde('[data-farben]');
    const sendeLicht = () => {
        lichtTaste.classList.toggle('ist-an', lichtAn);
        for (const [i, punkt] of [...farben.children].entries()) {
            punkt.classList.toggle('ist-gewaehlt', i === farbe);
        }
        const [r, g, b] = LICHTFARBEN[farbe].lampe;
        const code = lichtAn ? `cyberpi.led.on(${r},${g},${b})` : 'cyberpi.led.off()';
        roboter.senden(code, EXEC, 1500).catch(() => {});
    };
    LICHTFARBEN.forEach((eintrag, i) => {
        const punkt = document.createElement('button');
        punkt.type = 'button';
        punkt.className = 'farben__punkt';
        punkt.style.background = eintrag.punkt;
        punkt.addEventListener('click', () => {
            farbe = i;
            lichtAn = true;
            sendeLicht();
        });
        farben.append(punkt);
    });
    lichtTaste.addEventListener('click', () => {
        lichtAn = !lichtAn;
        sendeLicht();
    });

    const sireneTaste = finde('[data-sirene]');
    sireneTaste.addEventListener('click', () => {
        steuerung.sirene = !steuerung.sirene;
        sireneTaste.classList.toggle('ist-an', steuerung.sirene);
        steuerung.anstoss();
        // Die Sirene blinkt blau und weiß. Danach wieder die gewählte Lichtfarbe zeigen.
        if (!steuerung.sirene) setTimeout(sendeLicht, 300);
    });

    // --- Antworten des Roboters ---
    steuerung.beiWerten = (werte) => {
        // Balken: voll = viel Platz, läuft leer und wird rot, je näher ein Hindernis kommt.
        const anteil = Math.min(1, werte.abstand / EINSTELLUNG.ABSTAND_VOLL_CM);
        fuellung.style.height = `${anteil * 100}%`;
        balken.classList.toggle('ist-eng', werte.abstand < EINSTELLUNG.ABSTAND_ROT_CM);
        finde('[data-abstand]').textContent = werte.abstand >= 300 ? '300+' : String(werte.abstand);
        finde('[data-akku]').textContent = `Akku ${werte.akku} %`;
        zeichne();
    };
    steuerung.beiAussetzer = (gestoert) => {
        finde('[data-fahrer]').textContent = gestoert ? 'Keine Antwort vom mBot' : 'Du steuerst';
    };

    // Geht die App in den Hintergrund, alles loslassen.
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            steuerung.allesLos();
            hebelLos();
            lenkLos();
        }
    });

    sendeLicht();
    zeichne();
    steuerung.start();
    return steuerung;
}
