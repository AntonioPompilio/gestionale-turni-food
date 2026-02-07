import { fetchDailyShifts } from '@/app/lib/data';
import { verifySession } from '@/app/lib/session';
import DailyTimeline from '@/app/ui/dashboard/turni/daily-timeline';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';

// Pagina Next.js Server Component (async) per mostrare i turni di un singolo giorno
export default async function Page({ params }) {
    // 1) Recupera la sessione dell'utente loggato
    const session = await verifySession();

    // 2) Estrae params dalla route (es. /dashboard/responsabile/[id]/turni/[date])
    const { id, date } = await params;

    // 3) Validazione base della data:
    // converte "date" in Date e controlla che sia valida
    const dateObj = new Date(date);

    // se la data è invalida -> 404
    if (isNaN(dateObj.getTime())) {
        notFound();
    }

    // 4) Recupera i turni del giorno (lista dipendenti con i loro turni giornalieri)
    // Qui passi "date" (stringa) alla server
    const employees = await fetchDailyShifts(date);

    // 5) Render UI: titolo, link indietro, pulsante modifica e timeline
    return (
        <main className="w-full">
            <div className="flex items-center justify-between mb-6">
                <div>
                    {/* Link per tornare alla vista settimanale mantenendo la stessa data */}
                    <Link
                        href={`/dashboard/responsabile/${id}/turni?date=${date}`}
                        className="text-blue-600 hover:text-blue-800  mb-2 inline-block font-medium"
                    >
                        &larr; Torna ai Turni Settimanali
                    </Link>

                    {/* Titolo con data formattata in italiano */}
                    <h1 className="text-2xl font-bold text-gray-900 capitalize">
                        Turni di {format(dateObj, 'EEEE d MMMM yyyy', { locale: it })}
                    </h1>
                </div>

                <div className="flex gap-2">
                    {/* Pulsante per andare alla pagina di modifica dei sottoturni */}
                    <Link
                        href={`/dashboard/responsabile/${id}/turni/${date}/modifica`}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded shadow-sm transition-colors text-sm"
                    >
                        Modifica Sottoturni
                    </Link>
                </div>
            </div>

            {/* Componente che visualizza graficamente i turni della giornata */}
            <DailyTimeline date={date} employees={employees} />
        </main>
    );
}
