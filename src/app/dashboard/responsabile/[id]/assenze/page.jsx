
import { fetchFutureAbsenceRequests, fetchPastAbsenceRequests } from '@/app/lib/data';
import AbsenceTable from '@/app/ui/dashboard/assenze/table';
import StatusFilter from '@/app/ui/dashboard/assenze/status-filter';
import { verifySession } from '@/app/lib/session';

export const metadata = {
    title: 'Richieste Assenza | Gestionale Turni',
};

export default async function Page({ params, searchParams }) {
    // 1. Verify User Session & Role
    const session = await verifySession();
    const { id } = await params;

    // Security check
    if (!session || session.role !== 'RESPONSABILE' || session.userId !== id) {
        // redirect('/'); 
    }

    // 2. Get Filter from URL
    const sp = await searchParams;
    const statusFilter = sp?.status || 'Tutte';

    // 3. Fetch Data (Future & Past)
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
