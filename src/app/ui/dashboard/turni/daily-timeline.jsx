'use client';

import React, { useMemo } from 'react';
import { format, differenceInMinutes, addMinutes, startOfDay } from 'date-fns';
// NOTA: importi it e isSameDay ma in questo file non li usi.
// Puoi rimuoverli se vuoi.
// import { it } from 'date-fns/locale';
// import { isSameDay } from 'date-fns';

export default function DailyTimeline({ date, employees }) {
    // ---------------------------------------------------------------------
    // 1) Calcolo range orario dinamico + slots ogni 30 minuti
    // - minTime/maxTime vengono calcolati in minuti (0..1440)
    // - startH/endH vengono arrotondati a ore intere
    // - poi si genera slotsArr: Date ogni 30 minuti
    // ---------------------------------------------------------------------
    const { startHour, endHour, slots } = useMemo(() => {
        let minTime = 24 * 60; // minuti da inizio giornata (default: valore alto)
        let maxTime = 0;       // minuti (default: valore basso)

        // Se non ci sono dipendenti/turni, ritorna range “di default”
        if (employees.length === 0) {
            return { startHour: 8, endHour: 20, slots: [] };
        }

        // Trova l'ora più precoce e più tardiva tra tutti i turni
        employees.forEach(emp => {
            emp.turni.forEach(t => {
                const s = new Date(t.oraInizio);
                const e = new Date(t.oraFine);

                const sMins = s.getHours() * 60 + s.getMinutes();
                const eMins = e.getHours() * 60 + e.getMinutes();

                if (sMins < minTime) minTime = sMins;
                if (eMins > maxTime) maxTime = eMins;
            });
        });

        // Arrotonda: inizio all'ora intera precedente, fine all'ora intera successiva
        let startH = Math.floor(minTime / 60);
        let endH = Math.ceil(maxTime / 60);

        // “Minimo sindacale visivo”: comunque mostra almeno 8–18
        if (startH > 8) startH = 8;
        if (endH < 18) endH = 18;

        // Genera slots da 30 minuti
        const slotsArr = [];

        // baseDate = mezzanotte del giorno (date)
        const baseDate = startOfDay(new Date(date));
        // imposta ora inizio timeline
        baseDate.setHours(startH, 0, 0, 0);

        const totalMinutes = (endH - startH) * 60;
        const totalSlots = totalMinutes / 30;

        // <= per includere anche l'ultimo “tick” (serve per calcolo % e per timelineEnd)
        for (let i = 0; i <= totalSlots; i++) {
            slotsArr.push(addMinutes(baseDate, i * 30));
        }

        return { startHour: startH, endHour: endH, slots: slotsArr };
    }, [employees, date]);

    // ---------------------------------------------------------------------
    // 2) Helper: colore blocchi sottoturni
    // - PAUSA = rosso
    // - LAVORO: colore in base al nome reparto (bar/ristorante/bistrot)
    // ---------------------------------------------------------------------
    const getBlockColor = (subshift) => {
        if (subshift.tipo === 'PAUSA') return 'bg-red-500 text-white';

        const deptName = subshift.reparto?.nome?.toLowerCase() || '';
        if (deptName.includes('bar')) return 'bg-green-600 text-white';
        if (deptName.includes('ristorante')) return 'bg-yellow-600 text-white';
        if (deptName.includes('bistrot')) return 'bg-blue-500 text-white';

        return 'bg-gray-400 text-white';
    };

    // ---------------------------------------------------------------------
    // 3) Helper: label del blocco
    // - PAUSA => "Pausa"
    // - LAVORO => nome attività (se presente), altrimenti stringa vuota
    // ---------------------------------------------------------------------
    const getBlockLabel = (subshift) => {
        if (subshift.tipo === 'PAUSA') return 'Pausa';
        return subshift.note || subshift.reparto?.nome || '';
    };

    return (
        <div className="w-full bg-white rounded-lg shadow border border-gray-200">
            <div>
                <table className="w-full border-collapse">
                    <thead className="bg-gray-50">
                        <tr>
                            {/* Colonna sticky con nome dipendente */}
                            <th className="sticky left-0 top-0 z-30 bg-gray-100 border-b border-r border-gray-300 px-4 py-2 min-w-[200px] text-left text-sm font-semibold text-gray-700">
                                Nome
                            </th>

                            {/* Intestazione slot orari (non includi l’ultimo slot perché è il boundary finale) */}
                            {slots.slice(0, -1).map((slot, index) => (
                                <th
                                    key={index}
                                    className="sticky top-0 z-20 bg-gray-50 border-b border-r border-gray-200 px-1 py-2 min-w-[60px] text-xs text-gray-500 font-medium"
                                >
                                    {format(slot, 'HH:mm')}
                                </th>
                            ))}
                        </tr>
                    </thead>

                    <tbody>
                        {employees.map(emp => (
                            <tr key={emp.idUtente} className="hover:bg-gray-50">
                                {/* Nome dipendente sticky */}
                                <td className="sticky left-0 z-10 bg-white border-b border-r border-gray-300 px-4 py-3 font-medium text-gray-900 text-sm whitespace-nowrap">
                                    {emp.cognome} {emp.nome}
                                </td>

                                {/* Cella unica che contiene tutta la “timeline” (posizionamento assoluto) */}
                                <td colSpan={slots.length - 1} className="p-0 border-b border-gray-100 relative h-12">
                                    <div className="relative w-full h-full">
                                        {/* Linee verticali di sfondo (griglia) solo come riferimento visivo */}
                                        <div className="absolute inset-0 flex pointer-events-none">
                                            {slots.slice(0, -1).map((_, i) => (
                                                <div key={i} className="flex-1 border-r border-gray-100 h-full"></div>
                                            ))}
                                        </div>

                                        {/* -----------------------------------------------------------
                                           4) Blocchi SOTTOTURNI (layer colorato)
                                           Per ogni sottoturno:
                                           - calcoli left% e width% rispetto alla durata totale della timeline
                                           - crei un <div> assoluto posizionato correttamente
                                        ------------------------------------------------------------ */}
                                        {emp.turni.map(turno =>
                                            turno.sottoturni.map(sub => {
                                                const sDate = new Date(sub.oraInizio);
                                                const eDate = new Date(sub.oraFine);

                                                // Timeline boundaries
                                                const timelineStart = slots[0];
                                                const timelineEnd = slots[slots.length - 1];

                                                // Durata totale timeline (in minuti)
                                                const totalDuration = differenceInMinutes(timelineEnd, timelineStart);

                                                // Offset dall'inizio timeline e durata del blocco
                                                const startOffset = differenceInMinutes(sDate, timelineStart);
                                                const duration = differenceInMinutes(eDate, sDate);

                                                // Trasformazione in percentuale
                                                const leftPct = (startOffset / totalDuration) * 100;
                                                const widthPct = (duration / totalDuration) * 100;

                                                // Safety: se completamente fuori range, non renderizzare
                                                if (leftPct < 0 && (leftPct + widthPct) <= 0) return null;
                                                if (leftPct >= 100) return null;

                                                // Clamp: evita che vada oltre i bordi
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

                                        {/* -----------------------------------------------------------
                                           5) Blocchi GAP "Non assegnato"
                                           Per ogni turno padre:
                                           - ordini i sottoturni
                                           - trovi gli spazi non coperti tra shiftStart e shiftEnd
                                           - disegni blocchi grigi tratteggiati
                                        ------------------------------------------------------------ */}
                                        {emp.turni.map(t => {
                                            const shiftStart = new Date(t.oraInizio);
                                            const shiftEnd = new Date(t.oraFine);

                                            const gaps = [];
                                            let currentPointer = shiftStart;

                                            // sottoturni ordinati per inizio
                                            const sortedSubs = [...t.sottoturni].sort(
                                                (a, b) => new Date(a.oraInizio) - new Date(b.oraInizio)
                                            );

                                            sortedSubs.forEach(sub => {
                                                const subStart = new Date(sub.oraInizio);
                                                const subEnd = new Date(sub.oraFine);

                                                // spazio tra pointer e subStart => gap
                                                if (subStart > currentPointer) {
                                                    gaps.push({ start: currentPointer, end: subStart });
                                                }

                                                // avanza pointer
                                                if (subEnd > currentPointer) {
                                                    currentPointer = subEnd;
                                                }
                                            });

                                            // gap finale
                                            if (currentPointer < shiftEnd) {
                                                gaps.push({ start: currentPointer, end: shiftEnd });
                                            }

                                            // render gaps
                                            return gaps.map((gap, gIdx) => {
                                                const timelineStart = slots[0];
                                                const timelineEnd = slots[slots.length - 1];
                                                const totalDuration = differenceInMinutes(timelineEnd, timelineStart);

                                                const startOffset = differenceInMinutes(gap.start, timelineStart);
                                                const duration = differenceInMinutes(gap.end, gap.start);

                                                if (duration <= 0) return null;

                                                const leftPct = (startOffset / totalDuration) * 100;
                                                const widthPct = (duration / totalDuration) * 100;

                                                return (
                                                    <div
                                                        key={`gap-${t.idTurno}-${gIdx}`}
                                                        className="absolute top-2 bottom-2 rounded-sm bg-gray-200 text-gray-500 text-[10px] flex items-center justify-center shadow-sm pointer-events-none border border-gray-300 border-dashed"
                                                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                                                        title="Non assegnato"
                                                    >
                                                        {/* testo solo se gap abbastanza lungo */}
                                                        {duration >= 60 ? 'Non assegnato' : ''}
                                                    </div>
                                                );
                                            });
                                        })}
                                    </div>
                                </td>
                            </tr>
                        ))}

                        {/* Caso: nessun turno */}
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

            {/* Legenda colori */}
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
