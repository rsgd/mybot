// Spielt das Roboterprogramm (robot/linie.py) über Bluetooth auf den CyberPi.
// Ablauf und Paketformat stammen aus dem Werkzeug mbot2-ble und entsprechen dem, was mBlock sendet:
// Datei in 80-Byte-Blöcken nach /flash/_xx_main.py schreiben, beim Neustart übernimmt der Roboter sie.

import { EVAL, rahmen, type Roboter } from './ble';

/** Stand des Roboterprogramms, den diese App braucht (steht in linie.py als cyberpi.mybot). */
export const PROGRAMM_VERSION = 1;

const BLOCK = 80;
const ZIEL = '/flash/_xx_main.py';

/** Prüfsumme der Datei: alle 4-Byte-Wörter miteinander verknüpft (XOR). */
export function xor32(daten: Uint8Array): number {
    let x = 0;
    for (let o = 0; o < daten.length; o += 4) {
        const wort =
            daten[o] |
            ((daten[o + 1] ?? 0) << 8) |
            ((daten[o + 2] ?? 0) << 16) |
            ((daten[o + 3] ?? 0) << 24);
        x ^= wort;
    }
    return x >>> 0;
}

/** Füllt mit Leerzeilen auf, bis die Länge geteilt durch 80 den Rest 4 lässt (so sendet es mBlock). */
export function fuelle(daten: Uint8Array): Uint8Array {
    const mehr = (((4 - daten.length) % BLOCK) + BLOCK) % BLOCK;
    const aus = new Uint8Array(daten.length + mehr).fill(10);
    aus.set(daten);
    return aus;
}

/** Alles bis auf die letzten 4 Bytes in 80er-Blöcken, dann die letzten 4 Bytes als eigener Block. */
export function bloecke(daten: Uint8Array): [number, Uint8Array][] {
    if (daten.length <= 4) return [[0, daten]];
    const ende = daten.length - 4;
    const aus: [number, Uint8Array][] = [];
    for (let o = 0; o < ende; o += BLOCK) aus.push([o, daten.slice(o, Math.min(o + BLOCK, ende))]);
    aus.push([ende, daten.slice(ende)]);
    return aus;
}

const zahl32 = (n: number): number[] => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, n >>> 24];

function datei(befehl: number, inhalt: number[]): Uint8Array<ArrayBuffer> {
    return rahmen([0x01, 0x00, 0x5e, befehl, inhalt.length & 255, inhalt.length >> 8, ...inhalt]);
}

export function dateiKopf(daten: Uint8Array, pfad = ZIEL): Uint8Array<ArrayBuffer> {
    return datei(0x01, [
        0,
        ...zahl32(daten.length),
        ...zahl32(xor32(daten)),
        ...new TextEncoder().encode(pfad),
    ]);
}

export function dateiBlock(offset: number, stueck: Uint8Array): Uint8Array<ArrayBuffer> {
    return datei(0x02, [...zahl32(offset), ...stueck]);
}

const istQuittung = (b: number[]) => b[0] === 0x01 && b[1] === 0x00 && b[2] === 0x5e;
const istModus = (b: number[]) => b.length === 3 && b[0] === 0x0d;

async function mehrmals<T>(tu: () => Promise<T>, versuche = 3): Promise<T> {
    for (let i = 1; ; i++) {
        try {
            return await tu();
        } catch (fehler) {
            if (i >= versuche) throw fehler;
        }
    }
}

async function vorbereiten(roboter: Roboter): Promise<void> {
    await roboter.tausche(rahmen([0x0d, 0x00, 0x00]), istModus);
    await mehrmals(() => roboter.senden('try:\n    import config\nexcept:\n    pass'));
    await mehrmals(() =>
        roboter.senden('try:\n    config.write_config("repl_enable", False)\nexcept:\n    pass'),
    );
}

/** Welcher Programmstand läuft auf dem Roboter? 0 = unser Programm läuft nicht. */
export async function programmStand(roboter: Roboter): Promise<number> {
    const antwort = await roboter.senden(
        "getattr(cyberpi,'mybot',1) if hasattr(cyberpi,'f') else 0",
        EVAL,
    );
    const stand = Number(JSON.parse(antwort).ret);
    return Number.isFinite(stand) ? stand : 0;
}

/** Schreibt das Programm auf den Roboter. `fortschritt` bekommt Werte von 0 bis 1. */
export async function aufspielen(
    roboter: Roboter,
    quelle: string,
    fortschritt: (anteil: number) => void,
): Promise<void> {
    const daten = fuelle(new TextEncoder().encode(quelle));
    const teile = bloecke(daten);
    fortschritt(0);
    await vorbereiten(roboter); // mBlock schickt die Vorbereitung zweimal
    await vorbereiten(roboter);
    await roboter.tausche(dateiKopf(daten), istQuittung);
    for (let i = 0; i < teile.length; i++) {
        await roboter.tausche(dateiBlock(teile[i][0], teile[i][1]), istQuittung);
        fortschritt((i + 1) / teile.length);
    }
    await vorbereiten(roboter);
}
