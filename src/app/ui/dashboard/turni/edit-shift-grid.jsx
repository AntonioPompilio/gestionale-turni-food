'use client';

import React, { useState, useTransition } from 'react';
import { format, isSameDay } from 'date-fns';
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

    const handleTimeChange = (userId, dateStr, field, value) => {
        setShifts(prev => {
            const userShifts = { ...prev[userId] };
            const dayShift = { ...(userShifts[dateStr] || { start: '', end: '' }) };

            dayShift[field] = value;

            // Se entrambi vuoti, rimuoviamo la entry per pulizia (opzionale, ma utile)
            if (!dayShift.start && !dayShift.end) {
                delete userShifts[dateStr];
            } else {
                userShifts[dateStr] = dayShift;
            }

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

    // Convert string dates back to Date objects for display formatting
    const dates = weekDates.map(d => new Date(d));

    return (
        <div className="w-full">
            <div className="flex items-center justify-between mb-4">
                <h1 className="text-2xl font-bold text-black">Modifica Turni</h1>
            </div>

            {error && (
                <div className="mb-4 p-4 text-sm text-red-700 bg-red-100 rounded-lg" role="alert">
                    {error}
                </div>
            )}

            <div className="overflow-x-auto shadow-md rounded-lg">
                <table className="w-full text-sm text-left rtl:text-right text-gray-500">
                    <thead className="text-xs text-center uppercase border-b bg-gray-50">
                        <tr>
                            <th className="px-4 py-3 border-r bg-gray-100 min-w-[200px] sticky left-0 z-10">
                                Dipendente
                            </th>
                            {dates.map((day) => (
                                <th key={day.toISOString()} className="px-2 py-2 border-r min-w-[160px] bg-gray-100 text-gray-700">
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

                                    return (
                                        <td key={`${employee.idUtente}-${dateStr}`} className="px-2 py-2 border-r text-center align-top">
                                            <div className="flex flex-col space-y-2">
                                                <div className="flex items-center justify-center space-x-1">
                                                    <span className="text-xs font-semibold text-green-700 w-6">IN</span>
                                                    <input
                                                        type="time"
                                                        value={shift.start}
                                                        onChange={(e) => handleTimeChange(employee.idUtente, dateStr, 'start', e.target.value)}
                                                        className="px-1 py-1 text-xs border border-gray-300 rounded focus:ring-blue-500 focus:border-blue-500 text-gray-900 font-medium bg-white"
                                                    />
                                                </div>
                                                <div className="flex items-center justify-center space-x-1">
                                                    <span className="text-xs font-semibold text-red-700 w-6">OUT</span>
                                                    <input
                                                        type="time"
                                                        value={shift.end}
                                                        onChange={(e) => handleTimeChange(employee.idUtente, dateStr, 'end', e.target.value)}
                                                        className="px-1 py-1 text-xs border border-gray-300 rounded focus:ring-blue-500 focus:border-blue-500 text-gray-900 font-medium bg-white"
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

            <div className="mt-4 flex justify-end space-x-2">
                <Link
                    href={`/dashboard/responsabile/${responsabileId}/turni?date=${weekStartStr}`}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                >
                    Annulla
                </Link>
                <button
                    onClick={handleSave}
                    disabled={isPending}
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50"
                >
                    {isPending ? 'Salvataggio...' : 'Conferma Modifiche'}
                </button>
            </div>
        </div >
    );
}
