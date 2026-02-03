import { fetchDailyShifts, fetchDepartments } from '@/app/lib/data';
import { verifySession } from '@/app/lib/session';
import EditSubShiftTimeline from '@/app/ui/dashboard/turni/edit-sub-shift-timeline';
import { notFound /*, redirect */ } from 'next/navigation';
import Link from 'next/link';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';

// Pagina Server Component: carica dati e rende l’editor dei sottoturni per una data
export default async function Page({ params }) {
    // 1) Verifica sessione utente (server-side)
    const session = await verifySession();

    // 2) Parametri route (es. /dashboard/responsabile/[id]/turni/[date]/modifica)
    // Nota: spesso params non richiede await, ma non rompe.
    const { id, date } = await params;

    // 3) Controllo accessi:
    // - utente loggato
    // - ruolo RESPONSABILE
    // - deve essere lo stesso responsabile della pagina
    //
    // ATTENZIONE: redirect è commentato, quindi al momento la pagina NON blocca davvero.
    if (!session || session.role !== 'RESPONSABILE' || session.userId !== id) {
        // redirect('/');
    }

    // 4) Validazione base della data (se invalida -> 404)
    const dateObj = new Date(date);
    if (isNaN(dateObj.getTime())) {
        notFound();
    }

    // 5) Recupero dati:
    // - elenco dipendenti con turni e sottoturni del giorno
    const employees = await fetchDailyShifts(date);

    // - elenco reparti per la selezione (usata nella modale dell’editor)
    const departments = await fetchDepartments();

    // 6) Render UI pagina + editor
    return (
        <main className="w-full">
            <div className="flex items-center justify-between mb-6">
                <div>
                    {/* Link per tornare indietro alla vista giornaliera senza salvare */}
                    <Link
                        href={`/dashboard/responsabile/${id}/turni/${date}`}
                        className="text-gray-500 hover:text-gray-700 text-sm mb-2 inline-block"
                    >
                        &larr; Annulla e Torna
                    </Link>

                    {/* Titolo con data formattata in italiano */}
                    <h1 className="text-2xl font-bold text-gray-900 capitalize">
                        Modifica Sottoturni: {format(dateObj, 'EEEE d MMMM yyyy', { locale: it })}
                    </h1>

                    {/* Testo guida per l’utente */}
                    <p className="text-sm text-gray-500 mt-1">
                        Clicca su uno slot per iniziare la selezione, clicca su un altro per terminare e creare il sottoturno.
                    </p>
                </div>
            </div>

            {/* Client component: gestisce selezione slot, modale e salvataggi */}
            <EditSubShiftTimeline
                date={date}
                initialEmployees={employees}
                departments={departments}
                responsabileId={id}
            />
        </main>
    );
}
