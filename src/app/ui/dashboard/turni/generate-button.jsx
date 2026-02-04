'use client';

import { useState } from 'react';
import { generateWeeklyShiftsAction } from '@/app/lib/action';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';

export default function GenerateButton({ weekStartStr, pendingAbsences, schedules }) {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [absenceDecisions, setAbsenceDecisions] = useState({});
    const [report, setReport] = useState(null); // { message, issues... }
    const router = useRouter();

    // Init decisions map with default 'IGNORE' or just empty
    // Requirement says "Options: Approve or Ignore"
    // We can default to 'IGNORE' (treat as available) or force choice.
    // Let's force choice or start undefined?
    // User flow: Open Modal -> List Pending Absences -> Select for each -> Confirm

    const handleOpen = () => {
        // Initialize decisions
        const initialDecisions = {};
        pendingAbsences.forEach(a => {
            initialDecisions[a.idRichiesta] = 'IGNORE'; // Default
        });
        setAbsenceDecisions(initialDecisions);
        setIsModalOpen(true);
        setReport(null);
    };

    const handleDecisionChange = (id, decision) => {
        setAbsenceDecisions(prev => ({ ...prev, [id]: decision }));
    };

    const handleGenerate = async () => {
        setIsGenerating(true);
        try {
            const result = await generateWeeklyShiftsAction(weekStartStr, absenceDecisions);
            if (result.success) {
                // Determine if there are warnings
                const hasIssues = result.report.coverageIssues.length > 0 || result.report.constraintIssues.length > 0;
                setReport({
                    type: hasIssues ? 'warning' : 'success',
                    message: hasIssues ? 'Turni generati con segnalazioni.' : 'Turni generati con successo!',
                    details: result.report
                });
                // Don't close modal immediately if we want to show report
                // Or switch modal content to Report View
                router.refresh(); // Refresh server component
            } else {
                setReport({ type: 'error', message: result.message });
            }
        } catch (e) {
            setReport({ type: 'error', message: 'Errore imprevisto.' });
        } finally {
            setIsGenerating(false);
        }
    };

    // VISIBILITY CHECKS
    const weekStart = new Date(weekStartStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // 1. Check if Week is completely in the Past
    // Week End = Start + 6 days
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    const isPastWeek = weekEnd < today;

    // 2. Check if Week is fully Published
    // We assume if ALL existing schedules found are 'PUBBLICATA', then it's published.
    // If no schedules exist, it's not published.
    // However, we want to hide if *any* significant part is published?
    // User said: "not visible for published turns".
    // If we have 7 days and all 7 are published -> Hide.
    const isPublished = schedules && schedules.length > 0 && schedules.every(s => s.stato === 'PUBBLICATA');

    if (isPastWeek || isPublished) {
        return null;
    }

    return (
        <>
            <button
                onClick={handleOpen}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700 transition"
            >
                Genera Automaticamente
            </button>

            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
                        <h2 className="text-xl font-bold mb-4 text-gray-800">
                            Generazione Automatica Turni
                        </h2>

                        {!report ? (
                            <>
                                {pendingAbsences.length > 0 && (
                                    <div className="mb-6">
                                        <p className="mb-2 text-sm text-gray-600">
                                            Ci sono richieste di assenza <strong className="text-yellow-600">IN ATTESA</strong> per questa settimana.
                                            Scegli come gestirle per la generazione:
                                        </p>
                                        <div className="space-y-3">
                                            {pendingAbsences.map(req => (
                                                <div key={req.idRichiesta} className="flex flex-col sm:flex-row sm:items-center justify-between bg-gray-50 p-3 rounded border">
                                                    <div>
                                                        <div className="font-semibold text-gray-700">{req.utente.nome} {req.utente.cognome}</div>
                                                        <div className="text-xs text-gray-500">
                                                            {format(new Date(req.dataInizio), 'dd/MM')} - {format(new Date(req.dataFine), 'dd/MM')}
                                                        </div>
                                                        {req.note && <div className="text-xs italic text-gray-400">"{req.note}"</div>}
                                                    </div>
                                                    <div className="mt-2 sm:mt-0 flex gap-2">
                                                        <button
                                                            onClick={() => handleDecisionChange(req.idRichiesta, 'APPROVE')}
                                                            className={`px-3 py-1 text-xs rounded border ${absenceDecisions[req.idRichiesta] === 'APPROVE' ? 'bg-green-100 border-green-500 text-green-700 font-bold' : 'bg-white text-gray-600'}`}
                                                        >
                                                            Approva (no turno)
                                                        </button>
                                                        <button
                                                            onClick={() => handleDecisionChange(req.idRichiesta, 'IGNORE')}
                                                            className={`px-3 py-1 text-xs rounded border ${absenceDecisions[req.idRichiesta] === 'IGNORE' ? 'bg-gray-200 border-gray-400 text-gray-800 font-bold' : 'bg-white text-gray-600'}`}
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
                            <ReportView report={report} onClose={() => setIsModalOpen(false)} />
                        )}
                    </div>
                </div>
            )}
        </>
    );
}

function ReportView({ report, onClose }) {
    const isSuccess = report.type !== 'error';
    const { message, details } = report;

    return (
        <div className="space-y-4">
            <div className={`p-4 rounded ${isSuccess ? (report.type === 'warning' ? 'bg-yellow-50 text-yellow-800' : 'bg-green-50 text-green-800') : 'bg-red-50 text-red-800'}`}>
                <h3 className="font-bold text-lg">{isSuccess ? (report.type === 'warning' ? 'Generazione Completata con Note' : 'Generazione Completata') : 'Errore'}</h3>
                <p>{message}</p>
            </div>

            {details && (
                <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
                    {/* Stats */}
                    <div className="text-sm font-semibold text-gray-600">
                        Turni creati: {details.generatedShiftsCount}
                    </div>

                    {/* Coverage Issues */}
                    {details.coverageIssues?.length > 0 && (
                        <div>
                            <h4 className="font-bold text-red-600 text-sm mb-2">Problemi di Copertura ({details.coverageIssues.length})</h4>
                            <ul className="list-disc pl-5 space-y-1 text-xs text-gray-700">
                                {details.coverageIssues.map((issue, i) => (
                                    <li key={i}>
                                        <span className="font-semibold">{issue.dayLabel} {issue.start}-{issue.end}</span>:
                                        Mancano {issue.missing} (Richiesti: {issue.required}, Assegnati: {issue.assigned})
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {/* Constraint Issues */}
                    {details.constraintIssues?.length > 0 && (
                        <div>
                            <h4 className="font-bold text-orange-600 text-sm mb-2">Violazione Vincoli ({details.constraintIssues.length})</h4>
                            <ul className="list-disc pl-5 space-y-1 text-xs text-gray-700">
                                {details.constraintIssues.map((issue, i) => (
                                    <li key={i}>
                                        <span className="font-semibold">{issue.employeeName}</span>: {issue.message} ({issue.value})
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {details.coverageIssues?.length === 0 && details.constraintIssues?.length === 0 && (
                        <p className="text-sm text-green-600 italic">Tutti i vincoli e le coperture sono rispettati.</p>
                    )}
                </div>
            )}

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
