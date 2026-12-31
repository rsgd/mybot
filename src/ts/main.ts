import '@styles/main.scss';
import { zeigeCockpit } from '@ts/cockpit';
import { PROGRAMM_VERSION, aufspielen, programmStand } from '@ts/robot/aufspielen';
import { Roboter } from '@ts/robot/ble';
import type { Steuerung } from '@ts/robot/steuerung';
import iconBluetooth from '../icons/bluetooth.svg?raw';
import iconRoboter from '../icons/robot.svg?raw';

const app = document.querySelector<HTMLElement>('#app')!;
const roboter = new Roboter();
let steuerung: Steuerung | null = null;

let beimAufspielen = false;
// Mit ?aufspielen in der Adresse bietet die App das Aufspielen auch an, wenn das Programm schon läuft.
let erzwingen = new URLSearchParams(location.search).has('aufspielen');

function zeigeVerbinden(
    titel: string,
    text: string,
    knopf: string | null,
    aktion: () => void = verbinde,
): void {
    steuerung?.stopp();
    steuerung = null;
    app.innerHTML = `
        <section class="verbinden">
            <div class="verbinden__bild">${iconRoboter}</div>
            <h1 class="verbinden__titel"></h1>
            <p class="verbinden__text"></p>
            ${knopf ? `<button class="button button--stark" type="button">${iconBluetooth}<span></span></button>` : ''}
        </section>`;
    app.querySelector('.verbinden__titel')!.textContent = titel;
    app.querySelector('.verbinden__text')!.textContent = text;
    const button = app.querySelector('button');
    if (button && knopf) {
        button.querySelector('span')!.textContent = knopf;
        button.addEventListener('click', aktion);
    }
}

const warte = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

async function verbinde(): Promise<void> {
    try {
        await roboter.verbinden();
    } catch (fehler) {
        zeigeVerbinden('Das hat nicht geklappt', (fehler as Error).message, 'Nochmal verbinden');
        return;
    }
    await pruefeUndStarte();
}

/** Läuft auf dem Roboter das passende Programm? Sonst das Aufspielen anbieten. */
async function pruefeUndStarte(): Promise<void> {
    let stand: number;
    try {
        stand = await programmStand(roboter);
    } catch {
        zeigeVerbinden(
            'Der mBot antwortet nicht',
            'Ist der Akkuschalter am mBot an? Sind andere mBot-Apps geschlossen?',
            'Nochmal verbinden',
        );
        return;
    }
    if (stand === PROGRAMM_VERSION && !erzwingen) {
        steuerung = zeigeCockpit(app, roboter, roboter.name);
        return;
    }
    zeigeVerbinden(
        stand === PROGRAMM_VERSION
            ? 'Programm neu aufspielen?'
            : stand
              ? 'Der mBot braucht ein neueres Programm'
              : 'Auf dem mBot fehlt das MyBot-Programm',
        'Das Aufspielen dauert etwa zwei bis drei Minuten. Der mBot bleibt dabei stehen.',
        'Programm aufspielen',
        spieleAuf,
    );
}

async function spieleAuf(): Promise<void> {
    beimAufspielen = true;
    erzwingen = false;
    zeigeVerbinden('Programm wird aufgespielt', 'Einen Moment …', null);
    const text = app.querySelector('.verbinden__text')!;
    try {
        const { default: quelle } = await import('../../robot/linie.py?raw');
        await aufspielen(roboter, quelle, (anteil) => {
            text.textContent = `${Math.round(anteil * 100)} % · Bitte das Gerät anlassen und in der Nähe bleiben.`;
        });
        text.textContent = 'Der mBot startet neu …';
        if (await warteAufProgramm()) {
            beimAufspielen = false;
            steuerung = zeigeCockpit(app, roboter, roboter.name);
            return;
        }
        beimAufspielen = false;
        roboter.trennen();
        zeigeVerbinden(
            'Programm aufgespielt',
            'Schalte den mBot einmal aus und wieder ein. Dann neu verbinden.',
            'Verbinden',
        );
    } catch {
        beimAufspielen = false;
        roboter.trennen();
        zeigeVerbinden(
            'Das Aufspielen hat nicht geklappt',
            'Bleib mit dem Gerät nah am mBot und versuche es noch einmal.',
            'Nochmal verbinden',
        );
    }
}

/** Wartet nach dem Aufspielen, bis das neue Programm läuft. Verbindet dabei neu, falls nötig. */
async function warteAufProgramm(): Promise<boolean> {
    let neustartGeschickt = false;
    for (let sekunde = 0; sekunde < 45; sekunde += 3) {
        await warte(3000);
        try {
            if (!roboter.verbunden) await roboter.wiederVerbinden();
            if ((await programmStand(roboter)) === PROGRAMM_VERSION) return true;
            if (sekunde >= 9 && !neustartGeschickt) {
                // Der Roboter hat nicht von selbst neu gestartet: Neustart auslösen.
                neustartGeschickt = true;
                roboter.senden('import machine\nmachine.reset()').catch(() => {});
            }
        } catch {
            // Roboter startet gerade neu, gleich noch einmal versuchen
        }
    }
    return false;
}

roboter.getrennt = () => {
    if (beimAufspielen) return;
    zeigeVerbinden('Verbindung getrennt', 'Der mBot ist nicht mehr erreichbar.', 'Verbinden');
};

if (new URLSearchParams(location.search).has('demo')) {
    // Vorschau ohne Roboter, nur zum Ansehen des Layouts am Rechner.
    steuerung = zeigeCockpit(
        app,
        { senden: async () => '{"ret":[84, 62, 0, 30, 0, 0]}' },
        'Vorschau',
    );
    const tab = new URLSearchParams(location.search).get('demo');
    app.querySelector<HTMLElement>(`[data-tab="${tab}"]`)?.click();
} else if (!Roboter.moeglich()) {
    zeigeVerbinden(
        'Dieser Browser kann kein Bluetooth',
        'Nimm Chrome oder Edge, auf iPad und iPhone die App „Bluefy“.',
        null,
    );
} else {
    zeigeVerbinden('Wo ist dein mBot?', 'Schalte ihn ein und bleib in seiner Nähe.', 'Verbinden');
}
