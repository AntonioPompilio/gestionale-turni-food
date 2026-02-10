'use client';

// Import di React e dei suoi hook:
// - useState: per gestire lo stato del componente
// - useTransition: per gestire azioni asincrone senza bloccare l'interfaccia
import React, { useState, useTransition } from 'react';

// Funzioni di utilità per le date (date-fns):
// - format: formatta una data in stringa
// - isSameDay: controlla se due date sono lo stesso giorno (non usata qui, ma importata)
// - startOfDay: imposta una data alle 00:00:00
// - isBefore: controlla se una data è precedente a un'altra
import { format, isSameDay, startOfDay, isBefore } from 'date-fns';

// Locale italiano per formattare i nomi dei giorni
import { it } from 'date-fns/locale';

// Azione server per salvare i turni settimanali
import { saveWeeklyShifts } from '@/app/lib/action';

// Componente Link di Next.js per la navigazione
import Link from 'next/link';

export default function EditShiftGrid({ employees, weekDates, responsabileId, weekStartStr }) {
    // Stato principale dei turni modificabili.
    // Struttura:
    // {
    //   userId: {
    //     "YYYY-MM-DD": { start: "HH:mm", end: "HH:mm" }
    //   }
    // }

    // Funzione che inizializza lo stato dei turni prendendo i dati dai dipendenti, per ogni dipendente viene salvato un oggetto con i turni
    const [shifts, setShifts] = useState(() => {
        const initial = {};

        // Per ogni dipendente...
        employees.forEach(emp => {
            // Creiamo un oggetto vuoto per i suoi turni
            initial[emp.idUtente] = {};

            // Per ogni turno esistente del dipendente...
            emp.turni.forEach(t => {
                // Usiamo la data di inizio turno come chiave "yyyy-MM-dd"
                const dateKey = format(new Date(t.oraInizio), 'yyyy-MM-dd');

                // Salviamo solo orario di inizio e fine in formato HH:mm
                initial[emp.idUtente][dateKey] = {
                    start: format(new Date(t.oraInizio), 'HH:mm'),
                    end: format(new Date(t.oraFine), 'HH:mm')
                };
            });
        });

        return initial;
    });

    // Hook per gestire una transizione asincrona (usato nel salvataggio dopo che ho cliccato conferma modifiche)
    const [isPending, startTransition] = useTransition();//per eseguire il salvataggio in modo asincrono, non blocca l'interfaccia utente(PER ESEGUIRE L'OPERAZIONE IN MANIERA ASINCRONA)

    // Stato per eventuali errori di validazione o salvataggio
    const [error, setError] = useState(null);//per mostrare eventuali errori

    // Stato per mostrare/nascondere il modal di "Svuota Schedule"
    const [isClearModalOpen, setIsClearModalOpen] = useState(false);//per mostrare/nascondere il modal di "Svuota Schedule"

    // Funzione chiamata quando l'utente modifica un orario (IN o OUT)
    const handleTimeChange = (userId, dateStr, field, value) => {
        setShifts(prev => {
            // Copia degli shift dell'utente 
            const userShifts = { ...prev[userId] };// i ... indicano che si copiano i turni precedenti dell'utente

            // Copia del turno del giorno specifico, oppure oggetto vuoto
            const dayShift = { ...(userShifts[dateStr] || { start: '', end: '' }) };

            // Aggiorniamo il campo (start o end)
            dayShift[field] = value;

            // Salviamo comunque il turno (anche se vuoto) per permettere cancellazioni
            userShifts[dateStr] = dayShift;

            // Ritorniamo il nuovo stato aggiornato
            return { ...prev, [userId]: userShifts };
        });

        // Se l'utente modifica qualcosa, puliamo eventuali errori precedenti
        setError(null);
    };

    // Funzione che valida tutti i turni prima del salvataggio(controlla che ogni tuno abbia inzio e fine ben impostati)
    const validateShifts = () => {
        for (const userId in shifts) {
            for (const dateStr in shifts[userId]) {
                const { start, end } = shifts[userId][dateStr];

                // Errore se uno solo dei due campi è compilato
                if ((start && !end) || (!start && end)) {
                    return `Errore: Il turno di ${dateStr} è incompleto (manca inizio o fine).`;
                }

                // Errore se l'orario di fine è uguale o precedente a quello di inizio
                if (start && end && start >= end) {
                    return `Errore: Il turno di ${dateStr} ha orario di fine precedente o uguale all'inizio.`;
                }
            }
        }
        return null; // Nessun errore
    };

    // Funzione chiamata quando l'utente clicca "Conferma Modifiche"
    const handleSave = () => {
        const validationError = validateShifts();

        if (validationError) {
            setError(validationError);
            return;
        }

        // Avviamo una transizione per il salvataggio (UI non bloccante)(salvo i turni in maniera asincrona )
        startTransition(async () => {
            const result = await saveWeeklyShifts(responsabileId, shifts, weekStartStr);

            // Se il server ritorna un messaggio di errore, lo mostriamo
            if (result?.message) {
                setError(result.message);
            }
        });
    };

    // Funzione che svuota tutti i turni NON bloccati (bozze)
    const handleClearSchedule = () => {
        const today = startOfDay(new Date()); // Data di oggi a mezzanotte
        const lockedDays = new Set(); // Giorni che NON possono essere modificati

        // 1. Blocchiamo i giorni già pubblicati
        employees.forEach(emp => {
            emp.turni.forEach(t => {
                if (t.schedule && t.schedule.stato === 'PUBBLICATA') {//se il turno è già stato pubblicato
                    lockedDays.add(format(new Date(t.oraInizio), 'yyyy-MM-dd'));//aggiungi il giorno ai giorni bloccati
                }
            });
        });

        // 2. Blocchiamo anche i giorni passati
        weekDates.forEach(d => {
            const dateObj = new Date(d);//crea un oggetto data dal giorno
            if (isBefore(startOfDay(dateObj), today)) {//se il giorno è precedente a oggi
                lockedDays.add(format(dateObj, 'yyyy-MM-dd'));//aggiungi il giorno ai giorni bloccati
            }
        });

        // 3. Svuotiamo solo i giorni NON bloccati
        setShifts(prev => {
            const newShifts = { ...prev };//copia dello stato precedente

            Object.keys(newShifts).forEach(userId => {
                const userShifts = { ...newShifts[userId] };//copia dei turni del dipendente

                Object.keys(userShifts).forEach(dateStr => {
                    if (!lockedDays.has(dateStr)) {//se il giorno non è bloccato
                        userShifts[dateStr] = { start: '', end: '' };//svuota i turni del giorno(IN SAVEWEEKLYSHIFT, CONTROLLO SE SONO VUOTI E TUTTI I TURNI VUOTI VENGONO RIMOSSI)
                    }
                });

                newShifts[userId] = userShifts;//aggiorna i turni del dipendente
            });

            return newShifts;//ritorna i turni aggiornati
        });

        // Chiudiamo il modal di conferma
        setIsClearModalOpen(false);
    };

    // Convertiamo le stringhe ISO in oggetti Date per la visualizzazione
    const dates = weekDates.map(d => new Date(d));

    // Calcoliamo i giorni in sola lettura (read-only)
    const readOnlyDays = new Set();
    const today = startOfDay(new Date());


    // Aggiungiamo i giorni passati
    weekDates.forEach(d => {
        const dateObj = new Date(d);//crea un oggetto data dal giorno
        if (isBefore(startOfDay(dateObj), today)) {//se il giorno è precedente a oggi
            readOnlyDays.add(format(dateObj, 'yyyy-MM-dd'));//aggiungi il giorno ai giorni in sola lettura
        }
    });

    return (
        <div className="w-full">
            {/* HEADER CON TITOLI E BOTTONI */}
            <div className="flex items-center justify-between mb-4">
                <h1 className="text-2xl font-bold text-black">Modifica Turni</h1>

                <div className="flex space-x-2">
                    <Link
                        href={`/dashboard/responsabile/${responsabileId}/turni?date=${weekStartStr}`}
                        className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                    >
                        Annulla
                    </Link>

                    <button
                        onClick={() => setIsClearModalOpen(true)}
                        className="px-4 py-2 text-sm font-medium text-red-600 bg-white border border-red-300 rounded-md hover:bg-red-50"
                    >
                        Svuota Schedule
                    </button>

                    <button
                        onClick={handleSave}
                        disabled={isPending}
                        className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50"
                    >
                        {isPending ? 'Salvataggio...' : 'Conferma Modifiche'}
                    </button>
                </div>
            </div>

            {/* MESSAGGIO DI ERRORE, es setto un turno irregolare o incompleto */}
            {error && (
                <div className="mb-4 p-4 text-sm text-red-700 bg-red-100 rounded-lg" role="alert">
                    {error}
                </div>
            )}

            {/* TABELLA DEI TURNI */}
            <div className="shadow-md rounded-lg">
                <table className="w-full text-sm text-left rtl:text-right text-gray-500">
                    <thead className="text-xs text-center uppercase border-b bg-gray-50">
                        <tr>
                            <th className="px-4 py-3 border-r bg-gray-100 min-w-[200px] sticky left-0 top-0 z-30">
                                Dipendente
                            </th>

                            {dates.map((day) => (
                                <th key={day.toISOString()} className="px-2 py-2 border-r min-w-[160px] bg-gray-100 text-gray-700 sticky top-0 z-20">
                                    <div className="font-bold">
                                        {format(day, 'EEEE', { locale: it })}
                                    </div>
                                    <div className="font-normal">
                                        {format(day, 'dd/MM/yyyy')}
                                    </div>
                                </th>
                            ))}
                        </tr>
                    </thead>

                    <tbody>
                        {employees.map((employee) => (
                            <tr key={employee.idUtente} className="bg-white border-b hover:bg-gray-50">
                                <td className="px-4 py-3 font-medium text-gray-900 border-r bg-gray-50 sticky left-0 z-10">
                                    {employee.cognome} {employee.nome}
                                </td>

                                {dates.map((day) => {
                                    const dateStr = format(day, 'yyyy-MM-dd');
                                    const shift = shifts[employee.idUtente]?.[dateStr] || { start: '', end: '' };

                                    const isGlobalReadOnly = readOnlyDays.has(dateStr);//se la data è in readOnlyDays allora il turno è letto comeReadOnly

                                    const absence = employee.richiesteAssenza?.find(r => {
                                        const start = new Date(r.dataInizio);
                                        const end = new Date(r.dataFine);
                                        start.setHours(0, 0, 0, 0);
                                        end.setHours(23, 59, 59, 999);

                                        const checkDay = new Date(day);

                                        return checkDay >= start && checkDay <= end;//se la data del giorno è compresa tra le date di inizio e fine della ferie allora il turno è letto comeReadOnly
                                    });

                                    const isAbsenceReadOnly = !!absence;//se esiste una richiesta di assenza allora il turno è letto comeReadOnly
                                    const isReadOnly = isGlobalReadOnly || isAbsenceReadOnly;//se esiste una richiesta di assenza o una data diReadOnly allora il turno è letto comeReadOnly

                                    if (isAbsenceReadOnly) {//se in quel giorno il dipendente è assente lo segno come assente
                                        return (
                                            <td key={`${employee.idUtente}-${dateStr}`} className="px-2 py-2 border-r text-center align-middle bg-yellow-50 border-yellow-200">
                                                <div className="flex flex-col items-center justify-center h-full">
                                                    <span className="text-xs font-bold text-yellow-700 uppercase tracking-wider">
                                                        ASSENTE
                                                    </span>
                                                </div>
                                            </td>
                                        );
                                    }
                                    //grazie a isReadOnly riesco a dare uno stile diverso ai giorni non modificabili
                                    return (
                                        <td key={`${employee.idUtente}-${dateStr}`} className={`px-2 py-2 border-r text-center align-top ${isReadOnly ? 'bg-gray-100 bg-opacity-50' : ''}`}>
                                            <div className="flex flex-col space-y-2">
                                                <div className="flex items-center justify-center space-x-1">
                                                    <span className={`text-xs font-semibold w-6 ${isReadOnly ? 'text-gray-500' : 'text-green-700'}`}>IN</span>
                                                    <input
                                                        type="time"
                                                        value={shift.start}
                                                        disabled={isReadOnly}
                                                        onChange={(e) => handleTimeChange(employee.idUtente, dateStr, 'start', e.target.value)}
                                                        className={`px-1 py-1 text-xs border rounded text-gray-900 font-medium bg-white
                                                            ${isReadOnly
                                                                ? 'border-gray-200 text-gray-500 cursor-not-allowed bg-gray-50'
                                                                : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
                                                            }`}
                                                        title={isReadOnly ? "Turno bloccato (pubblicato o passato): non modificabile" : ""}
                                                    />
                                                </div>

                                                <div className="flex items-center justify-center space-x-1">
                                                    <span className={`text-xs font-semibold w-6 ${isReadOnly ? 'text-gray-500' : 'text-red-700'}`}>OUT</span>
                                                    <input
                                                        type="time"
                                                        value={shift.end}
                                                        disabled={isReadOnly}
                                                        onChange={(e) => handleTimeChange(employee.idUtente, dateStr, 'end', e.target.value)}
                                                        className={`px-1 py-1 text-xs border rounded text-gray-900 font-medium bg-white
                                                            ${isReadOnly
                                                                ? 'border-gray-200 text-gray-500 cursor-not-allowed bg-gray-50'
                                                                : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
                                                            }`}
                                                        title={isReadOnly ? "Turno bloccato (pubblicato o passato): non modificabile" : ""}
                                                    />
                                                </div>
                                            </div>
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}

                        {employees.length === 0 && (
                            <tr>
                                <td colSpan={8} className="px-6 py-4 text-center">
                                    Nessun dipendente trovato.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* MODAL DI CONFERMA "SVUOTA SCHEDULE" */}
            {isClearModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
                    <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md mx-4">
                        <h3 className="text-lg font-bold text-gray-900 mb-2">Conferma svuotamento</h3>
                        <p className="text-gray-600 mb-6">
                            Sei sicuro di voler eliminare tutti i turni in bozza?
                            I turni pubblicati non verranno modificati.
                            Le modifiche dovranno comunque essere confermate con il tasto 'Conferma Modifiche'.
                        </p>
                        <div className="flex justify-end space-x-3">
                            <button
                                onClick={() => setIsClearModalOpen(false)}
                                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
                            >
                                Annulla
                            </button>
                            <button
                                onClick={handleClearSchedule}
                                className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700"
                            >
                                Svuota
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
