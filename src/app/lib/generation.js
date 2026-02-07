/*FLUSSO PRINCIPALE (generateWeeklyShifts)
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
        report: {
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
                    // Overlap settimana: dataInizio <= weekEnd AND dataFine >= weekStart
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
    // - IN_ATTESA valida solo se pendingAbsenceDecisions[idRichiesta] === 'APPROVE'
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
function runGenerationAlgorithm({ employees, departments, qualifications, weekStart }) {
    // Stato interno per ogni dipendente durante la generazione:
    // - weeklyHours: ore totali assegnate in settimana
    // - workedDays: insieme dei giorni in cui ha lavorato (0..6)
    // - assignments: array di 7 giorni, ciascuno è una lista di assegnazioni slot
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
    qualifications.forEach(q => qualMap[q.nome.toUpperCase()] = q.idQualifica);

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
                while (assignedCount < specs.requiredTotal) {
                    if (candidates.length === 0) break;

                    // Se mancano qualifiche obbligatorie, prova a privilegiare chi ce le ha
                    const missingQualId = getMissingQual(specs.requiredQuals, assignedQuals);

                    // Ordina i candidati per punteggio (più alto = migliore)
                    // Nota: qui scoreCandidate prende anche "other" ma di fatto non lo usa.
                    candidates.sort((a, b) => {
                        const scoreA = scoreCandidate(a, b, dayOffset, slot, employeeState, missingQualId, dept);
                        const scoreB = scoreCandidate(b, a, dayOffset, slot, employeeState, missingQualId, dept);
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

                    // Rimuove il candidato appena usato dall’elenco per questo slot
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
// - requiredQuals: eventuali requisiti minimi di qualifiche (hardcoded per alcuni reparti)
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

    // Requisito base: personale minimo
    const reqs = { requiredTotal: fascia.personaleMinimo, requiredQuals: {} };

    // Requisiti "hardcoded" per ruoli speciali:
    // - BAR richiede almeno 1 CASSIERE (se esiste la qualifica)
    if (dept.nome.toUpperCase() === 'BAR' && qualMap['CASSIERE']) {
        reqs.requiredQuals[qualMap['CASSIERE']] = 1;
    }
    // - RISTORANTE richiede almeno 1 CHEF (se esiste la qualifica)
    if (dept.nome.toUpperCase() === 'RISTORANTE' && qualMap['CHEF']) {
        reqs.requiredQuals[qualMap['CHEF']] = 1;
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
    const s = state[emp.idUtente];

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

    // Slot già occupato in quel giorno
    if (s.assignments[day].some(a => a.slotIndex === slot)) return false;

    // Max Daily: massimo 8 ore al giorno = 16 slot da 30 minuti
    if (s.assignments[day].length >= 16) return false;

    // Max Weekly: massimo 40 ore a settimana (ogni slot vale 0.5 ore)
    if (s.weeklyHours + 0.5 > 40) return false;

    // MANDATORY REST DAY: massimo 6 giorni lavorati in settimana (altrimenti il 7° giorno è vietato)
    if (s.workedDays.size >= 6 && !s.workedDays.has(day)) {
        return false;
    }

    // NO SPLIT SHIFTS: se ha già iniziato a lavorare oggi, può essere assegnato solo a slot contiguo
    // (evita due turni separati nello stesso giorno)
    if (s.assignments[day].length > 0) {
        const lastAssigned = s.assignments[day][s.assignments[day].length - 1];
        // Poiché gli slot vengono iterati in ordine, se non è last+1 allora c’è stato “buco”
        if (slot !== lastAssigned.slotIndex + 1) {
            return false;
        }
    }

    // 11h Rest Rule (semplificata):
    // se questo slot sarebbe l'inizio del turno di oggi, controlla che tra fine turno ieri e inizio oggi ci siano >= 11h
    if (s.assignments[day].length === 0) {
        if (day > 0) {
            const yesterdayAssignments = s.assignments[day - 1];
            if (yesterdayAssignments.length > 0) {
                const lastSlotYest = Math.max(...yesterdayAssignments.map(a => a.slotIndex));
                // Fine ieri = (lastSlotYest+1)/2 (slot da 30 min, fine = inizio slot successivo)
                const finishHourYesterday = (lastSlotYest + 1) / 2;
                const startHourToday = slot / 2;
                // Riposo = ore rimaste a fine giornata + ore prima dell’inizio oggi
                const restHours = (24 - finishHourYesterday) + startHourToday;
                if (restHours < 11) return false;
            }
        }
    } else {
        // Se sta estendendo un turno contiguo, non serve verificare riposo con ieri.
        // Commenti lasciati nel codice indicano che la contiguità dovrebbe prevenire frammentazione.
    }

    return true;
}

// Calcola un punteggio per scegliere il candidato migliore per quello slot/reparto
function scoreCandidate(emp, other, day, slot, state, missingQualId, dept) {
    let score = 0;
    const s = state[emp.idUtente];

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
        if ((assigned[qid] || 0) < count) return Number(qid);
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

// Costruisce i turni (shift) a partire dallo stato a slot, applicando merge contiguo e regole minime (4h)
// e generando poi la struttura con sottoturni (segmenti) per reparto
function buildShiftsFromState(state, weekStart, departments) {
    const shiftsToSave = [];

    // Per ogni utente nello stato
    Object.keys(state).forEach(userId => {
        const userState = state[userId];
        const idUtente = Number(userId);

        // Per ogni giorno (0..6), crea i turni a partire dagli slot assegnati
        userState.assignments.forEach((daySlots, dayIndex) => {
            if (daySlots.length === 0) return;
            daySlots.sort((a, b) => a.slotIndex - b.slotIndex);

            // 1. Identify Raw Shifts: unisce slot contigui in uno stesso "raw shift"
            // Nota: unisce contigui indipendentemente dal reparto, ma traccia i segmenti reparto->reparto
            let shifts = [];
            let currentShift = null;

            daySlots.forEach((slot, idx) => {
                const prev = daySlots[idx - 1];
                const isContiguous = prev && (slot.slotIndex === prev.slotIndex + 1);

                if (isContiguous) {
                    // Estende fine turno
                    currentShift.endSlot = slot.slotIndex + 1;

                    // Gestisce i segmenti di reparto: se stesso reparto, estende; altrimenti apre un nuovo segmento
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
                    // Slot non contiguo: chiude eventuale turno precedente e ne apre uno nuovo
                    if (currentShift) shifts.push(currentShift);
                    currentShift = {
                        dayIndex,
                        startSlot: slot.slotIndex,
                        endSlot: slot.slotIndex + 1,
                        // deptId "principale" (primo segmento); i dettagli reali stanno in segments
                        deptId: slot.deptId,
                        userId: idUtente,
                        segments: [{
                            deptId: slot.deptId,
                            startSlot: slot.slotIndex,
                            endSlot: slot.slotIndex + 1
                        }]
                    };
                }
            });
            if (currentShift) shifts.push(currentShift);

            // 2. Enforce Minimum Duration (4h = 8 slot) con espansione "sicura"
            // Calcola vincoli di riposo 11h guardando ieri e domani (per evitare espansioni illegali)
            const prevDaySlots = userState.assignments[dayIndex - 1];
            let lastSlotYesterday = -999;
            if (prevDaySlots && prevDaySlots.length > 0) {
                lastSlotYesterday = Math.max(...prevDaySlots.map(s => s.slotIndex));
            }
            // Minimo slot di inizio oggi consentito dal riposo con ieri (in slot)
            // 11h = 22 slot; conversione con wrap 48 slot/giorno
            const minStartFromRest = (lastSlotYesterday !== -999) ? (lastSlotYesterday + 1 + 22 - 48) : -999;

            const nextDaySlots = userState.assignments[dayIndex + 1];
            let firstSlotTomorrow = 999;
            if (nextDaySlots && nextDaySlots.length > 0) {
                firstSlotTomorrow = Math.min(...nextDaySlots.map(s => s.slotIndex));
            }
            // Massimo slot di fine oggi consentito dal riposo con domani
            const maxEndFromRest = (firstSlotTomorrow !== 999) ? (firstSlotTomorrow + 48 - 22) : 999;

            // Per ogni turno del giorno, se dura meno di 4 ore prova ad estenderlo senza violare finestre sicure
            shifts.forEach((shift, sIdx) => {
                let duration = shift.endSlot - shift.startSlot; // in slot
                if (duration < 8) {
                    const missing = 8 - duration; // slot mancanti per arrivare a 4h
                    const dept = departments.find(d => d.idReparto === shift.deptId);
                    if (!dept) return;

                    // Limiti reparto in slot (apertura/chiusura)
                    const openTime = parseTime(dept.oraApertura);
                    const closeTime = parseTime(dept.oraChiusura);
                    const deptMin = Math.floor(openTime * 2);
                    const deptMax = Math.ceil(closeTime * 2);

                    // Turno precedente/successivo nello stesso giorno (per evitare sovrapposizioni)
                    const prevShiftSameDay = shifts[sIdx - 1];
                    const nextShiftSameDay = shifts[sIdx + 1];

                    // Safe window minima: non prima di apertura, non prima della fine del turno precedente, non prima del limite da riposo
                    const safeMin = Math.max(
                        deptMin,
                        prevShiftSameDay ? prevShiftSameDay.endSlot : -999,
                        minStartFromRest
                    );

                    // Safe window massima: non oltre chiusura, non oltre inizio turno successivo, non oltre limite da riposo verso domani
                    const safeMax = Math.min(
                        deptMax,
                        nextShiftSameDay ? nextShiftSameDay.startSlot : 999,
                        maxEndFromRest
                    );

                    // Estende alternando start/end finché possibile o finché raggiunge la durata minima
                    let added = 0;
                    while (added < missing) {
                        let changed = false;

                        // Prova ad anticipare l’inizio
                        if (shift.startSlot > safeMin) {
                            shift.startSlot--;
                            duration++;
                            added++;
                            changed = true;
                        }
                        if (added >= missing) break;

                        // Prova a posticipare la fine
                        if (shift.endSlot < safeMax) {
                            shift.endSlot++;
                            duration++;
                            added++;
                            changed = true;
                        }
                        if (!changed) break; // Non si può più estendere senza violare limiti
                    }
                }

                // Trasforma rawShift in oggetto finale (start/end Date + subshifts + meta)
                shiftsToSave.push(finalizeShift(shift, weekStart, idUtente));
            });
        });
    });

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

    // Pause Logic: se turno >= 6 ore, inserisce una pausa da 30 minuti a metà turno (midpoint in slot)
    // Nota: la pausa viene inserita "globalmente" e può spezzare un segmento
    let pauseStart = -1;
    let pauseEnd = -1;
    if (durationHours >= 6) {
        pauseStart = rawShift.startSlot + Math.floor((rawShift.endSlot - rawShift.startSlot) / 2);
        pauseEnd = pauseStart + 1; // 30 min pause
    }

    // Helper: aggiunge un sottoturno LAVORO, ma se interseca la pausa, spezza e inserisce PAUSA
    const addSub = (s, e, d) => {
        if (pauseStart !== -1 && pauseStart >= s && pauseStart < e) {
            if (pauseStart > s) subshifts.push(createSubShift('LAVORO', date, s, pauseStart, d));
            subshifts.push(createSubShift('PAUSA', date, pauseStart, pauseEnd, d));
            if (pauseEnd < e) subshifts.push(createSubShift('LAVORO', date, pauseEnd, e, d));
        } else {
            subshifts.push(createSubShift('LAVORO', date, s, e, d));
        }
    };

    // Se esistono segments (cambi reparto dentro lo stesso turno), li usa per creare sottoturni coerenti
    if (rawShift.segments && rawShift.segments.length > 0) {
        // 1. Eventuale gap prima del primo segmento (coperto usando deptId del primo segmento)
        const firstSeg = rawShift.segments[0];
        if (rawShift.startSlot < firstSeg.startSlot) {
            addSub(rawShift.startSlot, firstSeg.startSlot, firstSeg.deptId);
        }

        // 2. Aggiunge tutti i segmenti in ordine
        rawShift.segments.forEach(seg => {
            addSub(seg.startSlot, seg.endSlot, seg.deptId);
        });

        // 3. Eventuale gap dopo l’ultimo segmento (coperto usando deptId dell’ultimo segmento)
        const lastSeg = rawShift.segments[rawShift.segments.length - 1];
        if (rawShift.endSlot > lastSeg.endSlot) {
            addSub(lastSeg.endSlot, rawShift.endSlot, lastSeg.deptId);
        }
    } else {
        // Fallback: se non ci sono segmenti, crea un unico sottoturno (con eventuale pausa)
        addSub(rawShift.startSlot, rawShift.endSlot, rawShift.deptId);
    }

    // Oggetto finale "turno" (con dayIndex e idReparto per attività accessorie)
    return {
        userId,
        start,
        end,
        subshifts,
        idReparto: rawShift.deptId, // Helpful for side activities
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

    // Helper: aggiunge noteText al primo sottoturno LAVORO senza note,
    // se il turno interseca una finestra oraria [startHour, endHour] per almeno 1 ora
    const addNote = (shift, startHour, endHour, noteText) => {
        const startH = shift.start.getHours() + shift.start.getMinutes() / 60;
        const endH = shift.end.getHours() + shift.end.getMinutes() / 60;

        // Calcola overlap tra turno e finestra richiesta
        const overlapStart = Math.max(startH, startHour);
        const overlapEnd = Math.min(endH, endHour);

        // Serve almeno 1h di sovrapposizione (criterio usato qui)
        if (overlapEnd - overlapStart >= 1) {
            // Trova un sottoturno LAVORO senza note e scrive la nota
            const sub = shift.subshifts.find(s => s.tipo === 'LAVORO' && !s.note);
            if (sub) {
                sub.note = noteText;
                return true;
            }
        }
        return false;
    };

    // 1. BAR: una volta al giorno, prova ad assegnare "Scongelo dolci" ad un turno BAR che copre [14:30, 20:30]
    const bar = departments.find(d => d.nome.toUpperCase() === 'BAR');
    if (bar) {
        for (let d = 0; d < 7; d++) {
            const dayShifts = shifts.filter(s => s.dayIndex === d && s.idReparto === bar.idReparto);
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
            if (assignedDays.length >= 2) break;

            // Spacing: se già assegnato un giorno, il prossimo deve essere almeno +3 giorni
            if (assignedDays.length > 0) {
                const lastDay = assignedDays[assignedDays.length - 1];
                if (d < lastDay + 3) continue;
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

// Salva su DB l’intera settimana: per ogni giorno crea/trova la schedule e inserisce turni+sottoturni
async function saveWeeklySchedule(data, weekStart) {
    const { shifts } = data;

    // Itera i 7 giorni della settimana
    for (let i = 0; i < 7; i++) {
        // Data del giorno i
        const d = new Date(weekStart);
        d.setDate(d.getDate() + i);
        // d.setHours(0, 0, 0, 0); // Removed to prevent Local Midnight overwrite from UTC Midnight

        // 1. Upsert Schedule: tenta un upsert (con where "hack") per creare una schedule
        // Nota: qui l'upsert sembra usato come "tentativo" e poi si fa comunque find/create reale sotto.
        const schedule = await prisma.scheduleGiornaliera.upsert({
            where: {
                idSchedule: -1 // Hack if we can't use where
            },
            update: {},
            create: {
                data: d,
                stato: 'BOZZA'
            }
        }).catch(async () => {
            // In caso di errore, ignora e prosegue con find/create
            return null;
        });

        // Real find or create: cerca schedule per data; se non esiste, la crea in stato BOZZA
        let sched = await prisma.scheduleGiornaliera.findFirst({
            where: { data: d }
        });
        if (!sched) {
            sched = await prisma.scheduleGiornaliera.create({
                data: { data: d, stato: 'BOZZA' }
            });
        }

        // 2. Se la schedule è PUBBLICATA, non rigenera e non sovrascrive quel giorno
        if (sched.stato === 'PUBBLICATA') {
            continue;
        }

        // 3. Clear Shifts: elimina turni esistenti (e prima i sottoturni per vincoli FK)
        const turnsToDelete = await prisma.turno.findMany({
            where: { idSchedule: sched.idSchedule },
            select: { idTurno: true }
        });

        if (turnsToDelete.length > 0) {
            const turnIds = turnsToDelete.map(t => t.idTurno);
            // Elimina sottoturni associati
            await prisma.sottoturno.deleteMany({
                where: { idTurno: { in: turnIds } }
            });
            // Elimina turni
            await prisma.turno.deleteMany({
                where: { idSchedule: sched.idSchedule }
            });
        }

        // 4. Create Shifts: inserisce i turni del giorno i (con nested create dei sottoturni)
        const dailyShifts = shifts.filter(s => s.dayIndex === i);
        for (const s of dailyShifts) {
            await prisma.turno.create({
                data: {
                    oraInizio: s.start,
                    oraFine: s.end,
                    idSchedule: sched.idSchedule,
                    idUtente: s.userId,
                    sottoturni: {
                        create: s.subshifts.map(sub => ({
                            tipo: sub.tipo,
                            oraInizio: sub.oraInizio,
                            oraFine: sub.oraFine,
                            idReparto: sub.idReparto,
                            note: sub.note,
                        }))
                    }
                }
            });
        }
    }
}
