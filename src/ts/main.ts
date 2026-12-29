import '@styles/main.scss';
import { EVAL, Roboter } from '@ts/robot/ble';

// Erster Stand: nur der Verbinden-Screen. Das Cockpit folgt, sobald das Layout in Figma steht.
const app = document.querySelector<HTMLElement>('#app')!;
const roboter = new Roboter();

function zeige(titel: string, text: string, knopf: string | null): void {
    app.innerHTML = `
        <section class="verbinden">
            <h1 class="verbinden__titel"></h1>
            <p class="verbinden__text"></p>
            ${knopf ? '<button class="button button--stark" type="button"></button>' : ''}
        </section>`;
    app.querySelector('.verbinden__titel')!.textContent = titel;
    app.querySelector('.verbinden__text')!.textContent = text;
    const button = app.querySelector('button');
    if (button && knopf) {
        button.textContent = knopf;
        button.addEventListener('click', verbinde);
    }
}

function start(): void {
    if (!Roboter.moeglich()) {
        zeige(
            'Dieser Browser kann kein Bluetooth',
            'Öffne MyBot auf dem iPad bitte in der App „Bluefy“.',
            null,
        );
        return;
    }
    zeige('Wo ist dein mBot?', 'Schalte ihn ein und halte das iPad in seine Nähe.', 'Verbinden');
}

async function verbinde(): Promise<void> {
    try {
        await roboter.verbinden();
        const akku = await roboter.senden('cyberpi.get_battery()', EVAL);
        zeige('Verbunden', `${roboter.name} · Akku ${akku}`, null);
    } catch (fehler) {
        zeige('Das hat nicht geklappt', (fehler as Error).message, 'Nochmal verbinden');
    }
}

roboter.getrennt = () =>
    zeige('Verbindung getrennt', 'Der mBot ist nicht mehr erreichbar.', 'Verbinden');
start();
