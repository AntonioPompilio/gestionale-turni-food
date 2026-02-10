/*FLUSSO PRINCIPALE (generateWeeklyShifts)
L'ALGORTIMO IN QUESTIONE è UN GREEDY, IN QUANTO ASSEGNA UNO SCORE AI DIPENDENTI PER OGNI POSSIBILE SLOT DI MEZZ'ORA DA ASSEGNARE
ASSEGNANDO LO SLOT AL DIPENDENTE CON SCORE MIGLIORE 
1) Input:
   - weekStartStr: data di inizio settimana (stringa)
   - pendingAbsenceDecisions: decisioni  per assenze IN_ATTESA 

2) Fetch del contesto (fetchGenerationContext):
   - Legge dal DB (Prisma):
     * dipendenti ATTIVI (con qualifiche, livelli per reparto, richieste assenza sovrapposte alla settimana)
     * reparti ATTIVI (con fasce orarie e personale minimo richiesto)
     * qualifiche (per mappare nome -> id e gestire ruoli speciali)
   - Costruisce emp.absences considerando:
     * assenze APPROVATE sempre valide
     * assenze IN_ATTESA valide solo se pendingAbsenceDecisions[idRichiesta] === 'APPROVE'

3) Generazione (runGenerationAlgorithm):
   - Lavora a slot da 30 minuti:
     * 7 giorni (0..6) e 48 slot al giorno (0..47) => 24 ore
   - Per ogni giorno/slot e per ogni reparto:
     * calcola requisiti di personale dal reparto (fasce) e dal periodo (LUN_GIO vs VEN_DOM)
     * applica requisiti :
       - BAR: almeno 1 CASSIERE
       - RISTORANTE: almeno 1 CHEF
     * seleziona candidati che possono lavorare (canWork) rispettando vincoli:
       - non in assenza quel giorno
       - slot non già occupato
       - max 8 ore al giorno (16 slot)
       - max 40 ore a settimana
       - max 6 giorni lavorati nella settimana (riposo obbligatorio)
       - NO turni spezzati: se ha già iniziato a lavorare oggi, può solo continuare in slot contigui (niente “buchi”)
       - riposo minimo 11 ore tra fine del giorno precedente e inizio del giorno corrente (semplificato)
     * ordina i candidati tramite punteggio (scoreCandidate) e assegna i migliori fino a coprire i requisiti:
       - bonus enorme per continuità (slot contiguo nello stesso reparto)
       - bonus se serve una qualifica mancante (cassiere/chef)
       - bonus in base al livello nel reparto
       - penalità se ha già molte ore settimanali (bilanciamento)

4) Trasformazione slot -> turni (buildShiftsFromState / finalizeShift):
   - Unisce slot contigui in turni (raw shifts) anche se il reparto cambia,
     ma traccia “segmenti” interni per reparto (subshifts per dept).
   - Se un turno dura meno di 4 ore (8 slot), prova ad estenderlo in modo “sicuro”:
     * rispettando apertura/chiusura reparto
     * evitando sovrapposizioni con altri turni dello stesso giorno
     * rispettando i limiti di riposo 11h con ieri/domani
   - Se il turno dura >= 6 ore inserisce una PAUSA di 30 minuti a metà turno,
     spezzando eventualmente un segmento in LAVORO / PAUSA / LAVORO.

5) Attività accessorie (applySideActivities):
   - Aggiunge note su un sottoturno LAVORO se c’è sovrapposizione oraria sufficiente:
     * BAR: “Scongelo dolci” (1 volta al giorno) in finestra 14:30-20:30
     * BISTROT: “Cambio olio” (2 volte a settimana) in finestra 07:30-08:30,
       con distanza minima di 3 giorni tra le due assegnazioni

6) Salvataggio su DB (saveWeeklySchedule):
   - Per ciascuno dei 7 giorni:
     * trova o crea la scheduleGiornaliera (stato BOZZA)
     * se la schedule è PUBBLICATA: non modifica nulla (preserva il giorno)
     * se BOZZA: elimina turni esistenti (prima sottoturni per vincoli FK) e inserisce i nuovi turni
       con nested create dei sottoturni

7) Validazione finale:
   - Esegue verifyGlobalCoverage e verifyConstraints per produrre un report
     (issues di copertura + issues di vincoli + numero turni generati)
*/

// Import del client Prisma (accesso al DB) e delle funzioni di validazione post-generazione
import prisma from './prisma';
import { verifyGlobalCoverage } from './coverage';//importo l'action che calcola che tutti i reparti siano ben staffati
import { verifyConstraints } from './constraints';//importo l'action che controlla i vincoli legali per ogni dipendente

/**
 * Funzione principale che genera i turni settimanali.
 * @param {string} weekStartStr - Stringa che rappresenta l'inizio della settimana (formato ISO: YYYY-MM-DD).
 * @param {Object} pendingAbsenceDecisions - Oggetto contenente decisioni su assenze pendenti.
 * @returns {Promise<Object>} - Oggetto contenente il report dei turni generati.
 */
export async function generateWeeklyShifts(weekStartStr, pendingAbsenceDecisions = {}) {
    // Converte la stringa di inizio settimana in oggetto Date
    const weekStart = new Date(weekStartStr);
    // weekStart.setHours(0, 0, 0, 0); // Removed to align with action.js (UTC Midnight)

    // 1. Fetch Context: raccoglie tutti i dati necessari per generare i turni (dipendenti, reparti, qualifiche, assenze)
    const context = await fetchGenerationContext(weekStart, pendingAbsenceDecisions);

    // 2. Run Generation Algorithm: esegue l’algoritmo che assegna slot da 30 minuti ai dipendenti
    const generatedData = runGenerationAlgorithm(context);

    // 3. Save to DB: persiste su database la schedule e i turni generati
    await saveWeeklySchedule(generatedData, weekStart);

    // 4. Validate & Report: controlli di copertura e vincoli a posteriori, per produrre un report
    const coverageIssues = await verifyGlobalCoverage(weekStartStr);
    const constraintIssues = await verifyConstraints(weekStartStr);

    // Risposta finale con report
    return {
        success: true,
        report: {//restituisce un report coi turni generati, i problemi di copertura e i problemi di vincoli(se si sono verificati)
            coverageIssues,
            constraintIssues,
            generatedShiftsCount: generatedData.shifts.length
        }
    };
}

// Recupera il "contesto" per la generazione: dipendenti attivi + reparti attivi + qualifiche + assenze rilevanti
async function fetchGenerationContext(weekStart, pendingAbsenceDecisions) {
    // Calcola fine settimana = weekStart + 7 giorni
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);

    // Fetch Active Employees: prende tutti gli utenti DIPENDENTE e ATTIVO,
    // includendo: qualifiche, livelli per reparto, richieste assenza in quella settimana
    const employees = await prisma.utente.findMany({
        where: { ruolo: 'DIPENDENTE', stato: 'ATTIVO' },
        include: {
            qualifiche: { include: { qualifica: true } },
            livelliReparto: true,
            richiesteAssenza: {
                where: {
                    // prendo anche le richieste di assenza per ogni dipenente in quella settimana (se presenti)
                    dataInizio: { lte: weekEnd },
                    dataFine: { gte: weekStart }
                }
            }
        }
    });

    // Fetch Active Departments: prende tutti i reparti attivi e include le "fasce" (requisiti di personale)
    const departments = await prisma.reparto.findMany({
        where: { stato: 'ATTIVO' },
        include: { fasce: true }
    });

    // Fetch Qualifications: lista delle qualifiche (serve per mappare nomi -> id e vincoli speciali)
    const qualifications = await prisma.qualifica.findMany();

    // Costruisce una versione dei dipendenti con "absences" filtrate:
    // - APPROVATA sempre valida
    // - IN_ATTESA valida solo se pendingAbsenceDecisions[idRichiesta] === 'APPROVE'(quindi se approviamo delle richieste di assenza in attesa le considera per la generazione)
    const employeeAvailability = employees.map(emp => {
        const absences = emp.richiesteAssenza.filter(req => {
            if (req.stato === 'APPROVATA') return true;
            if (req.stato === 'IN_ATTESA') {
                return pendingAbsenceDecisions[req.idRichiesta] === 'APPROVE';
            }
            return false;
        });
        return { ...emp, absences };//returno per ogni dipendente le sue assenze approvate o in attesa ma approvate dal manager(quando genera i turni)
    });

    // Ritorna il contesto completo
    return {
        employees: employeeAvailability,
        departments,
        qualifications,
        weekStart
    };
}

// Algoritmo principale di assegnazione slot->dipendenti e trasformazione finale in turni
// (prende in input il contesto completo e restituisce i turni finali)
function runGenerationAlgorithm({ employees, departments, qualifications, weekStart }) {
    // Stato interno per ogni dipendente durante la generazione:
    // - weeklyHours: ore totali assegnate in settimana
    // - workedDays: insieme dei giorni in cui ha lavorato (0..6)
    // - assignments: array di 7 giorni, ciascuno è una lista di assegnazioni slot(di sottoturni)
    const employeeState = {};
    employees.forEach(e => {
        employeeState[e.idUtente] = {
            weeklyHours: 0,
            workedDays: new Set(),
            assignments: Array.from({ length: 7 }, () => [])
        };
    });

    // Mappa nome qualifica (uppercase) -> idQualifica
    const qualMap = {};//mappa con tutte le qualifiche
    qualifications.forEach(q => qualMap[q.nome.toUpperCase()] = q.idQualifica);//crea una mappa in cui associa ogni qualifica a un id

    // Itera i giorni della settimana 0..6 (7 giorni)
    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
        // Data corrente (weekStart + dayOffset)
        const currentDate = new Date(weekStart);
        currentDate.setDate(currentDate.getDate() + dayOffset);

        // Determina il "periodo" (LUN_GIO oppure VEN_DOM) in base al giorno JS (0=Dom)
        const jsDay = currentDate.getDay(); // 0=Sun
        let periodo = 'VEN_DOM';
        if (jsDay >= 1 && jsDay <= 4) periodo = 'LUN_GIO';

        // Itera gli slot della giornata: 0..47(sono tutti slot da mezz'ora)
        for (let slot = 0; slot < 48; slot++) {
            // Ora in formato decimale (slot/2): es. slot=3 => 1.5 = 01:30
            const slotHour = slot / 2;

            // Per ogni reparto, verifica se in questo slot serve personale
            for (const dept of departments) {
                // Determina requisiti minimi totali e eventuali requisiti di qualifiche (es:serve uno chef, serve un cassiere)
                const specs = getSlotRequirements(dept, periodo, slotHour, qualMap);
                // Se non serve personale, passa oltre
                if (!specs.requiredTotal) continue;

                // Conta quanti assegnati e quante qualifiche già coperte in questo slot/reparto
                let assignedCount = 0;
                let assignedQuals = {};

                // Lista candidati: dipendenti che possono lavorare questo slot in questo reparto
                let candidates = employees.filter(e =>
                    canWork(e, dayOffset, slot, employeeState, currentDate, dept)
                );

                // Assegna fino a raggiungere requiredTotal o finché finiscono i candidati
                while (assignedCount < specs.requiredTotal) {//finchè non raggiungo la copertura totale
                    if (candidates.length === 0) break;//se non ci sono dipendenti che possono lavorare in quello slot

                    // Se mancano qualifiche obbligatorie, prova a privilegiare chi ce le ha
                    const missingQualId = getMissingQual(specs.requiredQuals, assignedQuals);

                    // prendo tutti i candidati, ne calcolo lo score e ordino i candidati per punteggio (più alto = migliore)
                    candidates.sort((a, b) => {
                        const scoreA = scoreCandidate(a, dayOffset, slot, employeeState, missingQualId, dept);
                        const scoreB = scoreCandidate(b, dayOffset, slot, employeeState, missingQualId, dept);
                        return scoreB - scoreA;
                    });

                    // Seleziona il migliore e assegna lo slot
                    const best = candidates[0];
                    assignSlot(best, dayOffset, slot, dept, employeeState);
                    assignedCount++;

                    // Aggiorna conteggio qualifiche coperte (per soddisfare eventuali requiredQuals)
                    best.qualifiche.forEach(dq => {
                        if (!assignedQuals[dq.idQualifica]) assignedQuals[dq.idQualifica] = 0;
                        assignedQuals[dq.idQualifica]++;
                    });

                    // Rimuove il candidato appena usato dall’elenco per questo slot, in questo modo il dipendente non viene assegnato 
                    //un'altra volta nello stesso slot, in quanto l'ubiquità non esiste ancora ;)
                    candidates.shift();
                }
            }
        }
    }

    // Trasforma le assegnazioni a slot in "turni" (shift) con ora inizio/fine e sottoturni (segmenti per reparto)
    const rawShifts = buildShiftsFromState(employeeState, weekStart, departments);

    // Applica "attività accessorie" (note) in base al reparto (BAR/BISTROT) se c’è sovrapposizione oraria sufficiente
    applySideActivities(rawShifts.shifts, departments);

    // Ritorna i turni pronti per essere salvati
    return rawShifts;
}

// --- Logic Helpers ---

// Dato un reparto, periodo, ora (decimale) e mappa qualifiche, ritorna:
// - requiredTotal: personale minimo richiesto in quella fascia
// - requiredQuals: eventuali requisiti minimi di qualifiche
function getSlotRequirements(dept, periodo, hour, qualMap) {
    // Trova la "fascia" del reparto che copre quel periodo e quell’intervallo orario
    const fascia = dept.fasce.find(f => {
        if (f.periodo !== periodo) return false;
        const start = parseTime(f.oraInizio);
        const end = parseTime(f.oraFine);
        return hour >= start && hour < end;
    });

    // Se non esiste fascia valida, nessun requisito
    if (!fascia) return { requiredTotal: 0 };

    // qui salvo il personale minimo richiesto e le qualifiche richieste
    const reqs = { requiredTotal: fascia.personaleMinimo, requiredQuals: {} };

    // Requisiti "hardcoded" per ruoli speciali:
    // - BAR richiede almeno 1 CASSIERE (se esiste la qualifica)
    if (dept.nome.toUpperCase() === 'BAR' && qualMap['CASSIERE']) {
        reqs.requiredQuals[qualMap['CASSIERE']] = 1;//se quello slot di mezz'ora si trova nel periodo BAR, allora richiede almeno un cassiere
    }
    // - RISTORANTE richiede almeno 1 CHEF (se esiste la qualifica)
    if (dept.nome.toUpperCase() === 'RISTORANTE' && qualMap['CHEF']) {
        reqs.requiredQuals[qualMap['CHEF']] = 1;//se quello slot di mezz'ora si trova nel periodo RISTORANTE, allora richiede almeno uno chef
    }
    return reqs;
}

// Converte "HH:MM" in numero decimale ore (es. "07:30" -> 7.5)
function parseTime(str) {
    const [h, m] = str.split(':').map(Number);
    return h + m / 60;
}

// Determina se un dipendente può lavorare in un determinato giorno/slot/reparto rispettando vincoli e assenze
function canWork(emp, day, slot, state, date, dept) {
    const s = state[emp.idUtente];//prendo lo stato del dipendente,cioè le ore che ha lavorato in quella settimana , i giorni in cui ha lavorato e gli slot assegnati per ogni giornata

    // Absence Check: se la data (giorno) cade dentro un intervallo di assenza, non può lavorare
    // Qui normalizza la data a mezzanotte (YYYY-MM-DD) per confronto inclusive tra start/end
    if (emp.absences.some(a => {
        const start = new Date(a.dataInizio);
        const end = new Date(a.dataFine);

        const checkDate = new Date(date);
        checkDate.setHours(0, 0, 0, 0);

        start.setHours(0, 0, 0, 0);
        end.setHours(0, 0, 0, 0);

        return checkDate >= start && checkDate <= end;
    })) return false;

    // Slot già occupato in quel giorno(se il dipendente ha già uno slot in quel giorno)
    if (s.assignments[day].some(a => a.slotIndex === slot)) return false;

    // Max Daily: massimo 8,30 ore al giorno = 17 slot da 30 minuti( considerando mezz'ora di pausa)
    const MAX_DAILY_SLOTS = 17;
    if (s.assignments[day].length >= MAX_DAILY_SLOTS) return false;

    // Max Weekly: massimo 40 ore a settimana (ogni slot vale 0.5 ore)
    const MAX_WEEKLY_HOURS = 40;
    if (s.weeklyHours + 0.5 > MAX_WEEKLY_HOURS) return false;

    // MANDATORY REST DAY: massimo 6 giorni lavorati in settimana (altrimenti il 7° giorno è vietato)
    const MAX_WEEKLY_DAYS = 6;
    if (s.workedDays.size >= MAX_WEEKLY_DAYS && !s.workedDays.has(day)) {
        return false;
    }

    // NO SPLIT SHIFTS:per evitare turni spezzati
    if (s.assignments[day].length > 0) {//se quel giorno il dipendente sta lavorando
        const lastAssigned = s.assignments[day][s.assignments[day].length - 1];//ultimo slot assegnato
        // Poiché gli slot vengono iterati in ordine, se non è last+1 allora c’è stato “buco”
        if (slot !== lastAssigned.slotIndex + 1) {//se lo slot attuale non è consecutivo a quello precedente, allora non può lavorare(per non asssegnare turni spezzati)
            return false;
        }
    }

    // Minimum Rest Rule :
    const MIN_REST_HOURS = 11;
    // se questo slot fosse l'inizio del turno di oggi, controlla che tra fine turno ieri e inizio oggi ci siano >= 11h
    if (s.assignments[day].length === 0) {//se il dipendente non ha ancora lavorato oggi
        if (day > 0) {//se non è il primo giorno della settimana
            const yesterdayAssignments = s.assignments[day - 1];//prendo gli slot assegnati ieri
            if (yesterdayAssignments.length > 0) {//se ieri ha lavorato
                const lastSlotYest = Math.max(...yesterdayAssignments.map(a => a.slotIndex));//prendo l'ultimo slot assegnato ieri
                // Fine ieri = (lastSlotYest+1)/2 (slot da 30 min, fine = inizio slot successivo)
                const finishHourYesterday = (lastSlotYest + 1) / 2;
                const startHourToday = slot / 2;
                // Riposo = ore rimaste a fine giornata + ore prima dell’inizio oggi
                const restHours = (24 - finishHourYesterday) + startHourToday;//calcolo le ore di riposo fra i 2 giorni
                if (restHours < MIN_REST_HOURS) return false;//se le ore di riposo sono inferiori a 11, allora non può lavorare
            }
        }
    } else {
        //se lo slot a cui sto assegnando il turno non è il primo della giornata, puoi saltare il controllo del riposo
    }

    return true;
}

// Calcola un punteggio per scegliere il candidato migliore per quello slot/reparto
function scoreCandidate(emp, day, slot, state, missingQualId, dept) {
    let score = 0;
    const s = state[emp.idUtente];//lo stato comprende sempre i giorni che ha lavorato, le ore che ha lavorato e gli slot assegnati per ogni giorno

    // Continuity: se lo slot è contiguo allo slot precedente nello stesso reparto, altissimo bonus
    const isContinuation = s.assignments[day].some(a => a.slotIndex === slot - 1 && a.deptId === dept.idReparto);
    if (isContinuation) score += 1000;

    // Needed Qual: se manca una qualifica obbligatoria e il candidato ce l’ha, bonus
    if (missingQualId) {
        if (emp.qualifiche.some(q => q.idQualifica === missingQualId)) score += 500;
    }

    // Level: livello del dipendente nel reparto (se presente), influenza il punteggio
    const levelObj = emp.livelliReparto.find(l => l.idReparto === dept.idReparto);
    const level = levelObj ? levelObj.livello : 0;
    score += level * 10;

    // Balance: penalizza chi ha già tante ore settimanali (favorisce bilanciamento)
    score -= s.weeklyHours;

    return score;
}

// Trova una qualifica richiesta che non è ancora stata coperta a sufficienza in questo slot
function getMissingQual(required, assigned) {
    for (const [qid, count] of Object.entries(required)) {
        if ((assigned[qid] || 0) < count) return Number(qid);//verifico se serve un dipendente con una particolare qualifica in questo slot
    }
    return null;
}

// Registra l'assegnazione di un dipendente ad uno slot (0.5h) in un reparto
function assignSlot(emp, day, slot, dept, state) {
    const s = state[emp.idUtente];
    s.weeklyHours += 0.5;
    s.workedDays.add(day);
    s.assignments[day].push({ slotIndex: slot, deptId: dept.idReparto });
}


/**
 * buildShiftsFromState
 * Trasforma lo "state" (assegnazioni a slot da 30 minuti) in una lista di TURNI finali.
 *
 * INPUT:
 * - state: oggetto { [idUtente]: { weeklyHours, workedDays, assignments[7] } }
 *   dove assignments[dayIndex] è una lista di { slotIndex, deptId }
 * - weekStart: Date che rappresenta l'inizio settimana
 * - departments: lista reparti (serve per recuperare oraApertura/oraChiusura, ecc.)
 *
 * OUTPUT:
 * - { shifts: shiftsToSave }
 *   shiftsToSave è un array di turni finali (con start/end Date e subshifts) pronti da salvare su DB.
 */
function buildShiftsFromState(state, weekStart, departments) {
    const shiftsToSave = [];

    // Per ogni dipendente presente nello state
    Object.keys(state).forEach(userId => {
        const userState = state[userId];     // stato di quel dipendente
        const idUtente = Number(userId);     // id convertito in Number (per il DB)

        // Per ogni giorno della settimana (0..6) prendo gli slot assegnati
        userState.assignments.forEach((daySlots, dayIndex) => {
            // Se quel giorno non ha slot assegnati, non creo turni
            if (daySlots.length === 0) return;

            // Ordino gli slot (slotIndex crescente)
            daySlots.sort((a, b) => a.slotIndex - b.slotIndex);

            // ============================================================
            // 1) COSTRUZIONE "RAW SHIFTS" (unione slot contigui)
            // ============================================================
            // Obiettivo: creare dei "raw shift" unendo slot consecutivi.
            // Nota importante: unisco slot contigui anche se cambia reparto,
            // ma tengo traccia dei segmenti per reparto dentro segments.
            let shifts = [];            // raw shifts del giorno
            let currentShift = null;    // raw shift in costruzione

            daySlots.forEach((slot, idx) => {
                const prev = daySlots[idx - 1];//prendo lo slot precedente a questo
                const isContiguous = prev && (slot.slotIndex === prev.slotIndex + 1);//controllo se lo slot corrente è consecutivo al precedente

                if (isContiguous) {
                    // Se lo slot è contiguo al precedente, estendo il turno in corso
                    currentShift.endSlot = slot.slotIndex + 1;

                    // Gestione segmenti:
                    // - se continuo nello stesso reparto: estendo l'ultimo segmento
                    // - se cambio reparto: apro un nuovo segmento
                    const lastSeg = currentShift.segments[currentShift.segments.length - 1];
                    if (lastSeg.deptId === slot.deptId) {
                        lastSeg.endSlot = slot.slotIndex + 1;
                    } else {
                        currentShift.segments.push({
                            deptId: slot.deptId,
                            startSlot: slot.slotIndex,
                            endSlot: slot.slotIndex + 1
                        });
                    }
                } else {
                    // per la gestione dei turni spezzati(in questo caso non servirebbe perchè non sono previsti)
                    // - se c'era un turno in costruzione lo chiudo e lo salvo in shifts
                    // - ne apro uno nuovo che parte da questo slot
                    if (currentShift) shifts.push(currentShift);

                    currentShift = {
                        dayIndex,
                        startSlot: slot.slotIndex,
                        endSlot: slot.slotIndex + 1,
                        // deptId "principale" = quello del primo segmento (utile come riferimento)
                        deptId: slot.deptId,
                        userId: idUtente,
                        // segments tiene la sequenza dei pezzi reparto->reparto
                        segments: [{
                            deptId: slot.deptId,
                            startSlot: slot.slotIndex,
                            endSlot: slot.slotIndex + 1
                        }]
                    };
                }
            });

            // Alla fine del loop, se c'è un turno aperto lo aggiungo
            if (currentShift) shifts.push(currentShift);

            // ============================================================
            // 2) ENFORCE MINIMO 4 ORE (8 slot) con estensione "sicura"
            // ============================================================
            // Se un raw shift dura meno di 4 ore, provo ad estenderlo aggiungendo slot
            // all'inizio e/o alla fine, senza violare:
            // - apertura/chiusura del reparto del turno (deptId principale)
            // - sovrapposizioni con altri raw shift dello stesso giorno
            // - riposo 11 ore con ieri e domani (semplificato su slot)
            //
            // Per fare questo calcolo, guardo gli slot del giorno precedente e successivo.

            // --- Riposo con IERI ---
            const prevDaySlots = userState.assignments[dayIndex - 1];
            let lastSlotYesterday = -999;//inizializzo a un valore che non può essere uno slot
            if (prevDaySlots && prevDaySlots.length > 0) {
                // prendo l'ultimo slot lavorato ieri
                lastSlotYesterday = Math.max(...prevDaySlots.map(s => s.slotIndex));//prendo l'ultimo slot lavorato ieri, se non ci sono slot ieri, rimarrà -999
            }
            //minStartFromRest e maxEndFromRest servono per calcolare il range di slot in cui posso inserire il turno, rispettando il vincolo delle 11 ore di riposo
            // Minimo slot di inizio oggi consentito dal riposo(per non assegnare degli slot che violino i vincoli di riposo)
            // 11h = 22 slot da 30min.
            // Calcolo "quando potrei iniziare oggi" contando il wrap giornaliero (48 slot).
            const minStartFromRest =
                (lastSlotYesterday !== -999) ? (lastSlotYesterday + 1 + 22 - 48) : -999;

            // --- Riposo con DOMANI ---
            const nextDaySlots = userState.assignments[dayIndex + 1];
            let firstSlotTomorrow = 999;//inizializzo a un valore che non può essere uno slot
            if (nextDaySlots && nextDaySlots.length > 0) {
                // prendo il primo slot lavorato domani
                firstSlotTomorrow = Math.min(...nextDaySlots.map(s => s.slotIndex));//se non presenti rimarrà 999
            }

            // Massimo slot di fine oggi consentito dal riposo con domani:
            // devo finire almeno 11h (22 slot) prima dell'inizio domani.
            const maxEndFromRest =
                (firstSlotTomorrow !== 999) ? (firstSlotTomorrow + 48 - 22) : 999;

            // Per ogni raw shift del giorno
            shifts.forEach((shift, sIdx) => {
                let duration = shift.endSlot - shift.startSlot; // durata in slot

                // Se durata < 8 slot (cioè < 4 ore), provo ad estenderlo
                if (duration < 8) {
                    const missing = 8 - duration; // quanti slot mancano per arrivare a 4h

                    // Recupero il reparto "principale" del turno per conoscere apertura/chiusura
                    const dept = departments.find(d => d.idReparto === shift.deptId);
                    if (!dept) return;

                    // Limiti reparto in slot: [deptMin, deptMax]
                    const openTime = parseTime(dept.oraApertura);
                    const closeTime = parseTime(dept.oraChiusura);
                    const deptMin = Math.floor(openTime * 2);
                    const deptMax = Math.ceil(closeTime * 2);

                    // Turno precedente/successivo dello stesso dipendente nello stesso giorno
                    // (così evito sovrapposizioni quando estendo)
                    const prevShiftSameDay = shifts[sIdx - 1];
                    const nextShiftSameDay = shifts[sIdx + 1];

                    // safeMin: non posso iniziare prima di:
                    // - apertura reparto
                    // - fine turno precedente del giorno
                    // - limite imposto dal riposo con ieri
                    const safeMin = Math.max(
                        deptMin,
                        prevShiftSameDay ? prevShiftSameDay.endSlot : -999,
                        minStartFromRest
                    );

                    // safeMax: non posso finire oltre:
                    // - chiusura reparto
                    // - inizio turno successivo del giorno
                    // - limite imposto dal riposo con domani
                    const safeMax = Math.min(
                        deptMax,
                        nextShiftSameDay ? nextShiftSameDay.startSlot : 999,
                        maxEndFromRest
                    );

                    // Estendo alternando:
                    // - prima provo ad anticipare l'inizio
                    // - poi provo a posticipare la fine
                    // finché raggiungo 4 ore oppure non posso più estendere
                    let added = 0;
                    while (added < missing) {
                        let changed = false;

                        // Anticipo start (se possibile)
                        if (shift.startSlot > safeMin) {
                            shift.startSlot--;
                            duration++;
                            added++;
                            changed = true;
                        }
                        if (added >= missing) break;

                        // Posticipo end (se possibile)
                        if (shift.endSlot < safeMax) {
                            shift.endSlot++;
                            duration++;
                            added++;
                            changed = true;
                        }

                        // Se non ho potuto né anticipare né posticipare, stop
                        if (!changed) break;
                    }
                }

                // ============================================================
                // 3) FINALIZZAZIONE
                // ============================================================
                // Converto il raw shift (slotIndex) in un turno "finale":
                // - calcolo Date reali start/end
                // - genero i sottoturni (LAVORO/PAUSA) usando segments
                // finalizeShift restituisce un oggetto pronto per essere salvato.
                shiftsToSave.push(finalizeShift(shift, weekStart, idUtente));
            });
        });
    });

    // Ritorno la lista completa di turni finali di tutta la settimana (tutti gli utenti)
    return { shifts: shiftsToSave };
}


// Converte un rawShift (slot-based) in un oggetto turno con Date reali e sottoturni (LAVORO/PAUSA) e segmenti
function finalizeShift(rawShift, weekStart, userId) {
    // Data del giorno (weekStart + dayIndex)
    const date = new Date(weekStart);
    date.setDate(date.getDate() + rawShift.dayIndex);

    // Calcola ora inizio turno
    const startHour = Math.floor(rawShift.startSlot / 2);
    const startMin = (rawShift.startSlot % 2) * 30;
    const start = new Date(date);
    start.setHours(startHour, startMin, 0, 0);

    // Calcola ora fine turno
    const endHour = Math.floor(rawShift.endSlot / 2);
    const endMin = (rawShift.endSlot % 2) * 30;
    const end = new Date(date);
    end.setHours(endHour, endMin, 0, 0);

    // Durata in ore
    const durationHours = (rawShift.endSlot - rawShift.startSlot) * 0.5;
    const subshifts = [];

    //se il turno è >= 6 ore, inserisce una pausa da 30 minuti a metà turno (migliorabile)
    let pauseStart = -1;
    let pauseEnd = -1;
    if (durationHours >= 6) {
        pauseStart = rawShift.startSlot + Math.floor((rawShift.endSlot - rawShift.startSlot) / 2);
        pauseEnd = pauseStart + 1; // 30 min pause
    }

    //HELPER - addSub assegna i sottoturni al turno 
    // inserendo automaticamente una PAUSA a metà turno se cade dentro quell’intervallo.
    // s = startSlot (inizio in slot da 30 min)
    // e = endSlot   (fine in slot)
    // d = deptId    (reparto del segmento)
    const addSub = (s, e, d) => {

        // Caso 1: esiste una pausa E la pausa cade DENTRO questo segmento [s, e)
        if (pauseStart !== -1 && pauseStart >= s && pauseStart < e) {

            // --- Prima parte: lavoro PRIMA della pausa (se c’è spazio) ---
            // Se la pausa inizia dopo l’inizio del segmento,
            // creo un sottoturno LAVORO da s fino all’inizio pausa.
            if (pauseStart > s) {
                subshifts.push(
                    createSubShift('LAVORO', date, s, pauseStart, d)
                );
            }

            // --- Parte centrale: la PAUSA vera e propria (30 minuti = 1 slot) ---
            // Creo sempre un sottoturno di tipo PAUSA.
            subshifts.push(
                createSubShift('PAUSA', date, pauseStart, pauseEnd, d)
            );

            // --- Seconda parte: lavoro DOPO la pausa (se c’è spazio) ---
            // Se la fine della pausa è prima della fine del segmento,
            // creo un sottoturno LAVORO da fine pausa fino a e.
            if (pauseEnd < e) {
                subshifts.push(
                    createSubShift('LAVORO', date, pauseEnd, e, d)
                );
            }

        } else {
            // Caso 2: NON c’è pausa dentro questo segmento
            // → creo un unico sottoturno LAVORO per tutto l’intervallo [s, e)
            subshifts.push(
                createSubShift('LAVORO', date, s, e, d)
            );
        }
    };


    //qui c'è la logica per creare i sottoturni, che sfrutta il metodo addSub
    if (rawShift.segments && rawShift.segments.length > 0) {
        // ------------------------------------------------------------
        // 1) EVENTUALE GAP PRIMA DEL PRIMO SEGMENTO
        // ------------------------------------------------------------
        // Può succedere che, dopo l’estensione a 4 ore, il turno inizi
        // prima del primo slot realmente assegnato (primo segmento).
        // In quel caso copriamo quel "vuoto" usando il reparto del primo segmento.
        const firstSeg = rawShift.segments[0];

        if (rawShift.startSlot < firstSeg.startSlot) {
            // Creo sottoturni (LAVORO/PAUSA) dal vero inizio turno
            // fino all’inizio del primo segmento, usando lo stesso deptId
            addSub(rawShift.startSlot, firstSeg.startSlot, firstSeg.deptId);
        }

        // ------------------------------------------------------------
        // 2) AGGIUNGO TUTTI I SEGMENTI REALI IN ORDINE
        // ------------------------------------------------------------
        // Qui trasformo ciascun segmento (pezzo continuo nello stesso reparto)
        // in uno o più sottoturni, gestendo automaticamente la pausa se cade dentro.
        rawShift.segments.forEach(seg => {
            addSub(seg.startSlot, seg.endSlot, seg.deptId);
        });

        // ------------------------------------------------------------
        // 3) EVENTUALE GAP DOPO L’ULTIMO SEGMENTO
        // ------------------------------------------------------------
        // Come per l’inizio: se il turno è stato esteso oltre l’ultimo
        // slot realmente assegnato, copriamo quel tratto finale
        // usando il reparto dell’ultimo segmento.
        const lastSeg = rawShift.segments[rawShift.segments.length - 1];

        if (rawShift.endSlot > lastSeg.endSlot) {
            addSub(lastSeg.endSlot, rawShift.endSlot, lastSeg.deptId);
        }

    } else {

        // ------------------------------------------------------------
        // ASSEGNO UN UNICO SEGMENTO DI LAVORO PER I TURNI <6 ORE
        // ------------------------------------------------------------
        // Se per qualche motivo non ci sono segmenti
        // creo un unico sottoturno LAVORO per tutto il turno
        // (addSub gestirà comunque l’eventuale pausa).
        addSub(rawShift.startSlot, rawShift.endSlot, rawShift.deptId);
    }


    // Oggetto finale "turno" (con dayIndex e idReparto per attività accessorie)
    return {
        userId,
        start,
        end,
        subshifts,
        idReparto: rawShift.deptId,
        dayIndex: rawShift.dayIndex
    };
}

// Crea un sottoturno con tipo (LAVORO/PAUSA), orari reali e reparto
function createSubShift(type, date, startSlot, endSlot, deptId) {
    const sH = Math.floor(startSlot / 2);
    const sM = (startSlot % 2) * 30;
    const eH = Math.floor(endSlot / 2);
    const eM = (endSlot % 2) * 30;

    const s = new Date(date); s.setHours(sH, sM, 0, 0);
    const e = new Date(date); e.setHours(eH, eM, 0, 0);

    return {
        tipo: type,
        oraInizio: s,
        oraFine: e,
        idReparto: deptId,
        note: ''
    };
}

// Applica attività "extra" scrivendo note su un sottoturno LAVORO se c’è sovrapposizione oraria sufficiente
function applySideActivities(shifts, departments) {
    // BAR: Scongelo dolci (1h, 14:30-20:30, 1xDay)
    // BISTROT: Cambio olio (1h, 07:30-08:30, 2xWeek)

    // Helper: prova ad aggiungere una nota ("side activity") a un turno
    // - shift: il turno generato (con start, end e subshifts)
    // - startHour: inizio finestra oraria (in ore decimali, es. 14.5 = 14:30)
    // - endHour: fine finestra oraria (in ore decimali)
    // - noteText: testo della nota da inserire (es. "Scongelo dolci")
    const addNote = (shift, startHour, endHour, noteText) => {

        // Converto l'orario di inizio e fine turno in ore decimali
        // (es. 07:30 -> 7.5)
        const startH = shift.start.getHours() + shift.start.getMinutes() / 60;
        const endH = shift.end.getHours() + shift.end.getMinutes() / 60;

        // ------------------------------------------------------------
        // Calcolo della sovrapposizione (overlap) tra:
        // - intervallo del turno:   [startH, endH]
        // - finestra richiesta:     [startHour, endHour]
        // ------------------------------------------------------------
        const overlapStart = Math.max(startH, startHour); // inizio dell'overlap
        const overlapEnd = Math.min(endH, endHour);     // fine dell'overlap

        // ------------------------------------------------------------
        // Verifico se c'è almeno 1 ora di sovrapposizione
        // (criterio che hai scelto per assegnare l'attività accessoria)
        // ------------------------------------------------------------
        if (overlapEnd - overlapStart >= 1) {

            // Cerco il PRIMO sottoturno di tipo LAVORO che non abbia già una nota
            const sub = shift.subshifts.find(
                s => s.tipo === 'LAVORO' && !s.note
            );

            // Se lo trovo, scrivo la nota e segnalo successo
            if (sub) {
                sub.note = noteText;
                return true;
            }
        }

        // Se NON c'è abbastanza overlap o non trovo un sottoturno disponibile,
        // restituisco false (nota NON assegnata)
        return false;
    };


    // 1. BAR: una volta al giorno, prova ad assegnare "Scongelo dolci" ad un turno BAR che copre [14:30, 20:30]
    const bar = departments.find(d => d.nome.toUpperCase() === 'BAR');
    if (bar) {
        for (let d = 0; d < 7; d++) {
            const dayShifts = shifts.filter(s => s.dayIndex === d && s.idReparto === bar.idReparto);//cerco tutti i turni del giorno e del reparto BAR
            for (const s of dayShifts) {
                if (addNote(s, 14.5, 20.5, 'Scongelo dolci')) break; // una sola assegnazione per giorno
            }
        }
    }

    // 2. BISTROT: due volte a settimana, con spacing minimo di 3 giorni tra le assegnazioni
    const bistrot = departments.find(d => d.nome.toUpperCase() === 'BISTROT');
    if (bistrot) {
        let assignedDays = [];

        for (let d = 0; d < 7; d++) {
            if (assignedDays.length >= 2) break;//PER ASSEGNARE IL CAMBIO OLIO 2 VOLTE A SETTIMANA

            // Spacing: se già assegnato un giorno, il prossimo deve essere almeno +3 giorni
            if (assignedDays.length > 0) {
                const lastDay = assignedDays[assignedDays.length - 1];
                if (d < lastDay + 3) continue;//finchè non sono passati 3 giorni non posso assegnare un altro cambio olio
            }

            const dayShifts = shifts.filter(s => s.dayIndex === d && s.idReparto === bistrot.idReparto);
            for (const s of dayShifts) {
                if (addNote(s, 7.5, 8.5, 'Cambio olio')) {
                    assignedDays.push(d);
                    break;
                }
            }
        }
    }
}

/**
 * saveWeeklySchedule
 * Salva su DB l'intera settimana generata.
 *
 * INPUT:
 * - data: oggetto che contiene { shifts } dove shifts è un array di turni finali
 *         (ogni turno ha start/end Date, userId, dayIndex e subshifts)
 * - weekStart: Date che rappresenta l'inizio della settimana
 *
 * LOGICA:
 * Per ciascuno dei 7 giorni:
 * 1) calcola la data del giorno
 * 2) trova o crea la schedule giornaliera (BOZZA)
 * 3) se la schedule è PUBBLICATA -> non tocca nulla (preserva quel giorno)
 * 4) se è BOZZA -> elimina i turni esistenti (prima i sottoturni per FK)
 * 5) inserisce i turni generati per quel giorno con nested create dei sottoturni
 */
async function saveWeeklySchedule(data, weekStart) {
    const { shifts } = data; // array di turni generati (con subshifts)

    // Itero i 7 giorni della settimana (0..6)
    for (let i = 0; i < 7; i++) {

        // ------------------------------------------------------------
        // Calcolo la data del giorno i: weekStart + i giorni
        // ------------------------------------------------------------
        const d = new Date(weekStart);
        d.setDate(d.getDate() + i);

        // ------------------------------------------------------------
        // 1) FIND OR CREATE  per data
        // ------------------------------------------------------------
        // Cerco una schedule per quella data; se non esiste la creo in BOZZA.
        let sched = await prisma.scheduleGiornaliera.findFirst({
            where: { data: d }
        });

        if (!sched) {
            sched = await prisma.scheduleGiornaliera.create({
                data: { data: d, stato: 'BOZZA' }
            });
        }

        // ------------------------------------------------------------
        // 2) Se la schedule è PUBBLICATA, non sovrascrivo quel giorno
        // ------------------------------------------------------------
        // Questo garantisce che una giornata già pubblicata resti invariata
        // anche se rigenero l'intera settimana.
        if (sched.stato === 'PUBBLICATA') {
            continue;
        }

        // ------------------------------------------------------------
        // 2) PULIZIA: elimino i turni esistenti del giorno (se BOZZA)
        // ------------------------------------------------------------
        // Prima recupero gli id dei turni per poter eliminare i sottoturni
        const turnsToDelete = await prisma.turno.findMany({
            where: { idSchedule: sched.idSchedule },
            select: { idTurno: true }
        });

        if (turnsToDelete.length > 0) {//se trovo dei turni da eliminare, ne elimino i sottoturni e i turni stessi
            const turnIds = turnsToDelete.map(t => t.idTurno);//recupero gli id dei turni da eliminare

            // 2a) Elimino TUTTI i sottoturni collegati ai turni del giorno
            await prisma.sottoturno.deleteMany({
                where: { idTurno: { in: turnIds } }
            });

            // 2b) Elimino i turni del giorno
            await prisma.turno.deleteMany({
                where: { idSchedule: sched.idSchedule }
            });
        }

        // ------------------------------------------------------------
        // 4) INSERIMENTO: creo i turni generati per quel giorno
        // ------------------------------------------------------------
        // Seleziono solo i turni che appartengono al dayIndex i.
        const dailyShifts = shifts.filter(s => s.dayIndex === i);

        // Per ogni turno del giorno, creo la riga "turno" e dentro creo i "sottoturni"
        // tramite nested create.
        for (const s of dailyShifts) {
            await prisma.turno.create({
                data: {
                    oraInizio: s.start,
                    oraFine: s.end,
                    idSchedule: sched.idSchedule,
                    idUtente: s.userId,

                    // Nested create dei sottoturni (LAVORO/PAUSA + reparto + note)
                    sottoturni: {
                        create: s.subshifts.map(sub => ({
                            tipo: sub.tipo,
                            oraInizio: sub.oraInizio,
                            oraFine: sub.oraFine,
                            idReparto: sub.idReparto,
                            note: sub.note
                        }))
                    }
                }
            });
        }
    }
}

