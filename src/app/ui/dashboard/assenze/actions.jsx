'use client';

import { updateAbsenceRequestStatus } from '@/app/lib/action';
import { useTransition } from 'react';
import { clsx } from 'clsx';

export default function AbsenceActions({ id, status }) {
    const [isPending, startTransition] = useTransition();

    const handleAction = (newStatus) => {
        startTransition(async () => {
            // Non gestiamo l'errore qui per ora, assumiamo che la server action ritorni un messaggio se serve, 
            // ma per la UI semplice richiesta ci affidiamo al revalidatePath della server action.
            // Se volessimo gestire toast/feedback precisi, dovremmo usare `state` o `useEffect`.
            // Per MVP/Tutorial style, è sufficiente chiamare l'action.
            await updateAbsenceRequestStatus(id, newStatus);
        });
    };

    return (
        <div className="flex justify-end gap-2">
            <button
                onClick={() => handleAction('APPROVATA')}
                disabled={isPending || status === 'APPROVATA'}
                className={clsx(
                    "px-3 py-1 rounded text-xs font-semibold border transition-colors",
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
