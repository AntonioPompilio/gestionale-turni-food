'use client';

import { publishWeeklyShifts } from '@/app/lib/action';
import { useState } from 'react';

export default function PublishButton({ responsabileId, currentWeekStart }) {
    const [message, setMessage] = useState(null);
    const [showConfirm, setShowConfirm] = useState(false);

    // US14 & US15: Stato per report validazione (Copertura + Vincoli)
    const [validationReport, setValidationReport] = useState({ coverage: [], constraints: [] });
    const [showValidationModal, setShowValidationModal] = useState(false);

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
        } else if (result?.status === 'validation_failed' || result?.status === 'understaffed') {
            // US14 + US15: Blocco pubblicazione per validazione fallita
            // Supportiamo anche il vecchio status 'understaffed' per sicurezza
            setValidationReport({
                coverage: result.coverageIssues || result.issues || [],
                constraints: result.constraintIssues || []
            });
            setShowValidationModal(true);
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

            {/* US14+US15: Modal Report Validazione Unificato */}
            {showValidationModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm bg-black/20">
                    <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-2xl max-h-[85vh] flex flex-col">
                        <div className="p-4 border-b">
                            <h3 className="text-lg font-bold text-red-600 flex items-center gap-2">
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                                </svg>
                                Impossibile pubblicare
                            </h3>
                            <p className="text-sm text-gray-600 mt-1">
                                Sono state rilevate violazioni ai vincoli o problemi di copertura. Risolvi prima di pubblicare.
                            </p>
                        </div>

                        <div className="p-4 overflow-y-auto flex-1 space-y-6">

                            {/* SEZIONE 1: COPERTURA */}
                            {validationReport.coverage.length > 0 && (
                                <div>
                                    <h4 className="font-bold text-gray-800 mb-2 border-b pb-1">Copertura Reparti Insufficiente</h4>
                                    <ul className="space-y-3">
                                        {validationReport.coverage.map((issue, idx) => (
                                            <li key={idx} className="bg-red-50 p-3 rounded-md border border-red-100 text-sm">
                                                <div className="font-semibold text-gray-800">
                                                    {issue.dayLabel} • {issue.start} - {issue.end}
                                                </div>
                                                <div className="text-gray-600">
                                                    Richiesti: <span className="font-medium text-gray-900">{issue.required}</span>,
                                                    Assegnati: <span className="font-medium text-red-600">{issue.assigned}</span>
                                                </div>
                                                <div className="text-xs text-red-500 mt-1 font-medium">
                                                    Mancano {issue.missing} dipendenti
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {/* SEZIONE 2: VINCOLI DIPENDENTI (US15) */}
                            {validationReport.constraints.length > 0 && (
                                <div>
                                    <h4 className="font-bold text-gray-800 mb-2 border-b pb-1">Violazioni Vincoli Contrattuali</h4>
                                    <ul className="space-y-3">
                                        {validationReport.constraints.map((issue, idx) => (
                                            <li key={idx} className="bg-orange-50 p-3 rounded-md border border-orange-100 text-sm">
                                                <div className="flex justify-between items-start">
                                                    <span className="font-bold text-gray-900">{issue.employeeName}</span>
                                                    <span className="px-2 py-0.5 rounded text-xs font-semibold bg-red-100 text-red-700 border border-red-200">
                                                        Bloccante
                                                    </span>
                                                </div>
                                                <div className="mt-1 text-gray-800">
                                                    {issue.message}
                                                </div>
                                                <div className="text-xs text-gray-500 mt-1">
                                                    Valore rilevato: <span className="font-mono font-medium text-red-600">{issue.value}</span>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {validationReport.coverage.length === 0 && validationReport.constraints.length === 0 && (
                                <p className="text-gray-500 italic">Nessun dettaglio disponibile. Errore generico.</p>
                            )}
                        </div>

                        <div className="p-4 border-t flex justify-end">
                            <button
                                onClick={() => setShowValidationModal(false)}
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
