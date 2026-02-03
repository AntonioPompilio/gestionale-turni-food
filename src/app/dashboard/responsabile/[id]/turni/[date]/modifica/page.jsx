import { fetchDailyShifts, fetchDepartments } from '@/app/lib/data';
import { verifySession } from '@/app/lib/session';
import EditSubShiftTimeline from '@/app/ui/dashboard/turni/edit-sub-shift-timeline';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';

export default async function Page({ params }) {
    const session = await verifySession();
    const { id, date } = await params;

    if (!session || session.role !== 'RESPONSABILE' || session.userId !== id) {
        // redirect('/'); 
    }

    const dateObj = new Date(date);
    if (isNaN(dateObj.getTime())) {
        notFound();
    }

    const employees = await fetchDailyShifts(date);
    const departments = await fetchDepartments();

    return (
        <main className="w-full">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <Link
                        href={`/dashboard/responsabile/${id}/turni/${date}`}
                        className="text-gray-500 hover:text-gray-700 text-sm mb-2 inline-block"
                    >
                        &larr; Annulla e Torna
                    </Link>
                    <h1 className="text-2xl font-bold text-gray-900 capitalize">
                        Modifica Sottoturni: {format(dateObj, 'EEEE d MMMM yyyy', { locale: it })}
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Clicca su uno slot per iniziare la selezione, clicca su un altro per terminare e creare il sottoturno.
                    </p>
                </div>
            </div>

            <EditSubShiftTimeline
                date={date}
                initialEmployees={employees}
                departments={departments}
                responsabileId={id}
            />
        </main>
    );
}
