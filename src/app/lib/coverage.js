import prisma from './prisma';

/**
 * Verifica la copertura globale (tutti i reparti) per una settimana.
 * Divide ogni giorno in slot da 30 minuti e controlla:
 *   personale assegnato (turni sovrapposti) >= personale richiesto (fasce dei reparti)
 *
 * @param {string|Date} weekStartStr - Inizio settimana (Lunedì).
 * @returns {Promise<Array>} - Lista di slot scoperti (vuota se tutto coperto).
 */
export async function verifyGlobalCoverage(weekStartStr) {
    // Converte l'input in Date.
    // ATTENZIONE: se weekStartStr non è ISO, new Date(...) può essere ambiguo.
    const weekStart = new Date(weekStartStr);

    // 1) Carica i requisiti di tutti i reparti attivi (Reparto + relative fasce)
    // Ogni fascia contiene: periodo (LUN_GIO / VEN_DOM), oraInizio, oraFine, personaleMinimo, ecc.
    const allReparti = await prisma.reparto.findMany({
        where: { stato: 'ATTIVO' },
        include: { fasce: true }
    });

    // 2) Carica i turni (scheduleGiornaliera con include turni) della settimana target
    // Qui usi una "finestra con buffer" di -6 ore. Serve tipicamente a gestire timezone/UTC
    // o a evitare che turni vicini alla mezzanotte "scappino" fuori dal range.
    const startRange = new Date(weekStart);
    startRange.setHours(startRange.getHours() - 6);

    const endRange = new Date(weekStart);
    endRange.setDate(endRange.getDate() + 7);      // +7 giorni = fine settimana (esclusivo)
    endRange.setHours(endRange.getHours() - 6);    // stesso buffer del startRange

    // Recupera tutte le schedule giornaliere con i relativi turni in quel range
    const schedules = await prisma.scheduleGiornaliera.findMany({
        where: {
            data: {
                gte: startRange,
                lt: endRange
            }
        },
        include: {
            turni: true
        }
    });

    // Appiattisce tutti i turni in un unico array (più comodo da scorrere)
    // allTurni conterrà oggetti turno con t.oraInizio e t.oraFine (Date).
    let allTurni = [];
    schedules.forEach(s => {
        if (s.turni) allTurni.push(...s.turni);
    });

    // Array finale dei problemi di copertura (slot scoperti)
    const issues = [];

    // 3) Scorre i 7 giorni della settimana (0..6)
    for (let dayIndex = 0; dayIndex < 7; dayIndex++) {
        // currentDay = data del giorno corrente (a mezzanotte)
        const currentDay = new Date(weekStart);
        currentDay.setDate(currentDay.getDate() + dayIndex);
        currentDay.setHours(0, 0, 0, 0);

        // Determina il periodo dei requisiti:
        // getDay(): 0=Dom, 1=Lun, ..., 6=Sab
        const dayOfWeek = currentDay.getDay();

        // LUN_GIO per Lun->Gio (1..4), VEN_DOM per Ven->Dom (5..6 e 0)
        const period = (dayOfWeek >= 1 && dayOfWeek <= 4) ? 'LUN_GIO' : 'VEN_DOM';

        // 4) Scorre gli slot da 30 minuti: da 00:00 a 23:30 (48 slot)
        // time rappresenta l'ora in formato "float": 9.5 = 09:30
        for (let time = 0; time < 24; time += 0.5) {
            const slotStartHour = time;
            const slotEndHour = time + 0.5;

            // 4a) Calcolo del personale richiesto (required) in questo slot
            // required = somma dei personaleMinimo di tutte le fasce (dei reparti)
            // che coprono interamente lo slot in base al periodo (LUN_GIO/VEN_DOM).
            let required = 0;

            for (const r of allReparti) {
                // Cerca una fascia applicabile per questo reparto, periodo e slot
                const fascia = r.fasce.find(f => {
                    // periodo deve combaciare
                    if (f.periodo !== period) return false;

                    // Converte "HH:mm" in numeri
                    const [hStart, mStart] = f.oraInizio.split(':').map(Number);
                    const [hEnd, mEnd] = f.oraFine.split(':').map(Number);

                    // Converte in ore float (es. 9:30 -> 9.5)
                    const fStart = hStart + mStart / 60;
                    const fEnd = hEnd + mEnd / 60;

                    // Logica di copertura della fascia:
                    // la fascia è valida se include INTERAMENTE lo slot:
                    // fStart <= slotStart e fEnd >= slotEnd
                    return fStart <= slotStartHour && fEnd >= slotEndHour;
                });

                // Se esiste una fascia valida, contribuisce al fabbisogno
                if (fascia) {
                    required += fascia.personaleMinimo;
                }
            }

            // Se nessun reparto richiede personale in questo slot (es. notte), salta il controllo
            if (required === 0) continue;

            // 4b) Calcolo del personale assegnato (assigned) in questo slot
            // Qui conti quanti turni si sovrappongono allo slot (overlap > 0).
            // Overlap standard: (startTurno < endSlot) && (endTurno > startSlot)

            // Costruisce i timestamp reali dello slot (Date) per confrontarli con i turni
            const slotStartTimestamp = new Date(currentDay);
            slotStartTimestamp.setHours(
                Math.floor(slotStartHour),
                (slotStartHour % 1) * 60,
                0,
                0
            );

            const slotEndTimestamp = new Date(currentDay);
            slotEndTimestamp.setHours(
                Math.floor(slotEndHour),
                (slotEndHour % 1) * 60,
                0,
                0
            );

            let assigned = 0;

            for (const t of allTurni) {
                // t.oraInizio e t.oraFine sono Date.
                // Se il turno si sovrappone allo slot, conta 1.
                // NOTA: così conti il numero di turni sovrapposti, non "persone uniche"
                // (se per qualche motivo uno stesso utente ha due turni sovrapposti,
                // lo conteresti due volte).
                if (t.oraInizio < slotEndTimestamp && t.oraFine > slotStartTimestamp) {
                    assigned++;
                }
            }

            // 4c) Confronto: se assegnati < richiesti => problema di copertura
            if (assigned < required) {
                // Format HH:mm per start e end dello slot
                const startStr = `${String(Math.floor(slotStartHour)).padStart(2, '0')}:${String((slotStartHour % 1) * 60).padStart(2, '0')}`;
                const endStr = `${String(Math.floor(slotEndHour)).padStart(2, '0')}:${String((slotEndHour % 1) * 60).padStart(2, '0')}`;

                issues.push({
                    day: currentDay.toISOString(), // utile per sort/group
                    dayLabel: currentDay.toLocaleDateString('it-IT', { weekday: 'long' }),
                    start: startStr,
                    end: endStr,
                    required,
                    assigned,
                    missing: required - assigned
                });
            }
        }
    }

    // Ritorna tutti gli slot con copertura insufficiente
    return issues;
}
