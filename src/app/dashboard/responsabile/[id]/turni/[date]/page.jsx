import { fetchDailyShifts } from '@/app/lib/data';
import { verifySession } from '@/app/lib/session';
import DailyTimeline from '@/app/ui/dashboard/turni/daily-timeline';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';

export default async function Page({ params }) {
    const session = await verifySession();
    const { id, date } = await params;

    if (!session || session.role !== 'RESPONSABILE' || session.userId !== id) {
        // redirect('/'); 
    }

    // Basic date validation
    const dateObj = new Date(date);
    if (isNaN(dateObj.getTime())) {
        notFound();
    }

    const employees = await fetchDailyShifts(date);

    return (
        <main className="w-full">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <Link
                        href={`/dashboard/responsabile/${id}/turni?date=${date}`}
                        className="text-blue-600 hover:text-blue-800 text-sm mb-2 inline-block font-medium"
                    >
                        &larr; Torna ai Turni Settimanali
                    </Link>
                    <h1 className="text-2xl font-bold text-gray-900 capitalize">
                        Turni di {format(dateObj, 'EEEE d MMMM yyyy', { locale: it })}
                    </h1>
                </div>
                <div className="flex gap-2">
                    <Link
                        href={`/dashboard/responsabile/${id}/turni/${date}/modifica`}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded shadow-sm transition-colors text-sm"
                    >
                        Modifica Sottoturni
                    </Link>
                </div>
            </div>

            <DailyTimeline date={date} employees={employees} />
        </main>
    );
}
