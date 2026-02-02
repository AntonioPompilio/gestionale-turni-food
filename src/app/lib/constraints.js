
import prisma from './prisma';

/**
 * Verifies employee constraints for a given week.
 * Constraints checked:
 * 1. Max 40 hours per week per employee.
 * 2. Min 11 hours rest between consecutive shifts.
 * 3. At least 1 day off (24h) in the week (at least one day with 0 shifts).
 *
 * @param {string} weekStartStr - ISO string of the week start (Monday).
 * @returns {Promise<Array>} - List of constraint violations.
 */
export async function verifyConstraints(weekStartStr) {
    const weekStart = new Date(weekStartStr);

    // Define range (Monday 00:00 to Sunday 23:59 approx, similar to coverage.js logic)
    // Using buffer to handle timezone offsets if needed, assuming the same logic as coverage.js
    const startRange = new Date(weekStart);
    startRange.setHours(startRange.getHours() - 6);

    const endRange = new Date(weekStart);
    endRange.setDate(endRange.getDate() + 7);
    endRange.setHours(endRange.getHours() - 6);

    // Fetch schedules with turns and user details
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
    const employeeShifts = {}; // Map: userId -> { user: Obj, shifts: [] }

    // 1. Group shifts by employee
    schedules.forEach(schedule => {
        // We need the date of the schedule to verify the "1 day off" constraint properly
        // Note: schedule.data is a Date object representing the day
        if (schedule.turni) {
            schedule.turni.forEach(turno => {
                if (!employeeShifts[turno.idUtente]) {
                    employeeShifts[turno.idUtente] = {
                        user: turno.utente,
                        shifts: [],
                        workedDays: new Set()
                    };
                }
                employeeShifts[turno.idUtente].shifts.push({
                    start: new Date(turno.oraInizio),
                    end: new Date(turno.oraFine),
                    dayTime: schedule.data.getTime() // For day off check
                });

                // Track worked days (using schedule date to identify distinct days)
                // Assuming one schedule per day
                employeeShifts[turno.idUtente].workedDays.add(schedule.data.toISOString().split('T')[0]);
            });
        }
    });

    // 2. Check constraints for each employee
    for (const userId in employeeShifts) {
        const { user, shifts, workedDays } = employeeShifts[userId];
        const fullName = `${user.nome} ${user.cognome}`;

        // --- Constraint 1: Max 40 hours ---
        let totalMs = 0;
        shifts.forEach(s => {
            totalMs += (s.end - s.start);
        });
        const totalHours = totalMs / (1000 * 60 * 60);

        if (totalHours > 40) {
            issues.push({
                type: 'max_hours',
                employeeName: fullName,
                message: `Supera le 40 ore settimanali`,
                value: `${totalHours.toFixed(1)} ore`
            });
        }

        // --- Constraint 2: Min 11 hours rest ---
        // Sort shifts chronologically
        shifts.sort((a, b) => a.start - b.start);

        for (let i = 0; i < shifts.length - 1; i++) {
            const currentEnd = shifts[i].end;
            const nextStart = shifts[i + 1].start;

            const diffMs = nextStart - currentEnd;
            const diffHours = diffMs / (1000 * 60 * 60);

            if (diffHours < 11) {
                issues.push({
                    type: 'rest_time',
                    employeeName: fullName,
                    message: `Riposo inferiore a 11 ore tra due turni`,
                    value: `${diffHours.toFixed(1)} ore`
                });
            }
        }

        // --- Constraint 3: At least 1 day off ---
        // Requirement: "nella settimana (lun–dom) deve esistere almeno un giorno in cui non risulta assegnato alcun turno"
        // This means workedDays.size should be < 7.
        // Identify the 7 days of the week explicitly? 
        // If we found shifts on 7 distinct days, it's a violation.
        if (workedDays.size >= 7) {
            issues.push({
                type: 'day_off',
                employeeName: fullName,
                message: `Nessun giorno di riposo nella settimana`,
                value: `7 giorni su 7`
            });
        }
    }

    return issues;
}
