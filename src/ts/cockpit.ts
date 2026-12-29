// Das Cockpit mit drei Fahrmodi:
//   Steuern: Lenkhebel links, Fahrhebel rechts.
//   Erkunden: Start/Stopp links, Fahrstufe rechts. Der Roboter fährt dann selbst, weicht
//   Hindernissen aus und folgt einer Linie, wenn er eine findet.

import { EXEC } from '@ts/robot/ble';
import {
    EINSTELLUNG,
    MODUS,
    Steuerung,
    type Messwerte,
    type Verbindung,
} from '@ts/robot/steuerung';
import iconAkku from '../icons/battery-high.svg?raw';
import iconBluetooth from '../icons/bluetooth.svg?raw';
import iconErkunden from '../icons/compass.svg?raw';
import iconHupe from '../icons/megaphone.svg?raw';
import iconSelbst from '../icons/steering-wheel.svg?raw';
import iconSirene from '../icons/siren.svg?raw';
import iconStart from '../icons/play.svg?raw';
import iconStopp from '../icons/stop.svg?raw';

type Fahrmodus = 'selbst' | 'erkunden';

const TITEL: Record<Fahrmodus, string> = {
    selbst: 'Steuern',
    erkunden: 'Erkunden',
};

// Farbpunkt in der App und die Farbe, die die Lampen am Roboter dazu zeigen. Der erste Punkt ist „aus“.
const LICHTFARBEN: { punkt: string; lampe: [number, number, number] | null }[] = [
    { punkt: '#0e0e0e', lampe: null },
    { punkt: '#f2f2ef', lampe: [255, 255, 255] },
    { punkt: '#1bd3f5', lampe: [0, 200, 255] },
    { punkt: '#1afcb9', lampe: [0, 255, 120] },
    { punkt: '#ffe069', lampe: [255, 200, 0] },
    { punkt: '#f88fff', lampe: [255, 0, 200] },
    { punkt: '#c9acff', lampe: [120, 60, 255] },
    { punkt: '#ff5a4f', lampe: [255, 0, 0] },
];

// Was der Roboter sagen kann: Beschriftung in der App und der Name des eingebauten Tons.
const WOERTER: [string, string][] = [
    ['Hello', 'hello'],
    ['Bye', 'bye'],
    ['Yeah', 'yeah'],
    ['Wow', 'wow'],
    ['Laugh', 'laugh'],
    ['Meow', 'meow'],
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
    const stufen = [...EINSTELLUNG.FAHRSTUFEN].reverse();
    app.innerHTML = `
        <div class="cockpit" data-modus="selbst">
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
                <div class="lenk nur-selbst" data-lenk>
                    <div class="lenk__kopf">
                        <span class="titel">Lenkung</span>
                        <span class="lenk__richtung" data-lenkrichtung></span>
                    </div>
                    <div class="lenk__griff" data-lenkgriff><i></i></div>
                </div>
                <button class="start nur-auto" type="button" data-start>
                    <span class="start__icon" data-starticon>${iconStart}</span>
                    <span data-starttext>Start</span>
                </button>
                <div class="karte">
                    <span class="titel">Sprechen</span>
                    <div class="woerter" data-woerter></div>
                </div>
                <div class="karte">
                    <span class="titel">Licht</span>
                    <div class="farben" data-farben></div>
                </div>
            </section>

            <section class="anzeige">
                <div class="anzeige__kopf">
                    <span class="titel" data-titel>Steuern</span>
                    <span data-lage>Du steuerst</span>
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
                            <span class="titel" data-tempotext>Tempo</span>
                        </div>
                    </div>
                </div>
                <div class="abstand" data-abstand-balken>
                    <div class="abstand__bahn"><i data-fuellung></i></div>
                    <span class="abstand__zahl" data-abstand>–</span>
                    <span class="abstand__einheit">cm</span>
                </div>
            </section>

            <section class="hebel nur-selbst" data-hebel>
                <div class="hebel__kopf">
                    <span class="titel">Beschleunigung</span>
                    <span class="hebel__richtung" data-richtung></span>
                </div>
                <div class="hebel__griff" data-griff><i></i></div>
            </section>

            <section class="stufen nur-auto">
                <div class="stufen__kopf">
                    <span class="titel">Fahrstufe</span>
                    <span class="stufen__hinweis">Tempo der Automatik</span>
                </div>
                ${stufen
                    .map(
                        (tempo, i) =>
                            `<button class="stufe" type="button" data-stufe="${tempo}"><span>${stufen.length - i}</span><span>Tempo ${tempo}</span></button>`,
                    )
                    .join('')}
            </section>

            <nav class="tabs">
                <button class="tab" type="button" data-tab="selbst">${iconSelbst}<span>Steuern</span></button>
                <button class="tab" type="button" data-tab="erkunden">${iconErkunden}<span>Erkunden</span></button>
            </nav>
        </div>`;

    const finde = <T extends HTMLElement>(wahl: string) => app.querySelector<T>(wahl)!;
    const cockpit = finde('.cockpit');
    const tempoEl = finde('[data-tempo]');
    const tempoText = finde('[data-tempotext]');
    const lage = finde('[data-lage]');
    const bogen = app.querySelector<SVGCircleElement>('[data-bogen]')!;
    const hebel = finde('[data-hebel]');
    const griff = finde('[data-griff]');
    const richtung = finde('[data-richtung]');
    const balken = finde('[data-abstand-balken]');
    const fuellung = finde('[data-fuellung]');
    const startTaste = finde('[data-start]');

    let modus: Fahrmodus = 'selbst';
    let werte: Messwerte | null = null;
    let gestoert = false;
    // Gewählte Fahrstufe beim Erkunden
    const stufe = { erkunden: EINSTELLUNG.FAHRSTUFEN[1] };

    finde('[data-status]').textContent = name ? `Verbunden · ${name}` : 'Verbunden';

    /** Fährt der Roboter gerade selbst (Linie oder Erkunden)? */
    const faehrtSelbst = () => !!werte && werte.zustand !== 0;

    function zeichne(): void {
        let tempo = steuerung.tempo;
        let text = 'Tempo';
        let lagebericht = 'Du steuerst';
        if (modus !== 'selbst') {
            tempo = 0;
            lagebericht = 'Bereit';
            if (werte && werte.zustand !== 0) {
                tempo = werte.tempo;
                if (werte.turbo) {
                    tempo = Math.min(EINSTELLUNG.HOECHSTDREHZAHL, tempo * EINSTELLUNG.TURBO_FAKTOR);
                    text = 'Tempo · Turbo';
                }
                lagebericht = ['', 'Folgt der Linie', 'Sucht die Linie', 'Erkundet'][werte.zustand];
            }
        }
        tempoEl.textContent = String(Math.abs(tempo));
        tempoText.textContent = text;
        lage.textContent = gestoert ? 'Keine Antwort vom mBot' : lagebericht;
        const anteil = Math.min(1, Math.abs(tempo) / EINSTELLUNG.TEMPO_VOR);
        bogen.style.strokeDasharray = `${anteil * RING_UMFANG} ${RING_UMFANG}`;
        richtung.textContent =
            steuerung.tempo > 0 ? 'Vorwärts' : steuerung.tempo < 0 ? 'Rückwärts' : '';
        hebel.classList.toggle('ist-vor', steuerung.tempo > 0);
        hebel.classList.toggle('ist-zurueck', steuerung.tempo < 0);

        // Farbe der Anzeige: Cyan beim Selbstfahren, Violett beim Erkunden, Mint auf der Linie.
        const aufLinie =
            modus !== 'selbst' && !!werte && (werte.zustand === 1 || werte.zustand === 2);
        // Rot bei hohem Tempo.
        const schnell = Math.abs(tempo) >= EINSTELLUNG.TEMPO_ROT;
        cockpit.dataset.ton = schnell ? 'schnell' : aufLinie ? 'linie' : modus;
        hebel.classList.toggle('ist-schnell', schnell && modus === 'selbst');

        const laeuft = faehrtSelbst();
        startTaste.classList.toggle('ist-stopp', laeuft);
        finde('[data-starttext]').textContent = laeuft ? 'Stopp' : 'Start';
        const icon = finde('[data-starticon]');
        if (icon.dataset.zeigt !== String(laeuft)) {
            icon.dataset.zeigt = String(laeuft);
            icon.innerHTML = laeuft ? iconStopp : iconStart;
        }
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
        // Vorwärts reicht der Weg bis knapp unter die Kopfzeile des Felds (Nulllinie bei 56 % der Höhe).
        const wegVor = Math.max(40, hoehe * 0.56 - 53 - 28 - 8);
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

    // --- Hupe (solange gedrückt) ---
    halten(finde('[data-hupe]'), (gedrueckt) => {
        steuerung.hupe = gedrueckt;
        steuerung.anstoss();
    });

    // --- Licht: ein Farbpunkt wählt die Farbe, der schwarze Punkt schaltet aus ---
    let farbe = 0;
    const farben = finde('[data-farben]');
    const sendeLicht = () => {
        for (const [i, punkt] of [...farben.children].entries()) {
            punkt.classList.toggle('ist-gewaehlt', i === farbe);
        }
        const lampe = LICHTFARBEN[farbe].lampe;
        const code = lampe ? `cyberpi.led.on(${lampe.join(',')})` : 'cyberpi.led.off()';
        roboter.senden(code, EXEC, 1500).catch(() => {});
    };
    LICHTFARBEN.forEach((eintrag, i) => {
        const punkt = document.createElement('button');
        punkt.type = 'button';
        punkt.className = eintrag.lampe ? 'farben__punkt' : 'farben__punkt farben__punkt--aus';
        punkt.style.background = eintrag.punkt;
        punkt.setAttribute('aria-label', eintrag.lampe ? 'Lichtfarbe' : 'Licht aus');
        punkt.addEventListener('click', () => {
            farbe = i;
            sendeLicht();
        });
        farben.append(punkt);
    });

    // --- Sirene (an/aus) ---
    const sireneTaste = finde('[data-sirene]');
    sireneTaste.addEventListener('click', () => {
        steuerung.sirene = !steuerung.sirene;
        sireneTaste.classList.toggle('ist-an', steuerung.sirene);
        steuerung.anstoss();
        // Die Sirene blinkt blau und weiß. Danach wieder die gewählte Lichtfarbe zeigen.
        if (!steuerung.sirene) setTimeout(sendeLicht, 1200);
    });

    // --- Sprechen: ein Tipp, der Roboter sagt das Wort einmal ---
    const woerter = finde('[data-woerter]');
    for (const [text, ton] of WOERTER) {
        const wort = document.createElement('button');
        wort.type = 'button';
        wort.className = 'wort';
        wort.textContent = text;
        wort.addEventListener('click', () => {
            roboter.senden(`cyberpi.audio.play('${ton}')`, EXEC, 1500).catch(() => {});
        });
        woerter.append(wort);
    }

    // --- Fahrmodus wechseln (Tab-Leiste unten) ---
    const zeigeStufe = () => {
        if (modus === 'selbst') return;
        for (const el of app.querySelectorAll<HTMLElement>('[data-stufe]')) {
            el.classList.toggle('ist-gewaehlt', Number(el.dataset.stufe) === stufe[modus]);
        }
    };
    const waehleModus = async (neu: Fahrmodus) => {
        if (neu === modus) return;
        hebelLos();
        lenkLos();
        steuerung.allesLos();
        // Fährt der Roboter gerade selbst, hält er beim Wechsel an.
        if (faehrtSelbst()) await steuerung.automatik(MODUS.STOPP);
        modus = neu;
        steuerung.tempoAuto = modus === 'selbst' ? 0 : stufe[modus];
        cockpit.dataset.modus = modus;
        finde('[data-titel]').textContent = TITEL[modus];
        for (const tab of app.querySelectorAll<HTMLElement>('[data-tab]')) {
            tab.classList.toggle('ist-aktiv', tab.dataset.tab === modus);
        }
        zeigeStufe();
        zeichne();
        steuerung.anstoss();
    };
    for (const tab of app.querySelectorAll<HTMLElement>('[data-tab]')) {
        tab.classList.toggle('ist-aktiv', tab.dataset.tab === modus);
        tab.addEventListener('click', () => void waehleModus(tab.dataset.tab as Fahrmodus));
    }

    // --- Automatik: Start/Stopp und Fahrstufe ---
    startTaste.addEventListener('click', async () => {
        if (modus === 'selbst') return;
        if (faehrtSelbst()) {
            await steuerung.automatik(MODUS.STOPP);
            // Im Stand zeigt der Roboter sein eigenes Licht. Danach wieder die gewählte Farbe.
            setTimeout(sendeLicht, 1200);
        } else {
            await steuerung.automatik(MODUS.ERKUNDEN);
        }
    });
    for (const el of app.querySelectorAll<HTMLElement>('[data-stufe]')) {
        el.addEventListener('click', () => {
            if (modus === 'selbst') return;
            stufe[modus] = Number(el.dataset.stufe);
            steuerung.tempoAuto = stufe[modus];
            zeigeStufe();
            steuerung.anstoss();
        });
    }

    // --- Antworten des Roboters ---
    steuerung.beiWerten = (neu) => {
        werte = neu;
        // Balken: voll = viel Platz, läuft leer und wird rot, je näher ein Hindernis kommt.
        const anteil = Math.min(1, neu.abstand / EINSTELLUNG.ABSTAND_VOLL_CM);
        fuellung.style.height = `${anteil * 100}%`;
        balken.classList.toggle('ist-eng', neu.abstand < EINSTELLUNG.ABSTAND_ROT_CM);
        finde('[data-abstand]').textContent = neu.abstand >= 300 ? '300+' : String(neu.abstand);
        finde('[data-akku]').textContent = `Akku ${neu.akku} %`;
        zeichne();
    };
    steuerung.beiAussetzer = (stoerung) => {
        gestoert = stoerung;
        zeichne();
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
