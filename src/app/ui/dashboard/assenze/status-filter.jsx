
'use client';
// importiamo i vari hook di react(questi hook ci permettono di manipolare l'url)
// useSearchParams ci permette di leggere i parametri dell'url
// usePathname ci permette di leggere il percorso dell'url
// useRouter ci permette di navigare tra le pagine
import { useSearchParams, usePathname, useRouter } from 'next/navigation';

// creiamo il componente StatusFilter
export default function StatusFilter() {
    // usiamo i vari hook di react
    const searchParams = useSearchParams();
    const pathname = usePathname();
    // replace aggiorna l'url senza ricaricare la pagina
    const { replace } = useRouter();

    // leggiamo il parametro status dell 'url(se non c'è lo impostiamo a Tutte)
    const currentFilter = searchParams.get('status') || 'Tutte';
    // creiamo la funzione handleFilterChange che ci permette di cambiare il filtro
    const handleFilterChange = (status) => {
        // creiamo un nuovo oggetto URLSearchParams(questo ci permette di manipolare l'url)
        const params = new URLSearchParams(searchParams);
        // se lo status è 'Tutte' eliminiamo il parametro status dall'url
        if (status === 'Tutte') {
            params.delete('status');
            // altrimenti impostiamo il parametro status all'url
        } else {
            params.set('status', status);
        }
        // aggiorniamo la pagina con il nuovo filtro
        replace(`${pathname}?${params.toString()}`);
    };

    // creiamo un array di filtri
    const filters = ['Tutte', 'IN_ATTESA', 'APPROVATA', 'RIFIUTATA'];

    return (
        // creiamo un div che contiene i filtri
        <div className="flex gap-2 mb-4">
            {/* mappiamo l'array di filtri */}
            {filters.map((status) => (
                // creiamo un bottone per ogni filtro
                <button
                    // key ci serve per identificare univocamente ogni bottone
                    key={status}
                    // onClick ci permette di cambiare il filtro quando clicchiamo sul bottone
                    onClick={() => handleFilterChange(status)}
                    // className ci permette di cambiare lo stile del bottone quando clicchiamo sul bottone
                    className={`
                        px-4 py-2 text-sm font-medium rounded-md border
                        // se lo status è uguale allo status corrente impostiamo lo stile del bottone
                        ${currentFilter === status
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                        }
                    `}
                >
                    {/* se lo status è 'Tutte' impostiamo il testo del bottone a 'Tutte' altrimenti impostiamo il testo del bottone allo status */}
                    {status === 'Tutte' ? 'Tutte' : status.replace('_', ' ')}
                </button>
            ))}
        </div>
    );
}
