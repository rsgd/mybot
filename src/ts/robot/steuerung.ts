// Fahrbefehle an den Roboter: etwa zehnmal pro Sekunde schickt die App, was die Räder tun sollen.
// Der Roboter antwortet mit Abstand und Akku. Bleiben die Befehle aus, hält er von selbst an
// (FERN_PAUSE_MS im Roboterprogramm), zum Beispiel wenn die Verbindung abreißt.

import { EVAL } from '@ts/robot/ble';

// ===================== ZUM AUSPROBIEREN =====================
export const EINSTELLUNG = {
    TEMPO_VOR: 200, // Tempo bei ganz hochgeschobenem Hebel (Rad-Umdrehungen pro Minute). 200 ist das Höchste, was die Motoren können
    TEMPO_ANTIPPEN: 15, // Tempo, sobald der Finger auf dem Hebel liegt, noch ohne Schieben
    TEMPO_ZURUECK: 60, // Tempo bei ganz heruntergezogenem Hebel
    DREH_TEMPO: 25, // Drehen auf der Stelle bei vollem Lenkausschlag ohne Fahrhebel
    KURVE_INNEN: 0.35, // bei vollem Lenkausschlag dreht das innere Rad nur so viel vom Tempo (0 = steht, 1 = keine Kurve)
    TAKT_MS: 100, // Abstand zwischen zwei Befehlen beim Fahren
    RUHE_TAKT_MS: 300, // Abstand im Stand (nur Abstand und Akku abfragen)
    AUTO_TAKT_MS: 250, // Abstand bei Linie folgen und Erkunden (der Roboter fährt dann selbst)
    FAHRSTUFEN: [15, 30, 50, 70], // Tempo der Fahrstufen 1 bis 4
    TURBO_FAKTOR: 3, // muss zu TURBO_FAKTOR im Roboterprogramm passen
    HOECHSTDREHZAHL: 120, // muss zu HOECHSTDREHZAHL im Roboterprogramm passen
    ABSTAND_VOLL_CM: 100, // ab so viel Platz vorne ist der Abstandsbalken ganz gefüllt
    ABSTAND_ROT_CM: 25, // darunter wird der Balken rot
    TEMPO_ROT: 130, // ab diesem Tempo färben sich Anzeige und Fahrhebel rot
};

export interface Verbindung {
    senden(code: string, mode?: number, warteMs?: number): Promise<string>;
}

export interface Messwerte {
    abstand: number; // cm bis zum nächsten Hindernis vorne
    akku: number; // Prozent
    zustand: number; // 0 = wartet, 1 = folgt der Linie, 2 = sucht die Linie, 3 = erkundet
    tempo: number; // Tempo, das der Roboter gerade fährt (ohne Turbo)
    turbo: boolean;
    linieWeg: boolean; // die letzte Linienfahrt endete, weil die Linie weg war
}

/** Was die App beim Roboter starten kann. */
export const MODUS = { STOPP: 0, LINIE: 1, ERKUNDEN: 2 } as const;

export class Steuerung {
    /** Fahrhebel: -1 = voll rückwärts, 0 = steht, 1 = voll vorwärts. */
    hebel = 0;
    /** Lenkhebel: -1 = voll links, 0 = geradeaus, 1 = voll rechts. */
    lenken = 0;
    sirene = false;
    hupe = false;
    /** Fahrstufe für Linie folgen und Erkunden. 0 = die App ist im Modus „Selbst fahren“. */
    tempoAuto = 0;

    /** Wird nach jeder Antwort des Roboters aufgerufen. */
    beiWerten: (werte: Messwerte) => void = () => {};
    /** Wird aufgerufen, wenn Antworten ausbleiben (true) oder wieder kommen (false). */
    beiAussetzer: (gestoert: boolean) => void = () => {};

    private laeuft = false;
    private wartet: ReturnType<typeof setTimeout> | null = null;
    private aussetzer = 0;

    constructor(private roboter: Verbindung) {}

    /** Tempo, das der Hebel gerade verlangt (mit Vorzeichen). */
    get tempo(): number {
        const hoechst = this.hebel >= 0 ? EINSTELLUNG.TEMPO_VOR : EINSTELLUNG.TEMPO_ZURUECK;
        return Math.round(this.hebel * hoechst);
    }

    /** Was das linke und das rechte Rad tun sollen. */
    raeder(): [number, number] {
        const tempo = this.tempo;
        if (tempo === 0) {
            const dreh = Math.round(this.lenken * EINSTELLUNG.DREH_TEMPO);
            return [dreh, -dreh];
        }
        // Je weiter der Lenkhebel ausschlägt, desto langsamer dreht das innere Rad.
        const bremse = 1 - Math.abs(this.lenken) * (1 - EINSTELLUNG.KURVE_INNEN);
        const innen = Math.round(tempo * bremse);
        if (this.lenken > 0) return [tempo, innen];
        if (this.lenken < 0) return [innen, tempo];
        return [tempo, tempo];
    }

    start(): void {
        if (this.laeuft) return;
        this.laeuft = true;
        void this.runde();
    }

    stopp(): void {
        this.laeuft = false;
        this.allesLos();
        if (this.wartet) clearTimeout(this.wartet);
        this.wartet = null;
    }

    /** Alle Eingaben auf Null, zum Beispiel wenn die App in den Hintergrund geht. */
    allesLos(): void {
        this.hebel = 0;
        this.lenken = 0;
        this.hupe = false;
    }

    /** Nach einer Eingabe sofort senden, statt auf den nächsten Takt zu warten. */
    anstoss(): void {
        if (!this.laeuft || !this.wartet) return;
        clearTimeout(this.wartet);
        this.wartet = null;
        void this.runde();
    }

    /** Startet oder stoppt Linie folgen bzw. Erkunden auf dem Roboter. */
    async automatik(modus: number): Promise<void> {
        try {
            this.melde(
                await this.roboter.senden(`cyberpi.m(${modus},${this.tempoAuto})`, EVAL, 1500),
            );
        } catch {
            // Die nächste Runde zeigt, ob es angekommen ist.
        }
    }

    private melde(antwort: string): void {
        const z = antwort.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
        if (z.length < 6) return;
        this.beiWerten({
            abstand: z[0],
            akku: z[1],
            zustand: z[2],
            tempo: z[3],
            turbo: z[4] === 1,
            linieWeg: z[5] === 1,
        });
    }

    private async runde(): Promise<void> {
        if (!this.laeuft) return;
        const beginn = performance.now();
        const [links, rechts] = this.raeder();
        const schalter = (this.sirene ? 1 : 0) + (this.hupe ? 2 : 0);
        const ruhig = !links && !rechts && !schalter;
        try {
            const antwort = await this.roboter.senden(
                `cyberpi.f(${links},${rechts},${schalter},${this.tempoAuto})`,
                EVAL,
                1000,
            );
            this.melde(antwort);
            if (this.aussetzer >= 3) this.beiAussetzer(false);
            this.aussetzer = 0;
        } catch {
            this.aussetzer += 1;
            if (this.aussetzer === 3) this.beiAussetzer(true);
        }
        if (!this.laeuft) return;
        let takt = ruhig ? EINSTELLUNG.RUHE_TAKT_MS : EINSTELLUNG.TAKT_MS;
        if (this.tempoAuto) takt = EINSTELLUNG.AUTO_TAKT_MS;
        const pause = Math.max(10, takt - (performance.now() - beginn));
        this.wartet = setTimeout(() => {
            this.wartet = null;
            void this.runde();
        }, pause);
    }
}
