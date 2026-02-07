import prisma from '@/app/lib/prisma'; // Client Prisma per interrogare il database
import RepartoCard from '@/app/ui/dashboard/reparti/reparto-card'; // Componente UI che mostra una singola card di un reparto

export default async function Page({ params }) {
    // Estrae l'id del responsabile dai parametri dell'URL (route dinamica)
    const { id } = await params;

    // Recupera tutti i reparti dal database
    // include: { fasce: true } -> carica anche le "fasce" (relazione) associate a ciascun reparto
    const reparti = await prisma.reparto.findMany({
        include: {
            fasce: true,
        },
    });

    return (
        <main>
            {/* Intestazione della pagina */}
            <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl md:text-2xl font-bold text-gray-800">
                    Gestione Reparti
                </h2>
            </div>

            {/* Griglia responsive che conterrà le card dei reparti */}
            <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {reparti.map((reparto) => (
                    // Per ogni reparto recuperato dal DB, renderizza una RepartoCard
                    // - key: necessaria a React per identificare univocamente gli elementi nella lista
                    // - reparto: passa i dati del singolo reparto al componente
                    // - responsabileId: passa l'id del responsabile (preso dai params)
                    <RepartoCard key={reparto.idReparto} reparto={reparto} responsabileId={id} />
                ))}
            </div>
        </main>
    );
}
