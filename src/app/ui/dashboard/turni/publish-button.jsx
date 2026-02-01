'use client';

import { publishWeeklyShifts } from '@/app/lib/action';
import { useState } from 'react';

export default function PublishButton({ responsabileId, currentWeekStart }) {
    const [message, setMessage] = useState(null);
    const [showConfirm, setShowConfirm] = useState(false);

    const handlePublishFn = async () => {
        // Formatta la data come stringa YYYY-MM-DD per la server action usando l'ora locale
        // Evitiamo toISOString() perché converte in UTC e potrebbe shiftare il giorno indietro.
        const year = currentWeekStart.getFullYear();
        const month = String(currentWeekStart.getMonth() + 1).padStart(2, '0');
        const day = String(currentWeekStart.getDate()).padStart(2, '0');
        const weekStartStr = `${year}-${month}-${day}`;

        const result = await publishWeeklyShifts(responsabileId, weekStartStr);

        setShowConfirm(false); // Chiudi il modal

        if (result?.status === 'already_published') {
            setMessage('questi turni sono stati già pubblicati');
            setTimeout(() => setMessage(null), 3000); // Nascondi dopo 3 secondi
        } else if (result?.message) {
            // Gestione errore generico
            console.error(result.message);
        }
    };

    return (
        <div className="relative flex items-center">
            {message && (
                <div className="absolute right-full mr-4 px-3 py-1 bg-yellow-100 border border-yellow-400 text-yellow-700 text-sm rounded whitespace-nowrap shadow-lg z-50">
                    {message}
                </div>
            )}

            <button
                onClick={() => setShowConfirm(true)}
                className="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
            >
                Pubblica turni
            </button>

            {showConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm bg-black/20">
                    <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-sm">
                        <h3 className="text-lg font-medium text-gray-900 mb-4">
                            Conferma pubblicazione
                        </h3>
                        <p className="text-gray-600 mb-6">
                            Sei sicuro di voler pubblicare i turni di questa settimana? Rendendoli pubblici saranno visibili a tutti i dipendenti.
                        </p>
                        <div className="flex justify-end gap-3">
                            <button
                                onClick={() => setShowConfirm(false)}
                                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
                            >
                                Annulla
                            </button>
                            <button
                                onClick={handlePublishFn}
                                className="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700"
                            >
                                Conferma
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
