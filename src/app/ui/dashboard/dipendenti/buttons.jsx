'use client';

import { toggleEmployeeStatus } from '@/app/lib/action';
import { useActionState, useState, useEffect } from 'react';
import Link from 'next/link';
//passo come props l'id del dipendente e il suo stato
export function DeleteEmployeeButton({ id, status }) {
    const [showConfirm, setShowConfirm] = useState(false);//per aprire/chiudere il popup per confermare l'eliminazione

    // Passiamo null come state iniziale
    const [errorMessage, formAction] = useActionState(toggleEmployeeStatus.bind(null, id), null);

    const isAttivo = status === 'ATTIVO';
    const actionLabel = isAttivo ? 'Disattiva' : 'Attiva';
    const buttonStyle = isAttivo
        ? "rounded-md border p-2 hover:bg-gray-100 text-red-600 text-sm"
        : "rounded-md border p-2 hover:bg-gray-100 text-green-600 text-sm";

    // Chiudi il modal quando lo status cambia (successo)
    useEffect(() => {
        setShowConfirm(false);
    }, [status]);

    //la funzione handleDelete serve per aprire il popup
    const handleDelete = (e) => {
        e.preventDefault();
        setShowConfirm(true);
    };

    return (
        <>
            <button onClick={handleDelete} className={buttonStyle}>
                {actionLabel}
            </button>

            {showConfirm && (
                <div className="fixed inset-0 bg-gray-600/50 backdrop-blur-sm overflow-y-auto h-full w-full flex items-center justify-center z-50">
                    <div className="bg-white p-5 rounded-lg shadow-xl max-w-sm mx-auto">
                        <h3 className="text-lg font-bold text-gray-900 mb-4">{isAttivo ? 'Conferma Disattivazione' : 'Conferma Riattivazione'}</h3>
                        <p className="text-gray-600 mb-6">
                            {isAttivo
                                ? 'Sei sicuro di voler disattivare questo dipendente? Potrai riattivarlo in seguito.'
                                : 'Sei sicuro di voler riattivare questo dipendente?'}
                        </p>
                        <div className="flex justify-end gap-4">
                            <button
                                onClick={() => setShowConfirm(false)}
                                className="px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300"
                            >
                                Annulla
                            </button>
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
