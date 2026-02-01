'use client';

import { publishWeeklyShifts } from '@/app/lib/action';
import { useState } from 'react';

export default function PublishButton({ responsabileId, currentWeekStart }) {
    const [message, setMessage] = useState(null);
    const [showConfirm, setShowConfirm] = useState(false);

    // US14: Stato per report copertura
    const [coverageIssues, setCoverageIssues] = useState([]);
    const [showCoverageModal, setShowCoverageModal] = useState(false);

    const handlePublishFn = async () => {
        // Formatta la data come stringa YYYY-MM-DD per la server action usando l'ora locale
        const year = currentWeekStart.getFullYear();
        const month = String(currentWeekStart.getMonth() + 1).padStart(2, '0');
        const day = String(currentWeekStart.getDate()).padStart(2, '0');
        const weekStartStr = `${year}-${month}-${day}`;

        const result = await publishWeeklyShifts(responsabileId, weekStartStr);

        setShowConfirm(false); // Chiudi il modal conferma

        if (result?.status === 'already_published') {
            setMessage('questi turni sono stati già pubblicati');
            setTimeout(() => setMessage(null), 3000);
        } else if (result?.status === 'understaffed') {
            // US14: Blocco pubblicazione per turni scoperti
            setCoverageIssues(result.issues);
            setShowCoverageModal(true);
        } else if (result?.message) {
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

            {/* Modal Conferma */}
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

            {/* US14: Modal Report Copertura */}
            {showCoverageModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm bg-black/20">
                    <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md max-h-[80vh] flex flex-col">
                        <div className="p-4 border-b">
                            <h3 className="text-lg font-bold text-red-600">
                                Impossibile pubblicare
                            </h3>
                            <p className="text-sm text-gray-600">
                                Rilevati intervalli sotto-dimensionati. Risolvi le seguenti criticità:
                            </p>
                        </div>

                        <div className="p-4 overflow-y-auto flex-1">
                            {coverageIssues.length === 0 ? (
                                <p>Nessun problema rilevato (errore imprevisto).</p>
                            ) : (
                                <ul className="space-y-3">
                                    {coverageIssues.map((issue, idx) => (
                                        <li key={idx} className="bg-red-50 p-3 rounded-md border border-red-100 text-sm">
                                            <div className="font-semibold text-gray-800">
                                                {issue.dayLabel} • {issue.start} - {issue.end}
                                            </div>
                                            <div className="text-gray-600">
                                                Richiesti: <span className="font-medium text-gray-900">{issue.required}</span>,
                                                Assegnati: <span className="font-medium text-red-600">{issue.assigned}</span>
                                            </div>
                                            <div className="text-xs text-red-500 mt-1">
                                                Mancano {issue.missing} dipendenti
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>

                        <div className="p-4 border-t flex justify-end">
                            <button
                                onClick={() => setShowCoverageModal(false)}
                                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
                            >
                                Chiudi
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
