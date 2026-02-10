'use client';

// Import degli hook e funzioni necessarie
import { useState } from 'react'; // Hook di React per gestire lo stato
import { generateWeeklyShiftsAction } from '@/app/lib/action'; // Azione server per generare i turni
import { useRouter } from 'next/navigation'; // Serve per aggiornare la pagina (refresh)
import { format } from 'date-fns'; // Libreria per formattare le date

// Componente principale: bottone che apre una modale per generare i turni
export default function GenerateButton({ weekStartStr, pendingAbsences, schedules }) {

    // Stato che controlla se la modale è aperta o chiusa
    const [isModalOpen, setIsModalOpen] = useState(false);

    // Stato che indica se la generazione è in corso (per disabilitare pulsanti e mostrare "Generazione...")
    const [isGenerating, setIsGenerating] = useState(false);

    // Stato che memorizza le decisioni sulle assenze in attesa (APPROVE o IGNORE)
    const [absenceDecisions, setAbsenceDecisions] = useState({});

    // Stato che contiene il risultato della generazione (successo, warning o errore)
    const [report, setReport] = useState(null); // { message, issues... }

    // Router di Next.js per aggiornare i dati della pagina dopo la generazione
    const router = useRouter();

    // Funzione chiamata quando si clicca "Genera Automaticamente"
    const handleOpen = () => {
        // Inizializziamo la mappa delle decisioni sulle assenze
        const initialDecisions = {};

        // Per ogni richiesta di assenza in attesa, impostiamo di default "IGNORE"
        pendingAbsences.forEach(a => {
            initialDecisions[a.idRichiesta] = 'IGNORE'; // Default
        });

        // Salviamo le decisioni iniziali nello stato
        setAbsenceDecisions(initialDecisions);

        // Apriamo la modale
        setIsModalOpen(true);

        // Resettiamo eventuali report precedenti
        setReport(null);
    };

    // Funzione chiamata quando l'utente approva o ignora una singola assenza
    const handleDecisionChange = (id, decision) => {
        setAbsenceDecisions(prev => ({
            ...prev,           // Manteniamo tutte le altre decisioni
            [id]: decision     // Aggiorniamo solo quella modificata
        }));
    };

    // Funzione che avvia effettivamente la generazione dei turni
    const handleGenerate = async () => {
        setIsGenerating(true); // Impostiamo "in generazione"

        try {
            // Chiamiamo l'azione server passando:
            // - la settimana di partenza
            // - le decisioni sulle assenze
            const result = await generateWeeklyShiftsAction(weekStartStr, absenceDecisions);

            if (result.success) {
                // Controlliamo se ci sono problemi (copertura o vincoli)
                const hasIssues =
                    result.report.coverageIssues.length > 0 ||
                    result.report.constraintIssues.length > 0;

                // Creiamo il report da mostrare all'utente
                setReport({
                    type: hasIssues ? 'warning' : 'success',
                    message: hasIssues
                        ? 'Turni generati con segnalazioni.'
                        : 'Turni generati con successo!',
                    details: result.report
                });

                // Aggiorniamo i dati della pagina (ricarica i componenti server)(stessa cosa che avviene quando faccio revalidatePath)
                router.refresh();
            } else {
                // Caso in cui la generazione fallisce in modo previsto
                setReport({ type: 'error', message: result.message });
            }
        } catch (e) {
            // Caso di errore imprevisto (eccezione)
            setReport({ type: 'error', message: 'Errore imprevisto.' });
        } finally {
            // In ogni caso, terminiamo lo stato di "generazione in corso"
            setIsGenerating(false);
        }
    };


    // CONTROLLI DI VISIBILITÀ(per non mostrare il pulsante in date passate o date coi turni già pubblicati)

    // Convertiamo la stringa della settimana in oggetto Date
    const weekStart = new Date(weekStartStr);

    // Data di oggi (senza orario)
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Calcoliamo la fine della settimana (start + 6 giorni)
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    // La settimana è passata se la sua fine è prima di oggi
    const isPastWeek = weekEnd < today;

    // Verifichiamo se TUTTI i turni esistenti sono pubblicati
    const isPublished =
        schedules &&
        schedules.length > 0 &&
        schedules.every(s => s.stato === 'PUBBLICATA');

    // Se la settimana è passata O è già tutta pubblicata, NON mostriamo il bottone
    if (isPastWeek || isPublished) {
        return null;
    }

    // RENDER DEL COMPONENTE


    return (
        <>
            {/* Bottone principale */}
            <button
                onClick={handleOpen}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700 transition"
            >
                Genera Automaticamente
            </button>

            {/* Modale: appare solo se isModalOpen è true, fixed e inset-0 per coprire l'intera pagina e creare l'overlay scuro, backdrop-blur-sm per sfocare lo sfondo */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
                        <h2 className="text-xl font-bold mb-4 text-gray-800">
                            Generazione Automatica Turni
                        </h2>

                        {/* Se NON c'è ancora un report, mostriamo la schermata di scelta */}
                        {!report ? (
                            <>
                                {/* Se ci sono assenze in attesa, le mostriamo */}
                                {pendingAbsences.length > 0 && (
                                    <div className="mb-6">
                                        <p className="mb-2 text-sm text-gray-600">
                                            Ci sono richieste di assenza <strong className="text-yellow-600">IN ATTESA</strong> per questa settimana.
                                            Scegli come gestirle per la generazione:
                                        </p>

                                        <div className="space-y-3">
                                            {pendingAbsences.map(req => (
                                                <div
                                                    key={req.idRichiesta}
                                                    className="flex flex-col sm:flex-row sm:items-center justify-between bg-gray-50 p-3 rounded border"
                                                >
                                                    {/* Parte sinistra: info richiesta */}
                                                    <div>
                                                        <div className="font-semibold text-gray-700">
                                                            {req.utente.nome} {req.utente.cognome}
                                                        </div>
                                                        <div className="text-xs text-gray-500">
                                                            {format(new Date(req.dataInizio), 'dd/MM')} -
                                                            {format(new Date(req.dataFine), 'dd/MM')}
                                                        </div>
                                                        {req.note && (
                                                            <div className="text-xs italic text-gray-400">
                                                                "{req.note}"
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Pulsanti Approva / Ignora */}
                                                    <div className="mt-2 sm:mt-0 flex gap-2">
                                                        <button
                                                            onClick={() =>
                                                                handleDecisionChange(req.idRichiesta, 'APPROVE')
                                                            }
                                                            className={`px-3 py-1 text-xs rounded border ${absenceDecisions[req.idRichiesta] === 'APPROVE'
                                                                ? 'bg-green-100 border-green-500 text-green-700 font-bold'
                                                                : 'bg-white text-gray-600'
                                                                }`}
                                                        >
                                                            Approva (no turno)
                                                        </button>

                                                        <button
                                                            onClick={() =>
                                                                handleDecisionChange(req.idRichiesta, 'IGNORE')
                                                            }
                                                            className={`px-3 py-1 text-xs rounded border ${absenceDecisions[req.idRichiesta] === 'IGNORE'
                                                                ? 'bg-gray-200 border-gray-400 text-gray-800 font-bold'
                                                                : 'bg-white text-gray-600'
                                                                }`}
                                                        >
                                                            Ignora (disponibile)
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <p className="text-sm text-gray-500 mb-4">
                                    La generazione sovrascriverà eventuali bozze esistenti per questa settimana.
                                </p>

                                {/* Pulsanti in basso nella modale */}
                                <div className="flex justify-end gap-3 pt-4 border-t">
                                    <button
                                        onClick={() => setIsModalOpen(false)}
                                        className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded hover:bg-gray-200"
                                        disabled={isGenerating}
                                    >
                                        Annulla
                                    </button>

                                    <button
                                        onClick={handleGenerate}
                                        disabled={isGenerating}
                                        className="px-4 py-2 text-sm text-white bg-indigo-600 rounded hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2"
                                    >
                                        {isGenerating ? 'Generazione...' : 'Conferma e Genera'}
                                    </button>
                                </div>
                            </>
                        ) : (
                            // Se c'è un report, mostriamo la schermata ReportView
                            <ReportView
                                report={report}
                                onClose={() => setIsModalOpen(false)}
                            />
                        )}
                    </div>
                </div>
            )}
        </>
    );
}

// =========================
// COMPONENTE REPORT FINALE
// =========================

function ReportView({ report, onClose }) {//prende come parametri il report e la funzione onClose
    const isSuccess = report.type !== 'error';
    const { message, details } = report;//destrutturazione del report

    return (
        <div className="space-y-4">
            {/* Messaggio principale (successo, warning o errore) */}
            <div
                className={`p-4 rounded ${isSuccess
                    ? report.type === 'warning'
                        ? 'bg-yellow-50 text-yellow-800'
                        : 'bg-green-50 text-green-800'
                    : 'bg-red-50 text-red-800'
                    }`}
            >
                <h3 className="font-bold text-lg">
                    {isSuccess
                        ? report.type === 'warning'
                            ? 'Generazione Completata con Note'
                            : 'Generazione Completata'
                        : 'Errore'}
                </h3>
                <p>{message}</p>
            </div>

            {/* Se ci sono dettagli, li mostriamo */}
            {details && (
                <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
                    {/* Numero totale di turni creati */}
                    <div className="text-sm font-semibold text-gray-600">
                        Turni creati: {details.generatedShiftsCount}
                    </div>

                    {/* Problemi di copertura */}
                    {details.coverageIssues?.length > 0 && (
                        <div>
                            <h4 className="font-bold text-red-600 text-sm mb-2">
                                Problemi di Copertura ({details.coverageIssues.length})
                            </h4>
                            <ul className="list-disc pl-5 space-y-1 text-xs text-gray-700">
                                {details.coverageIssues.map((issue, i) => (
                                    <li key={i}>
                                        <span className="font-semibold">
                                            {issue.dayLabel} {issue.start}-{issue.end}
                                        </span>
                                        :
                                        Mancano {issue.missing}
                                        (Richiesti: {issue.required},
                                        Assegnati: {issue.assigned})
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {/* Violazioni dei vincoli */}
                    {details.constraintIssues?.length > 0 && (
                        <div>
                            <h4 className="font-bold text-orange-600 text-sm mb-2">
                                Violazione Vincoli ({details.constraintIssues.length})
                            </h4>
                            <ul className="list-disc pl-5 space-y-1 text-xs text-gray-700">
                                {details.constraintIssues.map((issue, i) => (
                                    <li key={i}>
                                        <span className="font-semibold">
                                            {issue.employeeName}
                                        </span>
                                        : {issue.message} ({issue.value})
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {/* Caso perfetto: nessun problema */}
                    {details.coverageIssues?.length === 0 &&
                        details.constraintIssues?.length === 0 && (
                            <p className="text-sm text-green-600 italic">
                                Tutti i vincoli e le coperture sono rispettati.
                            </p>
                        )}
                </div>
            )}

            {/* Pulsante per chiudere la modale */}
            <div className="flex justify-end pt-4 border-t">
                <button
                    onClick={onClose}
                    className="px-4 py-2 text-sm font-medium text-white bg-gray-800 rounded hover:bg-gray-900"
                >
                    Chiudi
                </button>
            </div>
        </div>
    );
}
