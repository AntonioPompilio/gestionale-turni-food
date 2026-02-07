'use client'; // Indica che questo è un Client Component (esegue logica nel browser)

import { toggleEmployeeStatus } from '@/app/lib/action'; // Server Action che attiva/disattiva il dipendente
import { useActionState, useState, useEffect } from 'react'; // Hook React
import Link from 'next/link';

// -----------------------------------------------------------------------------
// COMPONENTE: DeleteEmployeeButton
// - Riceve l'id del dipendente e il suo stato (ATTIVO/INATTIVO)
// - Mostra un bottone "Attiva/Disattiva"
// - Al click apre un popup di conferma
// - Se confermato, chiama la Server Action toggleEmployeeStatus
// -----------------------------------------------------------------------------
export function DeleteEmployeeButton({ id, status }) {
    // Stato locale per mostrare/nascondere il popup di conferma
    const [showConfirm, setShowConfirm] = useState(false); // per aprire/chiudere il popup per confermare la disattivazione

    // useActionState collega il form alla Server Action toggleEmployeeStatus
    // - bind(null, id) pre-imposta l'id del dipendente come primo argomento
    // - null è lo stato iniziale dell'azione
    const [errorMessage, formAction] = useActionState(toggleEmployeeStatus.bind(null, id), null);

    // Verifica se il dipendente è attivo
    const isAttivo = status === 'ATTIVO';

    // Testo del bottone principale (cambia in base allo stato)
    const actionLabel = isAttivo ? 'Disattiva' : 'Attiva';

    // Stile del bottone principale (rosso se attivo, verde se inattivo)
    const buttonStyle = isAttivo
        ? "rounded-md border p-2 hover:bg-gray-100 text-red-600 text-sm"
        : "rounded-md border p-2 hover:bg-gray-100 text-green-600 text-sm";

    // ------------------------------------------------------------------
    // Effetto collaterale:
    // Quando lo "status" cambia (cioè l'azione ha avuto successo),
    // chiudiamo automaticamente il modal di conferma.
    // ------------------------------------------------------------------
    useEffect(() => {
        setShowConfirm(false);
    }, [status]);

    // Funzione che apre il popup di conferma
    const handleDelete = (e) => {
        e.preventDefault();      // Evita comportamenti predefiniti del bottone
        setShowConfirm(true);    // Mostra il modal
    };

    return (
        <>
            {/* Bottone principale Attiva/Disattiva */}
            <button onClick={handleDelete} className={buttonStyle}>
                {actionLabel}
            </button>

            {/* MODAL DI CONFERMA (mostrato solo se showConfirm === true) */}
            {showConfirm && (
                // Overlay scuro che copre tutta la pagina
                <div className="fixed inset-0 bg-gray-600/50 backdrop-blur-sm overflow-y-auto h-full w-full flex items-center justify-center z-50">
                    {/* Box centrale del modal */}
                    <div className="bg-white p-5 rounded-lg shadow-xl max-w-sm mx-auto">

                        {/* Titolo del modal (cambia in base allo stato) */}
                        <h3 className="text-lg font-bold text-gray-900 mb-4">
                            {isAttivo ? 'Conferma Disattivazione' : 'Conferma Riattivazione'}
                        </h3>

                        {/* Messaggio di conferma */}
                        <p className="text-gray-600 mb-6">
                            {isAttivo
                                ? 'Sei sicuro di voler disattivare questo dipendente? '
                                : 'Sei sicuro di voler riattivare questo dipendente?'}
                        </p>

                        {/* Bottoni in basso a destra */}
                        <div className="flex justify-end gap-4">

                            {/* Bottone Annulla -> chiude il modal */}
                            <button
                                onClick={() => setShowConfirm(false)}
                                className="px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300"
                            >
                                Annulla
                            </button>

                            {/* FORM che esegue la Server Action toggleEmployeeStatus */}
                            <form action={formAction}>
                                <button
                                    type="submit"
                                    className={`px-4 py-2 rounded text-white ${isAttivo ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'}`}
                                >
                                    {actionLabel}
                                </button>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}

// -----------------------------------------------------------------------------
// COMPONENTE: UpdateEmployeeButton
// - Mostra un link alla pagina di modifica del dipendente
// -----------------------------------------------------------------------------
export function UpdateEmployeeButton({ id, managerId }) {
    return (
        <Link
            href={`/dashboard/responsabile/${managerId}/dipendenti/${id}/edit`}
            className="rounded-md border p-2 hover:bg-gray-100 text-sm"
        >
            Modifica
        </Link>
    );
}
