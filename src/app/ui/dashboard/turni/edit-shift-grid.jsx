'use client';

import React, { useState, useTransition } from 'react';
import { format, isSameDay, startOfDay, isBefore } from 'date-fns';
import { it } from 'date-fns/locale';
import { saveWeeklyShifts } from '@/app/lib/action';
import Link from 'next/link';

export default function EditShiftGrid({ employees, weekDates, responsabileId, weekStartStr }) {
    // Initial State: Map employee shifts to a mutable structure
    // Structure: { userId: { 'YYYY-MM-DD': { start: 'HH:mm', end: 'HH:mm' } } }
    const [shifts, setShifts] = useState(() => {
        const initial = {};
        employees.forEach(emp => {
            initial[emp.idUtente] = {};
            emp.turni.forEach(t => {
                const dateKey = format(new Date(t.oraInizio), 'yyyy-MM-dd');
                initial[emp.idUtente][dateKey] = {
                    start: format(new Date(t.oraInizio), 'HH:mm'),
                    end: format(new Date(t.oraFine), 'HH:mm')
                };
            });
        });
        return initial;
    });

    const [isPending, startTransition] = useTransition();
    const [error, setError] = useState(null);
    const [isClearModalOpen, setIsClearModalOpen] = useState(false);

    const handleTimeChange = (userId, dateStr, field, value) => {
        setShifts(prev => {
            const userShifts = { ...prev[userId] };
            const dayShift = { ...(userShifts[dateStr] || { start: '', end: '' }) };

            dayShift[field] = value;

            // Aggiorniamo sempre lo stato, anche se vuoto, per permettere al server di capire la cancellazione
            userShifts[dateStr] = dayShift;

            return { ...prev, [userId]: userShifts };
        });
        setError(null); // Clear errors on edit
    };

    const validateShifts = () => {
        for (const userId in shifts) {
            for (const dateStr in shifts[userId]) {
                const { start, end } = shifts[userId][dateStr];
                if ((start && !end) || (!start && end)) {
                    return `Errore: Il turno di ${dateStr} è incompleto (manca inizio o fine).`;
                }
                if (start && end && start >= end) {
                    return `Errore: Il turno di ${dateStr} ha orario di fine precedente o uguale all'inizio.`;
                }
            }
        }
        return null;
    };

    const handleSave = () => {
        const validationError = validateShifts();
        if (validationError) {
            setError(validationError);
            return;
        }

        startTransition(async () => {
            const result = await saveWeeklyShifts(responsabileId, shifts, weekStartStr);
            if (result?.message) {
                setError(result.message);
            }
        });
    };

    const handleClearSchedule = () => {
        const today = startOfDay(new Date());
        const lockedDays = new Set();

        employees.forEach(emp => {
            emp.turni.forEach(t => {
                if (t.schedule && t.schedule.stato === 'PUBBLICATA') {
                    lockedDays.add(format(new Date(t.oraInizio), 'yyyy-MM-dd'));
                }
            });
        });

        weekDates.forEach(d => {
            const dateObj = new Date(d);
            if (isBefore(startOfDay(dateObj), today)) {
                lockedDays.add(format(dateObj, 'yyyy-MM-dd'));
            }
        });

        setShifts(prev => {
            const newShifts = { ...prev };
            Object.keys(newShifts).forEach(userId => {
                const userShifts = { ...newShifts[userId] };
                Object.keys(userShifts).forEach(dateStr => {
                    if (!lockedDays.has(dateStr)) {
                        userShifts[dateStr] = { start: '', end: '' };
                    }
                });
                newShifts[userId] = userShifts;
            });
            return newShifts;
        });
        setIsClearModalOpen(false);
    };

    // Convert string dates back to Date objects for display formatting
    const dates = weekDates.map(d => new Date(d));

    // Calcola i giorni read-only (Pubblicati o Passati)
    // 1. Pubblicati: se la schedule è 'PUBBLICATA'
    // 2. Passati: se la data è precedente a oggi
    const readOnlyDays = new Set();
    const today = startOfDay(new Date());

    // Aggiungi giorni pubblicati
    employees.forEach(emp => {
        emp.turni.forEach(t => {
            if (t.schedule && t.schedule.stato === 'PUBBLICATA') {
                readOnlyDays.add(format(new Date(t.oraInizio), 'yyyy-MM-dd'));
            }
        });
    });

    // Aggiungi giorni passati (iterando su weekDates che sono stringhe ISO o Date objects convertiti)
    weekDates.forEach(d => {
        const dateObj = new Date(d);
        if (isBefore(startOfDay(dateObj), today)) {
            readOnlyDays.add(format(dateObj, 'yyyy-MM-dd'));
        }
    });

    return (
        <div className="w-full">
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

            {error && (
                <div className="mb-4 p-4 text-sm text-red-700 bg-red-100 rounded-lg" role="alert">
                    {error}
                </div>
            )}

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

                                    // 1. Check Global ReadOnly (Past or Published)
                                    const isGlobalReadOnly = readOnlyDays.has(dateStr);

                                    // 2. Check Absence ReadOnly
                                    // Verify if this specific employee has an approved absence covering this day
                                    const absence = employee.richiesteAssenza?.find(r => {
                                        const start = new Date(r.dataInizio);
                                        const end = new Date(r.dataFine);
                                        start.setHours(0, 0, 0, 0); // Normalize
                                        end.setHours(23, 59, 59, 999);

                                        const checkDay = new Date(day); // day is from dates array
                                        // checkDay is usually normalized by dates.map logic (from weekDates string)
                                        // let's ensure comparison works
                                        return checkDay >= start && checkDay <= end;
                                    });

                                    const isAbsenceReadOnly = !!absence;
                                    const isReadOnly = isGlobalReadOnly || isAbsenceReadOnly;

                                    // Se ferie, priorità visiva
                                    if (isAbsenceReadOnly) {
                                        return (
                                            <td key={`${employee.idUtente}-${dateStr}`} className="px-2 py-2 border-r text-center align-middle bg-yellow-50 border-yellow-200">
                                                <div className="flex flex-col items-center justify-center h-full">
                                                    <span className="text-xs font-bold text-yellow-700 uppercase tracking-wider">
                                                        FERIE
                                                    </span>
                                                    {/* Hidden inputs to keep state consistent? Or just empty. 
                                                        If we want to ensure no data is sent, we should probably ensure state is empty or ignored.
                                                        If we just render text, the user can't change it.
                                                    */}
                                                </div>
                                            </td>
                                        );
                                    }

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



            {/* Confirmation Modal */}
            {
                isClearModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
                        <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md mx-4">
                            <h3 className="text-lg font-bold text-gray-900 mb-2">Conferma svuotamento</h3>
                            <p className="text-gray-600 mb-6">
                                Sei sicuro di voler eliminare tutti i turni in bozza? I turni pubblicati non verranno modificati.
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
                )
            }
        </div >
    );
}
