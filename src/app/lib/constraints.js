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
                    utente: true
                }
            }
        },
        orderBy: {
            data: 'asc'
        }
    });

    const issues = [];

    // Mappa: userId -> { user: Obj, shifts: [], workedDays: Set }
    // shifts contiene oggetti { start, end, dayTime }
    // workedDays tiene traccia dei giorni (YYYY-MM-DD) in cui il dipendente ha lavorato
    const employeeShifts = {};

    // 1) Raggruppa i turni per dipendente
    schedules.forEach(schedule => {
        // schedule.data è la data del "giorno" (Date)
        if (schedule.turni) {
            schedule.turni.forEach(turno => {
                // Se non esiste ancora la chiave per questo utente, inizializza
                if (!employeeShifts[turno.idUtente]) {
                    employeeShifts[turno.idUtente] = {
                        user: turno.utente,     // dati anagrafici
                        shifts: [],             // lista turni
                        workedDays: new Set()   // set dei giorni lavorati
                    };
                }

                // Aggiunge il turno alla lista dell'utente
                employeeShifts[turno.idUtente].shifts.push({
                    start: new Date(turno.oraInizio),
                    end: new Date(turno.oraFine),

                    // dayTime non viene usato più avanti nel codice,
                    // ma può essere utile per ordinamenti o debug.
                    dayTime: schedule.data.getTime()
                });

                // Aggiunge il giorno lavorato in formato YYYY-MM-DD
                // (usando la data dello schedule come identificatore di giorno)
                employeeShifts[turno.idUtente].workedDays.add(
                    schedule.data.toISOString().split('T')[0]
                );
            });
        }
    });

    // 2) Controlla vincoli per ogni dipendente
    for (const userId in employeeShifts) {
        const { user, shifts, workedDays } = employeeShifts[userId];
        const fullName = `${user.nome} ${user.cognome}`;

        // --- Vincolo 1: Max 40 ore settimanali ---
        // Somma la durata di tutti i turni in millisecondi
        const MAX_WEEKLY_HOURS = 40;
        let totalMs = 0;
        shifts.forEach(s => {
            totalMs += (s.end - s.start);
        });

        // Converte in ore
        const totalHours = totalMs / (1000 * 60 * 60);

        // Se supera 40 ore, segnala violazione
        if (totalHours > MAX_WEEKLY_HOURS) {
            issues.push({
                type: 'max_hours',
                employeeName: fullName,
                message: `Supera le ${MAX_WEEKLY_HOURS} ore settimanali`,
                value: `${totalHours.toFixed(1)} ore`
            });
        }

        // --- Vincolo 2: Min 11 ore di riposo ---
        // Ordina i turni cronologicamente per calcolare gli intervalli di riposo
        shifts.sort((a, b) => a.start - b.start);

        // Confronta ogni turno con il successivo
        for (let i = 0; i < shifts.length - 1; i++) {
            const currentEnd = shifts[i].end;
            const nextStart = shifts[i + 1].start;

            // Tempo di riposo = nextStart - currentEnd
            const diffMs = nextStart - currentEnd;
            const diffHours = diffMs / (1000 * 60 * 60);

            // Se riposo < 11 ore, segnala violazione
            if (diffHours < 11) {
                issues.push({
                    type: 'rest_time',
                    employeeName: fullName,
                    message: `Riposo inferiore a 11 ore tra due turni`,
                    value: `${diffHours.toFixed(1)} ore`
                });
            }
        }

        // --- Vincolo 3: Almeno 1 giorno di riposo ---
        // Se un dipendente lavora in 7 giorni distinti su 7, allora non ha giorno libero.
        // (workedDays.size >= 7 => violazione)
        if (workedDays.size >= 7) {
            issues.push({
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