// Import del client Prisma già configurato nel tuo progetto
import prisma from '@/app/lib/prisma';

// Import del componente form client-side che gestisce UI + submit (server action)
import EditForm from '@/app/ui/dashboard/reparti/edit-form';

// Icona per il pulsante "indietro"
import { ArrowLeftIcon } from '@heroicons/react/24/outline';

// Link di Next.js per navigazione senza refresh
import Link from 'next/link';

// Funzione di Next.js App Router per mostrare pagina 404
import { notFound } from 'next/navigation';

/**
 * Pagina server component (async) che:
 * - legge i parametri dinamici dalla route (id responsabile e repartoId)
 * - fa query Prisma per prendere il reparto e le fasce associate
 * - se non esiste -> 404
 * - renderizza il form di edit passandogli i dati
 */
export default async function Page({ params }) {
    /**
     * params contiene i segmenti dinamici della route.
     * Esempio route:
     * /dashboard/responsabile/[id]/reparti/[repartoId]/edit
     *
     * quindi params dovrebbe contenere:
     * - id: id del responsabile
     * - repartoId: id del reparto
     *
     * NOTA: in molti esempi Next.js si usa:
     * const { id, repartoId } = params;
     * Qui tu fai `await params;` — di solito params non è una Promise.
     * Se ti funziona ok, ma se vuoi essere "standard" rimuovi l'await.
     */
    const { id, repartoId } = await params;

    /**
     * Query DB: cerca un reparto con idReparto specifico.
     * - parseInt(repartoId): perché repartoId arriva come stringa dalla URL
     * - include: { fasce: true } -> carica anche la relazione "fasce"
     *   così hai reparto.fasce già disponibile nel form
     */
    const reparto = await prisma.reparto.findUnique({
        where: { idReparto: parseInt(repartoId) },
        include: { fasce: true }
    });

    // Se non esiste nessun reparto con quell'id, mostra pagina 404
    if (!reparto) {
        notFound();
    }

    return (
        <main>
            {/* Header pagina: freccia indietro + titolo */}
            <div className="mb-8 flex items-center gap-4">
                {/* Torna alla lista reparti del responsabile */}
                <Link
                    href={`/dashboard/responsabile/${id}/reparti`}
                    className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-600"
                >
                    {/* Icona indietro */}
                    <ArrowLeftIcon className="w-6 h-6" />
                </Link>

                <h1 className="text-2xl font-bold text-gray-800">Modifica Reparto</h1>
            </div>

            {/* Wrapper per centrare e limitare la larghezza del form */}
            <div className="max-w-4xl mx-auto">
                {/* 
                  Passi al form:
                  - reparto: dati completi (compreso fasce grazie a include)
                  - responsabileId: l'id del responsabile (usato per update/redirect/rotta)
                */}
                <EditForm reparto={reparto} responsabileId={id} />
            </div>
        </main>
    );
}
