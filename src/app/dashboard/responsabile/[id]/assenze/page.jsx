// importiamo le funzioni fetchFutureAbsenceRequests e fetchPastAbsenceRequests
import { fetchFutureAbsenceRequests, fetchPastAbsenceRequests } from '@/app/lib/data';
// importiamo il componente AbsenceTable che ci permette di visualizzare le richieste di assenza
import AbsenceTable from '@/app/ui/dashboard/assenze/table';
// importiamo il componente StatusFilter che ci permette di filtrare le richieste di assenza
import StatusFilter from '@/app/ui/dashboard/assenze/status-filter';
// importiamo la funzione verifySession che ci permette di verificare la sessione
import { verifySession } from '@/app/lib/session';

// definiamo il titolo della pagina
export const metadata = {
    title: 'Richieste Assenza | Gestionale Turni',
};

export default async function Page({ params, searchParams }) {
    // 1. Verifica sessione e ruoli
    const session = await verifySession();
    const { id } = await params;

    // Controllo sessione e ruoli
    if (!session || session.role !== 'RESPONSABILE' || session.userId !== id) {
        // redirect('/'); 
    }

    // 2. Recupero filtro
    const sp = await searchParams;
    const statusFilter = sp?.status || 'Tutte';

    // 3. Recupero richieste
    // fetchFutureAbsenceRequests e fetchPastAbsenceRequests sono funzioni asincrone che recupero le richieste di assenza future e passate
    // Promise.all permette di eseguire le due chiamate in parallelo
    const [futureRequests, pastRequests] = await Promise.all([
        fetchFutureAbsenceRequests(statusFilter),
        fetchPastAbsenceRequests()
    ]);

    return (
        <main className="w-full">
            <h1 className="text-2xl font-bold text-gray-900 mb-8">
                Richieste Assenza
            </h1>

            {/* SEZIONE 1: FUTURE (Filtrabili, Actionable) */}
            <section className="mb-12">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-semibold text-gray-800">
                        Prossime Assenze
                        <span className="ml-2 text-sm font-normal text-gray-500">
                            (Dal {new Date().toLocaleDateString('it-IT')})
                        </span>
                    </h2>
                </div>

                {/* Filtri solo per sezione Future */}
                <div className="mb-4">
                    <StatusFilter />
                </div>

                <AbsenceTable requests={futureRequests} showActions={true} />
            </section>

            {/* SEZIONE 2: PASSATE (Storico, Read-only) */}
            <section>
                <h2 className="text-xl font-semibold text-gray-800 mb-4 border-t pt-8">
                    Storico Assenze
                </h2>
                <AbsenceTable requests={pastRequests} showActions={false} />
            </section>
        </main>
    );
}
