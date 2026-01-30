'use client';

import { deleteEmployee } from '@/app/lib/action';
import { useActionState, useState } from 'react';
import Link from 'next/link';
//passo come props l'id del dipendente da eliminare
export function DeleteEmployeeButton({ id }) {
    const [showConfirm, setShowConfirm] = useState(false);//per aprire/chiudere il popup per confermare l'eliminazione
    const [errorMessage, formAction] = useActionState(deleteEmployee.bind(null, id), undefined);//serve per collegare la server action al form
    //la funzione handleDelete serve per aprire il popup
    const handleDelete = (e) => {
        e.preventDefault();
        setShowConfirm(true);
    };

    // const confirmDelete = () => {
    //     // We submit the form programmatically or just call the action if using useActionState
    //     // Since useActionState wraps a form action, we need a way to trigger it.
    //     // However, binding id to deleteEmployee works.
    //     // The issue is triggering the "form action" from inside the modal.
    //     // We can use a hidden form and requestSubmit, or just use a form inside the modal.

    //     // Simplest approach: The modal contains the actual form button.
    // };

    return (
        <>
            <button onClick={handleDelete} className="rounded-md border p-2 hover:bg-gray-100 text-red-600 text-sm">
                Elimina
            </button>

            {showConfirm && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full flex items-center justify-center z-50">
                    <div className="bg-white p-5 rounded-lg shadow-xl max-w-sm mx-auto">
                        <h3 className="text-lg font-bold text-gray-900 mb-4">Conferma Eliminazione</h3>
                        <p className="text-gray-600 mb-6">Sei sicuro di voler eliminare questo dipendente? </p>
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
                                    className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
                                >
                                    Elimina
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
