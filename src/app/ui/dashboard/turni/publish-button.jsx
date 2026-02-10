'use client';

// Importiamo l'azione server che pubblica i turni
import { publishWeeklyShifts } from '@/app/lib/action';

// Hook di React per gestire lo stato
import { useState } from 'react';

// Componente pulsante "Pubbl3ica turni"
export default function PublishButton({ responsabileId, currentWeekStart }) {

    // Messaggio temporaneo (es. "già pubblicato")
    const [message, setMessage] = useState(null);

    // Controlla se mostrare o meno il modal di conferma
    const [showConfirm, setShowConfirm] = useState(false);

    // US14 & US15: Stato per il report di validazione
    // Contiene eventuali problemi di copertura e violazioni di vincoli
    const [validationReport, setValidationReport] = useState({
        coverage: [],
        constraints: []
    });

    // Controlla se mostrare il modal con il report di validazione
    const [showValidationModal, setShowValidationModal] = useState(false);

    // Funzione che viene chiamata quando l'utente conferma la pubblicazione
    const handlePublishFn = async () => {

        // Converte la data della settimana in formato YYYY-MM-DD (stringa)
        // Serve perché la server action si aspetta una stringa in questo formato
        const year = currentWeekStart.getFullYear();
        const month = String(currentWeekStart.getMonth() + 1).padStart(2, '0');
        const day = String(currentWeekStart.getDate()).padStart(2, '0');
        const weekStartStr = `${year}-${month}-${day}`;

        // Chiamiamo l'azione server passando:
        // - l'ID del responsabile
        // - la settimana in formato stringa
        const result = await publishWeeklyShifts(responsabileId, weekStartStr);

        // Chiudiamo il modal di conferma dopo il click
        setShowConfirm(false);

        // CASO 1: Turni già pubblicati
        if (result?.status === 'already_published') {
            setMessage('questi turni sono stati già pubblicati');

            // Dopo 3 secondi il messaggio scompare
            setTimeout(() => setMessage(null), 3000);

            // CASO 2: Pubblicazione bloccata per problemi di validazione
        } else if (result?.status === 'validation_failed' || result?.status === 'understaffed') {//understaffed in questo caso è inutile perchè tutto è gestito da validation_failed

            // Salviamo nel state i problemi rilevati, sia quelli di copertura che quelli di vincoli
            setValidationReport({
                coverage: result.coverageIssues || result.issues || [],
                constraints: result.constraintIssues || []
            });

            // Mostriamo il modal con il report degli errori
            setShowValidationModal(true);

            // CASO 3: Altro errore generico
        } else if (result?.message) {
            console.error(result.message);
        }
    };

    return (
        <div className="relative flex items-center">

            {/* Messaggio di errore a sinistra del bottone */}
            {message && (
                <div className="absolute right-full mr-4 px-3 py-1 bg-yellow-100 border border-yellow-400 text-yellow-700 text-sm rounded whitespace-nowrap shadow-lg z-50">
                    {message}
                </div>
            )}

            {/* Bottone principale "Pubblica turni" */}
            <button
                onClick={() => setShowConfirm(true)}
                className="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
            >
                Pubblica turni
            </button>

            {/* MODAL DI CONFERMA */}
            {showConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm bg-black/20">
                    <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-sm">
                        <h3 className="text-lg font-medium text-gray-900 mb-4">
                            Conferma pubblicazione
                        </h3>
                        <p className="text-gray-600 mb-6">
                            Sei sicuro di voler pubblicare i turni di questa settimana?
                            Rendendoli pubblici saranno visibili a tutti i dipendenti.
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

            {/* MODAL REPORT VALIDAZIONE (US14 + US15) */}
            {showValidationModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm bg-black/20">
                    <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-2xl max-h-[85vh] flex flex-col">

                        {/* HEADER DEL MODAL */}
                        <div className="p-4 border-b">
                            <h3 className="text-lg font-bold text-red-600 flex items-center gap-2">
                                {/* Icona di allerta */}
                                <svg xmlns="http://www.w3.org/2000/svg"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    strokeWidth={1.5}
                                    stroke="currentColor"
                                    className="w-6 h-6">
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
                                    />
                                </svg>
                                Impossibile pubblicare
                            </h3>

                            <p className="text-sm text-gray-600 mt-1">
                                Sono state rilevate violazioni ai vincoli o problemi di copertura.
                                Risolvi prima di pubblicare.
                            </p>
                        </div>

                        {/* CORPO SCROLLABILE DEL MODAL */}
                        <div className="p-4 overflow-y-auto flex-1 space-y-6">

                            {/* SEZIONE 1: PROBLEMI DI COPERTURA, mi crea tutte le fasce orarie con copertura insufficiente*/}
                            {validationReport.coverage.length > 0 && (
                                <div>
                                    <h4 className="font-bold text-gray-800 mb-2 border-b pb-1">
                                        Copertura Reparti Insufficiente
                                    </h4>

                                    <ul className="space-y-3">
                                        {validationReport.coverage.map((issue, idx) => (
                                            <li
                                                key={idx}
                                                className="bg-red-50 p-3 rounded-md border border-red-100 text-sm"
                                            >
                                                <div className="font-semibold text-gray-800">
                                                    {issue.dayLabel} • {issue.start} - {issue.end}
                                                </div>

                                                <div className="text-gray-600">
                                                    Richiesti:
                                                    <span className="font-medium text-gray-900">
                                                        {issue.required}
                                                    </span>,
                                                    Assegnati:
                                                    <span className="font-medium text-red-600">
                                                        {issue.assigned}
                                                    </span>
                                                </div>

                                                <div className="text-xs text-red-500 mt-1 font-medium">
                                                    Mancano {issue.missing} dipendenti
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {/* SEZIONE 2: VIOLAZIONI VINCOLI CONTRATTUALI, mi crea tutti i turni che violano i vincoli contrattuali */}
                            {validationReport.constraints.length > 0 && (
                                <div>
                                    <h4 className="font-bold text-gray-800 mb-2 border-b pb-1">
                                        Violazioni Vincoli Contrattuali
                                    </h4>

                                    <ul className="space-y-3">
                                        {validationReport.constraints.map((issue, idx) => (
                                            <li
                                                key={idx}
                                                className="bg-orange-50 p-3 rounded-md border border-orange-100 text-sm"
                                            >
                                                <div className="flex justify-between items-start">
                                                    <span className="font-bold text-gray-900">
                                                        {issue.employeeName}
                                                    </span>


                                                </div>

                                                <div className="mt-1 text-gray-800">
                                                    {issue.message}
                                                </div>

                                                <div className="text-xs text-gray-500 mt-1">
                                                    Valore rilevato:
                                                    <span className="font-mono font-medium text-red-600">
                                                        {issue.value}
                                                    </span>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {/* Se non ci sono dettagli specifici */}
                            {validationReport.coverage.length === 0 &&
                                validationReport.constraints.length === 0 && (
                                    <p className="text-gray-500 italic">
                                        Nessun dettaglio disponibile. Errore generico.
                                    </p>
                                )}
                        </div>

                        {/* FOOTER DEL MODAL */}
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
