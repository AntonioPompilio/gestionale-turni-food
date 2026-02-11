import prisma from './prisma';

/**
 * Verifica vincoli sui turni dei dipendenti per una settimana.
 * Vincoli controllati:
 * 1) Max 40 ore settimanali per dipendente
 * 2) Min 11 ore di riposo tra turni consecutivi
 * 3) Almeno 1 giorno libero (un giorno senza alcun turno nella settimana lun–dom)
 * ISO STRING = formato standard per le date es : 2026-02-02T14:30:00.000Z
 * @param {string} weekStartStr - ISO string della data di inizio settimana (Lunedì).
 * @returns {Promise<Array>} - Lista di violazioni dei vincoli, viene returnato un array di oggetti , 
 * con promise perche' l'azione di verifica dei constraint sarà asincrona.
 * 
 */
export async function verifyConstraints(weekStartStr) {
    // Converte la stringa in Date
    const weekStart = new Date(weekStartStr);

    // Definisce il range della settimana, con buffer -6 ore (come coverage.js), per evitare problemi dovuti al fuso orario
    // Range: [startRange, endRange)
    const startRange = new Date(weekStart);
    startRange.setHours(startRange.getHours() - 6);

    const endRange = new Date(weekStart);
    endRange.setDate(endRange.getDate() + 7);     // +7 giorni (esclusivo)
    endRange.setHours(endRange.getHours() - 6);   // stesso buffer

    // Query: prende tutte le schedule giornaliere nel range,
    // includendo i turni e i dettagli utente del turno.
    // Ordina per data crescente.
    const schedules = await prisma.scheduleGiornaliera.findMany({
        where: {
            data: {
                gte: startRange,
                lt: endRange
            }
        },
        include: {
            turni: {
                include: {
                    utente: true,
                    sottoturni: true // includo i sottoturni per calcolare ore effettive e pause
                }
            }
        },
        orderBy: {
            data: 'asc'
        }
    });

    const issues = [];//un array di oggetti che conterranno le violazioni dei vincoli
    //è formato da oggetti con le seguenti proprietà: type, employeeName, message, value

    // Mappa: userId -> { user: Obj, shifts: [], workedDays: Set }
    // shifts contiene oggetti { start, end, dayTime, subshifts }
    // workedDays tiene traccia dei giorni (YYYY-MM-DD) in cui il dipendente ha lavorato
    const employeeShifts = {};//un oggetto che conterrà i turni di ogni dipendente, in base all'id di ogni dipendente ne trova i turni per la settimana

    // 1) Raggruppa i turni per dipendente
    schedules.forEach(schedule => {
        // schedule.data è la data del "giorno" (Date)
        if (schedule.turni) {
            schedule.turni.forEach(turno => {
                // Se non esiste ancora la chiave per questo utente, inizializza
                if (!employeeShifts[turno.idUtente]) {//quindi dentro employeeShifts ci sono tutti i turni (oggetti formati da id dello user, i suoi turni e i suoi giorni lavorati)
                    employeeShifts[turno.idUtente] = {
                        user: turno.utente,     // dati anagrafici
                        shifts: [],             // lista turni
                        workedDays: new Set()   // set dei giorni lavorati (set = COLLEZIONE DI VALORI UNICI = NO DUPLICATI)
                    };
                }

                // Aggiunge il turno alla lista dell'utente
                employeeShifts[turno.idUtente].shifts.push({
                    start: new Date(turno.oraInizio),
                    end: new Date(turno.oraFine),
                    dayTime: schedule.data.getTime(),//per salvare i turni in millisecondi dell'orario, utile per ordinare i turni in base alla data
                    subshifts: turno.sottoturni || [] // salvo anche i sottoturni (se presenti)
                });

                // Aggiunge il giorno lavorato in formato YYYY-MM-DD
                // (usando la data dello schedule come identificatore di giorno)
                // Conta come giorno lavorato solo se esiste almeno un sottoturno 'LAVORO'.
                // Fallback: se non ci sono sottoturni (es. turno manuale), conta comunque il giorno.
                const hasWorkSubshift = turno.sottoturni && turno.sottoturni.some(s => s.tipo === 'LAVORO');
                const noSubshifts = !turno.sottoturni || turno.sottoturni.length === 0;

                if (hasWorkSubshift || noSubshifts) {
                    employeeShifts[turno.idUtente].workedDays.add(
                        schedule.data.toISOString().split('T')[0]//split('T')[0] serve per escludere l'ora
                    );
                }
            });
        }
    });

    // 2) Controlla vincoli per ogni dipendente
    for (const userId in employeeShifts) {
        const { user, shifts, workedDays } = employeeShifts[userId];//prendo i turni di ogni dipendente
        const fullName = `${user.nome} ${user.cognome}`;//prendo il nome e cognome del dipendente

        // --- Vincolo 1: Max 40 ore settimanali ---
        // Somma la durata di tutti i turni in millisecondi
        const MAX_WEEKLY_HOURS = 40;//massimo di ore settimanali consentite
        let totalMs = 0;

        shifts.forEach(s => {
            // ------------------------------------------------------------
            // LOGICA AGGIORNATA: Ore lavorate = Durata Totale - Durata Pause
            // Questo include sia i sottoturni LAVORO sia i "buchi" non assegnati come lavoro.
            // ------------------------------------------------------------

            // 1. Calcolo durata totale del turno (start -> end)
            const shiftDuration = s.end - s.start;

            // 2. Calcolo durata delle pause (se presenti)
            let pauseDuration = 0;
            if (s.subshifts && s.subshifts.length > 0) {
                s.subshifts.forEach(sub => {
                    if (sub.tipo === 'PAUSA') {
                        const pStart = new Date(sub.oraInizio).getTime();
                        const pEnd = new Date(sub.oraFine).getTime();
                        pauseDuration += (pEnd - pStart);
                    }
                });
            }

            // 3. Totale ore lavorate
            totalMs += (shiftDuration - pauseDuration);
        });

        // Converte in ore
        const totalHours = totalMs / (1000 * 60 * 60);//converte i millisecondi in ore

        // Se supera 40 ore, segnala violazione
        if (totalHours > MAX_WEEKLY_HOURS) {
            issues.push({//aggiungo un elemento all'array di issues in cui mi dice che il dipendente ha superato le ore settimanali
                type: 'max_hours',
                employeeName: fullName,
                message: `Supera le ${MAX_WEEKLY_HOURS} ore settimanali`,
                value: `${totalHours.toFixed(1)} ore`
            });
        }

        // --- Vincolo 2: Min 11 ore di riposo ---
        // Ordina i turni cronologicamente per calcolare gli intervalli di riposo
        shifts.sort((a, b) => a.start - b.start);//ordino i turni in base alla data

        // Confronta ogni turno con il successivo
        for (let i = 0; i < shifts.length - 1; i++) {
            const currentEnd = shifts[i].end;//prendo la fine del turno corrente
            const nextStart = shifts[i + 1].start;//prendo l'inizio del turno successivo

            // Tempo di riposo = nextStart - currentEnd
            const diffMs = nextStart - currentEnd;//calcolo la differenza tra la fine del turno corrente e l'inizio del turno successivo
            const diffHours = diffMs / (1000 * 60 * 60);//converte i millisecondi in ore
            const MIN_REST_HOURS = 11;//minimo di ore di riposo consentite

            // Se riposo < 11 ore, segnala violazione
            if (diffHours < MIN_REST_HOURS) {//se il riposo è inferiore a 11 ore, segnala violazione
                issues.push({
                    type: 'rest_time',
                    employeeName: fullName,
                    message: `Riposo inferiore a ${MIN_REST_HOURS} ore tra due turni`,
                    value: `${diffHours.toFixed(1)} ore`
                });
            }
        }

        // --- Vincolo 3: Almeno 1 giorno di riposo ---
        // Se un dipendente lavora in 7 giorni distinti su 7, allora non ha giorno libero.
        // (workedDays.size >= 7 => violazione)
        if (workedDays.size >= 7) {//se il dipendente ha lavorato in 7 giorni distinti su 7, allora non ha giorno libero
            issues.push({//aggiungo un elemento all'array di issues
                type: 'day_off',
                employeeName: fullName,
                message: `Nessun giorno di riposo nella settimana`,
                value: `7 giorni su 7`
            });
        }
    }

    // Ritorna tutte le violazioni trovate
    return issues;
}