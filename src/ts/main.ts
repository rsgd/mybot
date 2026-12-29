import '@styles/main.scss';
import { zeigeCockpit } from '@ts/cockpit';
import { Roboter } from '@ts/robot/ble';
import type { Steuerung } from '@ts/robot/steuerung';
import iconBluetooth from '../icons/bluetooth.svg?raw';
import iconRoboter from '../icons/robot.svg?raw';

const app = document.querySelector<HTMLElement>('#app')!;
const roboter = new Roboter();
let steuerung: Steuerung | null = null;

function zeigeVerbinden(titel: string, text: string, knopf: string | null): void {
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
        button.addEventListener('click', verbinde);
    }
}

async function verbinde(): Promise<void> {
    try {
        await roboter.verbinden();
        steuerung = zeigeCockpit(app, roboter, roboter.name);
    } catch (fehler) {
        zeigeVerbinden('Das hat nicht geklappt', (fehler as Error).message, 'Nochmal verbinden');
    }
}

roboter.getrennt = () =>
    zeigeVerbinden('Verbindung getrennt', 'Der mBot ist nicht mehr erreichbar.', 'Verbinden');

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
        'Öffne MyBot auf dem iPad bitte in der App „Bluefy“.',
        null,
    );
} else {
    zeigeVerbinden(
        'Wo ist dein mBot?',
        'Schalte ihn ein und halte das iPad in seine Nähe.',
        'Verbinden',
    );
}
