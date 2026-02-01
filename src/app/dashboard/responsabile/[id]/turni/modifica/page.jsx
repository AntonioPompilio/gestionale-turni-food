import { fetchWeeklyShifts } from '@/app/lib/data';
import { startOfWeek, endOfWeek, addDays, format } from 'date-fns';
import EditShiftGrid from '@/app/ui/dashboard/turni/edit-shift-grid';

export default async function Page({ params, searchParams }) {
    const { id } = await params;
    const query = await searchParams;

    const dateParam = query?.date;
    const referenceDate = dateParam ? new Date(dateParam) : new Date();

    // weekStartsOn: 1 (Monday)
    const start = startOfWeek(referenceDate, { weekStartsOn: 1 });
    const end = endOfWeek(referenceDate, { weekStartsOn: 1 });

    const employees = await fetchWeeklyShifts(start, end);

    const weekDays = [];
    let currentDay = start;
    for (let i = 0; i < 7; i++) {
        weekDays.push(currentDay.toISOString()); // Pass strings to client component
        currentDay = addDays(currentDay, 1);
    }

    // Format start for URL params
    const weekStartStr = format(start, 'yyyy-MM-dd');

    return (
        <EditShiftGrid
            employees={employees}
            weekDates={weekDays}
            responsabileId={id}
            weekStartStr={weekStartStr}
        />
    );
}
