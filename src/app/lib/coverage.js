import prisma from './prisma';

/**
 * Verifica la copertura globale (tutti i reparti) per una settimana.
 * Divide ogni giorno in slot da 30 minuti e controlla:
 *   personale assegnato (turni sovrapposti) >= personale richiesto (fasce dei reparti)
 *
 * @param {string|Date} weekStartStr - Inizio settimana (Lunedì).
 * @returns {Promise<Array>} - Lista di slot scoperti (vuota se tutto coperto), un array di oggetti con le proprietà: type, departmentName, day, time, required, assigned
 */
//in maniera molto semplice, questo codice divide la giornata in 48 fasce da 30 minuti , conta qual'è la copertura richiesta per ogni reparto in quella
//mezz'ora e confronta con il personale che lavorerà in quella mezz'ora(se avremo delle fasce orarie sottostaffate vengono segnalate in un array di oggetti issues)
export async function verifyGlobalCoverage(weekStartStr) {
    // Converte l'input in Date.
    const weekStart = new Date(weekStartStr);//converte l'input in Date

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

    // allTurni conterrà oggetti turno con t.oraInizio e t.oraFine (Date).
    let allTurni = [];
    schedules.forEach(s => {
        if (s.turni) allTurni.push(...s.turni);//aggiunge tutti i turni di ogni schedule all'array allTurni
    });

    // Array finale dei problemi di copertura (slot scoperti)
    const issues = [];//un array di oggetti che conterranno i problemi di copertura
    //è formato da oggetti con le seguenti proprietà: type, departmentName, day, time, required, assigned

    // 3) Scorre i 7 giorni della settimana (0..6)
    for (let dayIndex = 0; dayIndex < 7; dayIndex++) {
        // currentDay = data del giorno corrente (a mezzanotte)
        const currentDay = new Date(weekStart);
        currentDay.setDate(currentDay.getDate() + dayIndex);
        currentDay.setHours(0, 0, 0, 0);

        // getDay(): 0=Dom, 1=Lun, ..., 6=Sab
        const dayOfWeek = currentDay.getDay();

        // LUN_GIO per Lun->Gio (1..4), VEN_DOM per Ven->Dom (5..6 e 0)
        const period = (dayOfWeek >= 1 && dayOfWeek <= 4) ? 'LUN_GIO' : 'VEN_DOM';

        // 4) Scorre gli slot da 30 minuti: da 00:00 a 23:30 (48 slot), perchè ogni giornata è formata da slot di mezz'ora
        // time rappresenta l'ora in formato "float": 9.5 = 09:30
        for (let time = 0; time < 24; time += 0.5) {
            const slotStartHour = time;
            const slotEndHour = time + 0.5;

            // 4a) Calcolo del personale richiesto (required) in questo slot
            // required = somma dei personaleMinimo di tutte le fasce (dei reparti)
            // che coprono interamente lo slot in base al periodo (LUN_GIO/VEN_DOM).
            let required = 0;//inizializza il numero di personale richiesto a 0
            //con questo ciclo , PER OGNI MEZZ'ORA si SCORRONO TUTTI I REPARTI e SI SOMMA IL PERSONALE RICHIESTO PER OGNI REPARTO IN QUELLA MEZZ'ORA

            for (const r of allReparti) {//scorre tutti i reparti
                // Cerca una fascia applicabile per questo reparto, periodo e slot
                const fascia = r.fasce.find(f => {//cerca una fascia applicabile per questo reparto, periodo e slot
                    // periodo deve combaciare(se IN SETTIMANA O WEEKEND)
                    if (f.periodo !== period) return false;

                    // Converte "HH:mm" in numeri
                    const [hStart, mStart] = f.oraInizio.split(':').map(Number);//converte l'ora di inizio della fascia in minuti(7:30 -> 7,30)
                    const [hEnd, mEnd] = f.oraFine.split(':').map(Number);//converte l'ora di fine della fascia in minuti(15:30 -> 15,30)

                    // Converte in ore float (es. 9:30 -> 9.5)
                    const fStart = hStart + mStart / 60;//converte l'ora di inizio della fascia in ore float(7,30 -> 7.5)
                    const fEnd = hEnd + mEnd / 60;//converte l'ora di fine della fascia in ore float(15,30 -> 15.5)

                    // Logica di copertura della fascia:
                    // la fascia è valida se include INTERAMENTE lo slot:
                    // fStart <= slotStart e fEnd >= slotEnd
                    return fStart <= slotStartHour && fEnd >= slotEndHour;
                });


                if (fascia) {
                    required += fascia.personaleMinimo;//aggiunge il personale minimo della fascia al fabbisogno
                }
            }

            // Se nessun reparto richiede personale in questo slot (es. notte), salta il controllo
            if (required === 0) continue;

            // 4b) Calcolo del personale assegnato (assigned) in questo slot

            // Costruisce i timestamp reali dello slot (Date) per confrontarli con i turni
            const slotStartTimestamp = new Date(currentDay);
            slotStartTimestamp.setHours(//assegna l'ora di inizio dello slot
                Math.floor(slotStartHour),
                (slotStartHour % 1) * 60,
                0,
                0
            );

            const slotEndTimestamp = new Date(currentDay);//assegna l'ora di fine dello slot
            slotEndTimestamp.setHours(
                Math.floor(slotEndHour),
                (slotEndHour % 1) * 60,
                0,
                0
            );

            let assigned = 0;//conta tutti i dipendenti che lavoreranno in quella fascia oraria per il turno di quel giorno
            //scorre tutti i turni e conta quanti si sovrappongono allo slot(quanti dipendenti lavoreranno in quella fascia oraria per il turno di quel giorno)
            for (const t of allTurni) {
                //se il turno si sovrappone allo slot, conta 1(quindi se il dipendente lavorerà in quella fascia oraria, conta 1)
                if (t.oraInizio < slotEndTimestamp && t.oraFine > slotStartTimestamp) {
                    assigned++;
                }
            }

            // 4c) Confronto: se assegnati < richiesti => problema di copertura
            if (assigned < required) {
                // Format HH:mm per start e end dello slot
                const startStr = `${String(Math.floor(slotStartHour)).padStart(2, '0')}:${String((slotStartHour % 1) * 60).padStart(2, '0')}`;
                const endStr = `${String(Math.floor(slotEndHour)).padStart(2, '0')}:${String((slotEndHour % 1) * 60).padStart(2, '0')}`;
                //per ogni fascia sottostaffata viene creato un oggetto che viene aggiunto all'array issues
                issues.push({
                    day: currentDay.toISOString(), // utile per sort/group perchè è una stringa
                    dayLabel: currentDay.toLocaleDateString('it-IT', { weekday: 'long' }), // utile per visualizzare il giorno
                    start: startStr, // ora di inizio della fascia
                    end: endStr, // ora di fine della fascia
                    required, // personale richiesto
                    assigned, // personale assegnato
                    missing: required - assigned // personale mancante
                });
            }
        }
    }

    // Ritorna tutti gli slot con copertura insufficiente
    return issues;
}
