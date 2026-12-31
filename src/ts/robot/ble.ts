// Bluetooth-Verbindung zum mBot2 (CyberPi) über Web Bluetooth.
// Läuft in Chrome und Edge. Auf iPad und iPhone nur im Browser „Bluefy“, Safari kann kein Web Bluetooth.
// Kennungen und Rahmenformat stammen aus dem Werkzeug mbot2-ble (Projekt my-mbot2).

const SERVICE = '0000ffe1-0000-1000-8000-00805f9b34fb';
const WRITE = '0000ffe3-0000-1000-8000-00805f9b34fb';
const NOTIFY = '0000ffe2-0000-1000-8000-00805f9b34fb';
const STUECK = 20; // Bytes pro Bluetooth-Paket

export const EVAL = 0x01; // Ausdruck auswerten, Ergebnis kommt zurück
export const EXEC = 0x04; // Anweisungen ausführen

/** Rahmen: F3, Kopfprüfsumme, Länge (2 Bytes), Inhalt, Prüfsumme, F4. */
export function rahmen(body: number[]): Uint8Array<ArrayBuffer> {
    const lo = body.length & 255;
    const hi = body.length >> 8;
    let summe = 0;
    for (const b of body) summe = (summe + b) & 255;
    return Uint8Array.from([0xf3, (0xf3 + lo + hi) & 255, lo, hi, ...body, summe, 0xf4]);
}

export class Roboter {
    private schreiben: BluetoothRemoteGATTCharacteristic | null = null;
    private geraet: BluetoothDevice | null = null;
    private idx = 0;
    private puffer: number[] = [];
    private wartend = new Map<number, (text: string) => void>();
    private schlange: Promise<unknown> = Promise.resolve();
    private erwartet: { passt: (body: number[]) => boolean; ok: () => void } | null = null;

    /** Wird aufgerufen, wenn die Verbindung abreißt. */
    getrennt: () => void = () => {};

    static moeglich(): boolean {
        return 'bluetooth' in navigator;
    }

    get name(): string {
        return this.geraet?.name ?? '';
    }

    get verbunden(): boolean {
        return !!this.geraet?.gatt?.connected && !!this.schreiben;
    }

    /** Muss aus einem Tipp heraus aufgerufen werden (Browser-Vorgabe). */
    async verbinden(): Promise<void> {
        const geraet = await navigator.bluetooth.requestDevice({
            filters: [{ namePrefix: 'Makeblock' }],
            optionalServices: [SERVICE],
        });
        geraet.addEventListener('gattserverdisconnected', () => {
            this.schreiben = null;
            this.wartend.clear();
            this.erwartet = null;
            this.getrennt();
        });
        this.geraet = geraet;
        await this.oeffnen();
    }

    /** Verbindet nach einem Neustart des Roboters wieder mit demselben Gerät. */
    async wiederVerbinden(): Promise<void> {
        if (!this.geraet) throw new Error('kein Gerät gewählt');
        await this.oeffnen();
    }

    private async oeffnen(): Promise<void> {
        const server = await this.geraet!.gatt!.connect();
        const dienst = await server.getPrimaryService(SERVICE);
        const melden = await dienst.getCharacteristic(NOTIFY);
        await melden.startNotifications();
        melden.addEventListener('characteristicvaluechanged', (ev) => {
            const wert = (ev.target as BluetoothRemoteGATTCharacteristic).value!;
            this.empfangen(new Uint8Array(wert.buffer));
        });
        this.puffer = [];
        this.schreiben = await dienst.getCharacteristic(WRITE);
    }

    trennen(): void {
        this.geraet?.gatt?.disconnect();
    }

    /** Schickt MicroPython-Code und wartet auf die Antwort des Roboters. */
    senden(code: string, mode = EXEC, warteMs = 3000): Promise<string> {
        const lauf = this.schlange.then(() => this.sendeJetzt(code, mode, warteMs));
        this.schlange = lauf.catch(() => {});
        return lauf;
    }

    private async sendeJetzt(code: string, mode: number, warteMs: number): Promise<string> {
        if (!this.schreiben) throw new Error('nicht verbunden');
        const src = new TextEncoder().encode(code);
        this.idx = (this.idx + 1) & 0xffff;
        const i = this.idx;
        const daten = rahmen([
            0x28,
            mode,
            i & 255,
            i >> 8,
            src.length & 255,
            src.length >> 8,
            ...src,
        ]);
        const antwort = new Promise<string>((ok, fehler) => {
            this.wartend.set(i, ok);
            setTimeout(() => {
                if (this.wartend.delete(i)) fehler(new Error('keine Antwort'));
            }, warteMs);
        });
        await this.schreibe(daten);
        return antwort;
    }

    /** Schickt ein fertiges Paket und wartet auf einen Rahmen, zu dem `passt` Ja sagt (Datei-Übertragung). */
    tausche(
        daten: Uint8Array<ArrayBuffer>,
        passt: (body: number[]) => boolean,
        warteMs = 3000,
        versuche = 3,
    ): Promise<void> {
        const lauf = this.schlange.then(async () => {
            for (let i = 1; ; i++) {
                const antwort = new Promise<boolean>((fertig) => {
                    this.erwartet = { passt, ok: () => fertig(true) };
                    setTimeout(() => fertig(false), warteMs);
                });
                await this.schreibe(daten);
                const ok = await antwort;
                this.erwartet = null;
                if (ok) return;
                if (i >= versuche) throw new Error('keine Antwort');
            }
        });
        this.schlange = lauf.catch(() => {});
        return lauf;
    }

    private async schreibe(daten: Uint8Array<ArrayBuffer>): Promise<void> {
        if (!this.schreiben) throw new Error('nicht verbunden');
        for (let o = 0; o < daten.length; o += STUECK) {
            await this.schreiben.writeValue(daten.slice(o, o + STUECK));
        }
    }

    private empfangen(bytes: Uint8Array): void {
        this.puffer.push(...bytes);
        while (this.puffer.length) {
            const start = this.puffer.indexOf(0xf3);
            if (start < 0) {
                this.puffer = [];
                return;
            }
            if (start) this.puffer.splice(0, start);
            if (this.puffer.length < 4) return;
            const n = this.puffer[2] | (this.puffer[3] << 8);
            if (((0xf3 + this.puffer[2] + this.puffer[3]) & 255) !== this.puffer[1] || n > 4096) {
                this.puffer.shift();
                continue;
            }
            if (this.puffer.length < n + 6) return;
            const body = this.puffer.slice(4, 4 + n);
            this.puffer.splice(0, n + 6);
            if (this.erwartet?.passt(body)) {
                this.erwartet.ok();
                continue;
            }
            if (body[0] !== 0x28 || body.length < 6) continue;
            const i = body[2] | (body[3] << 8);
            const len = body[4] | (body[5] << 8);
            const text = new TextDecoder().decode(Uint8Array.from(body.slice(6, 6 + len)));
            const fertig = this.wartend.get(i);
            if (fertig) {
                this.wartend.delete(i);
                fertig(text);
            }
        }
    }
}
