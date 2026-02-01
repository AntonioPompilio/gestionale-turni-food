import prisma from './prisma';

/**
 * Verifies global coverage for a given week.
 * Breaks down the week into 30-minute slots and checks if assigned staff >= required staff.
 * 
 * @param {string|Date} weekStartStr - Start of the week (Monday).
 * @returns {Promise<Array>} - List of uncovered slots (or empty array if all covered).
 */
export async function verifyGlobalCoverage(weekStartStr) {
    const weekStart = new Date(weekStartStr);

    // 1. Fetch all Department Requirements (FasciaReparto)
    // We assume these don't change often, but we fetch them fresh.
    const allReparti = await prisma.reparto.findMany({
        where: { stato: 'ATTIVO' },
        include: { fasce: true }
    });

    // 2. Fetch all Shifts (Turni) for the target week
    // Same logic as publish: range query with buffer
    const startRange = new Date(weekStart);
    startRange.setHours(startRange.getHours() - 6);

    const endRange = new Date(weekStart);
    endRange.setDate(endRange.getDate() + 7);
    endRange.setHours(endRange.getHours() - 6);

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

    // Flatten turns for easier processing
    // We need exact start/end times for each turn
    let allTurni = [];
    schedules.forEach(s => {
        if (s.turni) allTurni.push(...s.turni);
    });

    const issues = [];

    // 3. Iterate over the week (7 days)
    for (let dayIndex = 0; dayIndex < 7; dayIndex++) {
        const currentDay = new Date(weekStart);
        currentDay.setDate(currentDay.getDate() + dayIndex);
        currentDay.setHours(0, 0, 0, 0);

        // Determine Period: LUN_GIO or VEN_DOM
        // JS getDay(): 0=Sun, 1=Mon, ..., 6=Sat
        const dayOfWeek = currentDay.getDay();
        // Requirements logic:
        // Mon(1), Tue(2), Wed(3), Thu(4) -> LUN_GIO
        // Fri(5), Sat(6), Sun(0) -> VEN_DOM
        const period = (dayOfWeek >= 1 && dayOfWeek <= 4) ? 'LUN_GIO' : 'VEN_DOM';

        // 4. Iterate over 30-min slots (00:00 to 23:30)
        // We act on "hours" float for easier comparison (e.g. 9.5 = 09:30)
        // Start from 0 to 24 with step 0.5
        for (let time = 0; time < 24; time += 0.5) {
            const slotStartHour = time;
            const slotEndHour = time + 0.5;

            // 4a. Calculate Required Staff
            let required = 0;

            for (const r of allReparti) {
                // Find applicable fascia for this department, period, and time
                const fascia = r.fasce.find(f => {
                    if (f.periodo !== period) return false;

                    const [hStart, mStart] = f.oraInizio.split(':').map(Number);
                    const [hEnd, mEnd] = f.oraFine.split(':').map(Number);

                    const fStart = hStart + mStart / 60;
                    const fEnd = hEnd + mEnd / 60;

                    // Overlap logic:
                    // Slot is essentially a point interval [time, time+0.5)
                    // Requirement applies if the slot is WITHIN the fascia.
                    // Strict strict overlap? 
                    // Usually: if fascia covers this slot.
                    // i.e. fasciaStart <= slotStart && fasciaEnd >= slotEnd
                    return fStart <= slotStartHour && fEnd >= slotEndHour;
                });

                if (fascia) {
                    required += fascia.personaleMinimo;
                }
            }

            // If no requirement defined for this time (e.g. night), skip check
            if (required === 0) continue;

            // 4b. Calculate Assigned Staff
            // Count turns active in this slot
            // Turno matches if turnoStart <= slotStart AND turnoEnd >= slotEnd (fully covering or overlapping?)
            // Requirement says: "turnoStart < slotEnd e slotStart < turnoEnd" (Any overlap)
            // But usually for coverage, the person must be there for the whole slot?
            // "Uno slot temporale è coperto se esiste almeno un turno che si sovrappone allo slot." -> Requisiti.
            // Let's stick to the requirement: Overlap > 0 is enough?
            // "personale assegnato totale, come numero di dipendenti che hanno un turno che copre lo slot"
            // Usually means they are present during that slot.
            // Let's use strict containment for robust coverage? "turnoStart <= slotStart && turnoEnd >= slotEnd"
            // Or midpoint check?
            // Let's use standard overlap: start < end && end > start.

            // Need to construct full Date timestamps for the slot to compare with Turno timestamps
            const slotStartTimestamp = new Date(currentDay);
            slotStartTimestamp.setHours(Math.floor(slotStartHour), (slotStartHour % 1) * 60, 0, 0);

            const slotEndTimestamp = new Date(currentDay);
            slotEndTimestamp.setHours(Math.floor(slotEndHour), (slotEndHour % 1) * 60, 0, 0);

            let assigned = 0;
            for (const t of allTurni) {
                // t.oraInizio and t.oraFine are Dates
                if (t.oraInizio < slotEndTimestamp && t.oraFine > slotStartTimestamp) {
                    assigned++;
                }
            }

            // 4c. Compare
            if (assigned < required) {
                // Add to issues
                // Format nicely
                const startStr = `${String(Math.floor(slotStartHour)).padStart(2, '0')}:${String((slotStartHour % 1) * 60).padStart(2, '0')}`;
                const endStr = `${String(Math.floor(slotEndHour)).padStart(2, '0')}:${String((slotEndHour % 1) * 60).padStart(2, '0')}`;

                issues.push({
                    day: currentDay.toISOString(), // useful for sort/group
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

    return issues;
}
