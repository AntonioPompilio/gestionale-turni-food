'use client';

// importiamo la funzione updateAbsenceRequestStatus dal file action.js
import { updateAbsenceRequestStatus } from '@/app/lib/action';
// importiamo la funzione useTransition dal file react
// hook di react che gestisce le transizioni
import { useTransition } from 'react';
// importiamo la funzione clsx dal file clsx
import { clsx } from 'clsx';

// componente che gestisce le azioni di approvazione/rifiuto delle richieste di assenza
export default function AbsenceActions({ id, status }) {
    // hook di react che gestisce le transizioni
    // isPending è un booleano che indica se è in corso una transizione
    // startTransition è una funzione che avvia una transizione
    // a differenza di useState, useTransition non blocca il rendering della pagina
    // ma permette di aggiornare lo stato in background
    const [isPending, startTransition] = useTransition();

    // funzione che gestisce l'azione di approvazione/rifiuto delle richieste di assenza
    // newStatus è il nuovo stato della richiesta di assenza
    const handleAction = (newStatus) => {
        // avvia una transizione
        startTransition(async () => {
            // Non gestiamo l'errore qui per ora, assumiamo che la server action ritorni un messaggio se serve, 
            // ma per la UI semplice richiesta ci affidiamo al revalidatePath della server action.
            // Se volessimo gestire toast/feedback precisi, dovremmo usare `state` o `useEffect`.
            // Per MVP/Tutorial style, è sufficiente chiamare l'action.

            // chiamiamo la server action updateAbsenceRequestStatus
            // id è l'id della richiesta di assenza
            // newStatus è il nuovo stato della richiesta di assenza
            await updateAbsenceRequestStatus(id, newStatus);
        });
    };

    return (
        // renderizziamo i bottoni per approvare/rifiutare le richieste di assenza
        // se è in corso una transizione, i bottoni saranno disabilitati
        // se lo stato è già approvato o rifiutato, il bottone sarà disabilitato
        // se lo stato è in attesa, il bottone sarà abilitato
        <div className="flex justify-end gap-2">
            <button
                // quando viene cliccato il bottone, viene chiamata la funzione handleAction
                // con il nuovo stato 'APPROVATA'
                onClick={() => handleAction('APPROVATA')}
                // il bottone sarà disabilitato se è in corso una transizione o se lo stato è già approvato
                disabled={isPending || status === 'APPROVATA'}
                // applichiamo delle classi css al bottone
                className={clsx(
                    // classi base del bottone
                    "px-3 py-1 rounded text-xs font-semibold border transition-colors",
                    // classi condizionali basate sullo stato
                    status === 'APPROVATA'
                        ? "bg-green-100 text-green-800 border-green-200 cursor-default opacity-60"
                        : "bg-white text-green-600 border-green-200 hover:bg-green-50"
                )}
            >
                {status === 'APPROVATA' ? 'Approvata' : 'Approva'}
            </button>
            <button
                onClick={() => handleAction('RIFIUTATA')}
                disabled={isPending || status === 'RIFIUTATA'}
                className={clsx(
                    "px-3 py-1 rounded text-xs font-semibold border transition-colors",
                    status === 'RIFIUTATA'
                        ? "bg-red-100 text-red-800 border-red-200 cursor-default opacity-60"
                        : "bg-white text-red-600 border-red-200 hover:bg-red-50"
                )}
            >
                {status === 'RIFIUTATA' ? 'Rifiutata' : 'Rifiuta'}
            </button>
            <button
                onClick={() => handleAction('IN_ATTESA')}
                disabled={isPending || status === 'IN_ATTESA'}
                className={clsx(
                    "px-3 py-1 rounded text-xs font-semibold border transition-colors",
                    status === 'IN_ATTESA'
                        ? "bg-yellow-100 text-yellow-800 border-yellow-200 cursor-default opacity-60"
                        : "bg-white text-yellow-600 border-yellow-200 hover:bg-yellow-50"
                )}
            >
                In Attesa
            </button>
        </div>
    );
}
