'use client';

import React, { useMemo } from 'react';
import { format, differenceInMinutes, addMinutes, startOfDay, isSameDay } from 'date-fns';
import { it } from 'date-fns/locale';

export default function DailyTimeline({ date, employees }) {
    // 1. Calcolo range orario dinamico
    const { startHour, endHour, slots } = useMemo(() => {
        let minTime = 24 * 60; // minuti da inizio giornata
        let maxTime = 0;

        if (employees.length === 0) {
            return { startHour: 8, endHour: 20, slots: [] }; // Default se vuoto
        }

        employees.forEach(emp => {
            emp.turni.forEach(t => {
                const s = new Date(t.oraInizio);
                const e = new Date(t.oraFine);
                const sMins = s.getHours() * 60 + s.getMinutes();
                const eMins = e.getHours() * 60 + e.getMinutes(); // 

                if (sMins < minTime) minTime = sMins;
                if (eMins > maxTime) maxTime = eMins;
            });
        });

        // Buffer: inizia all'ora "tonda" prima, finisce ora "tonda" dopo
        let startH = Math.floor(minTime / 60);
        let endH = Math.ceil(maxTime / 60);

        // Minimo sindacale visivo
        if (startH > 8) startH = 8;
        if (endH < 18) endH = 18;

        // Generazione slots 30 min
        const slotsArr = [];
        const baseDate = startOfDay(new Date(date));
        baseDate.setHours(startH, 0, 0, 0);

        const totalMinutes = (endH - startH) * 60;
        const totalSlots = totalMinutes / 30;

        for (let i = 0; i <= totalSlots; i++) {
            slotsArr.push(addMinutes(baseDate, i * 30));
        }

        return { startHour: startH, endHour: endH, slots: slotsArr };
    }, [employees, date]);


    // Helper color mapping
    const getBlockColor = (subshift) => {
        if (subshift.tipo === 'PAUSA') return 'bg-red-500 text-white';

        const deptName = subshift.reparto?.nome?.toLowerCase() || '';
        if (deptName.includes('bar')) return 'bg-green-600 text-white';
        if (deptName.includes('ristorante')) return 'bg-yellow-600 text-white';
        if (deptName.includes('bistrot')) return 'bg-blue-500 text-white';

        return 'bg-gray-400 text-white'; // Fallback
    };

    // Helper Text activity
    const getBlockLabel = (subshift) => {
        if (subshift.tipo === 'PAUSA') return 'Pausa';
        return subshift.attivita?.nome || ''; // Mostra nome attività solo se c'è spazio?
    };

    return (
        <div className="w-full bg-white rounded-lg shadow border border-gray-200">
            <div>
                <table className="w-full border-collapse">
                    <thead className="bg-gray-50">
                        <tr>
                            {/* Sticky Name Column */}
                            <th className="sticky left-0 top-0 z-30 bg-gray-100 border-b border-r border-gray-300 px-4 py-2 min-w-[200px] text-left text-sm font-semibold text-gray-700">
                                Nome
                            </th>
                            {/* Slots Header */}
                            {slots.slice(0, -1).map((slot, index) => (
                                <th key={index} className="sticky top-0 z-20 bg-gray-50 border-b border-r border-gray-200 px-1 py-2 min-w-[60px] text-xs text-gray-500 font-medium">
                                    {format(slot, 'HH:mm')}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {employees.map(emp => (
                            <tr key={emp.idUtente} className="hover:bg-gray-50">
                                <td className="sticky left-0 z-10 bg-white border-b border-r border-gray-300 px-4 py-3 font-medium text-gray-900 text-sm whitespace-nowrap">
                                    {emp.cognome} {emp.nome}
                                </td>

                                <td colSpan={slots.length - 1} className="p-0 border-b border-gray-100 relative h-12">
                                    {/* Container relativo per posizionamento assoluto dei blocchi */}
                                    <div className="relative w-full h-full">
                                        {/* Grid lines di sfondo per riferimento visivo */}
                                        <div className="absolute inset-0 flex pointer-events-none">
                                            {slots.slice(0, -1).map((_, i) => (
                                                <div key={i} className="flex-1 border-r border-gray-100 h-full"></div>
                                            ))}
                                        </div>

                                        {/* Blocchi Sottoturni */}
                                        {emp.turni.map(turno =>
                                            turno.sottoturni.map(sub => {
                                                const sDate = new Date(sub.oraInizio);
                                                const eDate = new Date(sub.oraFine);

                                                // Calcolo posizione percentuale
                                                const timelineStart = slots[0];
                                                const timelineEnd = slots[slots.length - 1];
                                                const totalDuration = differenceInMinutes(timelineEnd, timelineStart);

                                                // Offset dall'inizio timeline
                                                const startOffset = differenceInMinutes(sDate, timelineStart);
                                                // Durata blocco
                                                const duration = differenceInMinutes(eDate, sDate);

                                                // Converto in %
                                                const leftPct = (startOffset / totalDuration) * 100;
                                                const widthPct = (duration / totalDuration) * 100;

                                                // Skip se fuori range (safety check)
                                                if (leftPct < 0 && (leftPct + widthPct) <= 0) return null;
                                                if (leftPct >= 100) return null;

                                                // Clamp visuale per i bordi
                                                const style = {
                                                    left: `${Math.max(0, leftPct)}%`,
                                                    width: `${Math.min(100 - Math.max(0, leftPct), widthPct)}%`
                                                };

                                                return (
                                                    <div
                                                        key={sub.idSottoturno}
                                                        className={`absolute top-2 bottom-2 rounded-sm text-xs flex items-center justify-center overflow-hidden truncate px-1 shadow-sm ${getBlockColor(sub)}`}
                                                        style={style}
                                                        title={`${format(sDate, 'HH:mm')} - ${format(eDate, 'HH:mm')} | ${sub.tipo === 'PAUSA' ? 'Pausa' : sub.reparto?.nome}`}
                                                    >
                                                        {getBlockLabel(sub)}
                                                    </div>
                                                );
                                            })
                                        )}

                                        {/* Fallback per Turni senza sottoturni (mostra blocco grigio intero) */}
                                        {emp.turni.some(t => t.sottoturni.length === 0) && emp.turni.filter(t => t.sottoturni.length === 0).map(t => {
                                            const sDate = new Date(t.oraInizio);
                                            const eDate = new Date(t.oraFine);

                                            const timelineStart = slots[0];
                                            const timelineEnd = slots[slots.length - 1];
                                            const totalDuration = differenceInMinutes(timelineEnd, timelineStart);
                                            const startOffset = differenceInMinutes(sDate, timelineStart);
                                            const duration = differenceInMinutes(eDate, sDate);
                                            const leftPct = (startOffset / totalDuration) * 100;
                                            const widthPct = (duration / totalDuration) * 100;

                                            return (
                                                <div
                                                    key={'empty-' + t.idTurno}
                                                    className="absolute top-2 bottom-2 rounded-sm bg-gray-300 text-gray-700 text-xs flex items-center justify-center shadow-sm"
                                                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                                                >
                                                    Turno (No Dettagli)
                                                </div>
                                            );
                                        })}

                                    </div>
                                </td>
                            </tr>
                        ))}
                        {employees.length === 0 && (
                            <tr>
                                <td colSpan="100%" className="p-8 text-center text-gray-500">
                                    Nessun turno trovato per questa giornata.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Legenda */}
            <div className="p-4 border-t bg-gray-50 flex flex-wrap gap-4 text-sm text-black">
                <div className="flex items-center gap-2">
                    <span className="w-4 h-4 bg-blue-500 rounded text-center block"></span>
                    <span>Bistrot</span>
                </div>
                <div className="flex items-center gap-2">
                    <span className="w-4 h-4 bg-yellow-600 rounded block"></span>
                    <span>Ristorante</span>
                </div>
                <div className="flex items-center gap-2">
                    <span className="w-4 h-4 bg-green-600 rounded block"></span>
                    <span>Bar</span>
                </div>
                <div className="flex items-center gap-2">
                    <span className="w-4 h-4 bg-red-500 rounded block"></span>
                    <span>Pausa</span>
                </div>
                <div className="flex items-center gap-2">
                    <span className="w-4 h-4 bg-gray-300 rounded block"></span>
                    <span>Generico (Senza dettagli)</span>
                </div>
            </div>
        </div>
    );
}
