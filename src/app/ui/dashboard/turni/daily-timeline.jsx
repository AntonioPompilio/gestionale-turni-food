'use client';

// Questo file definisce un componente React (Next.js client component) che renderizza
// una "timeline" giornaliera a tabella per più dipendenti, mostrando i sottoturni
// (lavoro/pausa) in blocchi colorati posizionati in base all’orario.

import React, { useMemo } from 'react';//importo useMemo per memorizzare i risultati dei calcoli

// Importo funzioni utili per gestire date/orari:
// - format: stampa orari tipo "14:30"
// - differenceInMinutes: differenza tra due Date in minuti
// - addMinutes: aggiunge minuti a una Date
// - startOfDay: ottiene la mezzanotte del giorno indicato
import { format, differenceInMinutes, addMinutes, startOfDay } from 'date-fns';



// Componente principale: riceve
// - date: la data della giornata che stai visualizzando
// - employees: array di dipendenti con i loro turni e sottoturni
export default function DailyTimeline({ date, employees }) {
    // ---------------------------------------------------------------------
    // 1) Calcolo range orario dinamico + slots ogni 30 minuti
    //
    // Obiettivo:
    // - capire da che ora a che ora va disegnata la timeline (startHour -> endHour)
    // - generare un array di "tick" (slots) ogni 30 minuti tra startHour e endHour
    //
    // Dettagli:
    // - minTime/maxTime vengono calcolati in minuti (0..1440)
    // - startH/endH vengono arrotondati a ore intere
    // - poi si genera slotsArr: Date ogni 30 minuti
    //
    // useMemo: evita di ricalcolare tutto a ogni render se non cambiano dipendenti o orari(ricalcola solo la parte necessaria)
    // ---------------------------------------------------------------------
    const { startHour, endHour, slots } = useMemo(() => {
        let minTime = 24 * 60; // minuti da inizio giornata (default: valore alto per poi trovare il minimo)
        let maxTime = 0;       // minuti (default: valore basso per poi trovare il massimo)

        // Se non ci sono dipendenti/turni, ritorna range “di default”(cioè 8-20)
        // e nessuno slot (slots: [])
        if (employees.length === 0) {
            return { startHour: 8, endHour: 20, slots: [] };
        }

        // Trova l'ora più precoce e più tardiva tra tutti i turni
        // (si scorre ogni dipendente e ogni turno del dipendente)
        employees.forEach(emp => {
            emp.turni.forEach(t => {
                // Converto gli orari in Date
                const s = new Date(t.oraInizio);
                const e = new Date(t.oraFine);

                // Trasformo l'orario in "minuti dall'inizio giornata"
                // es: 09:30 => 9*60 + 30 = 570
                const sMins = s.getHours() * 60 + s.getMinutes();
                const eMins = e.getHours() * 60 + e.getMinutes();

                // Aggiorno minTime e maxTime
                if (sMins < minTime) minTime = sMins;
                if (eMins > maxTime) maxTime = eMins;
            });
        });

        // Arrotonda:
        // - startH: ora intera precedente (floor)
        // - endH: ora intera successiva (ceil)
        let startH = Math.floor(minTime / 60);
        let endH = Math.ceil(maxTime / 60);

        // “Minimo sindacale visivo”: comunque mostra almeno 8–18
        // (se i turni sono tutti più tardi delle 8, forzo start a 8)
        // (se i turni finiscono prima delle 18, forzo end a 18)
        if (startH > 8) startH = 8;
        if (endH < 18) endH = 18;

        // Genera slots da 30 minuti
        const slotsArr = [];

        // baseDate = mezzanotte del giorno (date)
        // startOfDay azzera ore/minuti/secondi
        const baseDate = startOfDay(new Date(date));

        // imposto l'ora di inizio della timeline (startH:00)
        baseDate.setHours(startH, 0, 0, 0);

        // durata totale della timeline in minuti
        const totalMinutes = (endH - startH) * 60;

        // quanti slot da 30 minuti ci stanno nella durata totale
        const totalSlots = totalMinutes / 30;

        // <= per includere anche l'ultimo “tick” (boundary finale della timeline)
        // Esempio: 08:00 -> 18:00 genera tick fino a 18:00 incluso
        for (let i = 0; i <= totalSlots; i++) {
            // Creo una Date spostata di i*30 minuti rispetto a baseDate
            slotsArr.push(addMinutes(baseDate, i * 30));
        }

        // Ritorno i valori calcolati, che diventano disponibili nel componente
        return { startHour: startH, endHour: endH, slots: slotsArr };
    }, [employees, date]);

    // ---------------------------------------------------------------------
    // 2) Helper: colore blocchi sottoturni
    //
    // Restituisce classi Tailwind per colorare il blocco del sottoturno:
    // - PAUSA = rosso
    // - LAVORO: colore in base al nome reparto (bar/ristorante/bistrot)
    // - fallback: grigio se non riconosce il reparto
    // ---------------------------------------------------------------------
    const getBlockColor = (subshift) => {
        // Se è una pausa, rosso
        if (subshift.tipo === 'PAUSA') return 'bg-red-500 text-white';

        // Leggo il nome del reparto (se presente) e lo metto in minuscolo
        // uso ?. per evitare errori se reparto o nome non esistono
        const deptName = subshift.reparto?.nome?.toLowerCase() || '';

        // Scelgo colore in base al contenuto della stringa
        if (deptName.includes('bar')) return 'bg-green-600 text-white';
        if (deptName.includes('ristorante')) return 'bg-yellow-600 text-white';
        if (deptName.includes('bistrot')) return 'bg-blue-500 text-white';

        // Default se non matcha niente
        return 'bg-gray-400 text-white';
    };

    // ---------------------------------------------------------------------
    // 3) Helper: label del blocco
    //
    // Testo che viene mostrato dentro al blocco del sottoturno:
    // - PAUSA => "Pausa"
    // - LAVORO => usa subshift.note se c'è, altrimenti nome reparto, altrimenti stringa vuota
    // ---------------------------------------------------------------------
    const getBlockLabel = (subshift) => {
        if (subshift.tipo === 'PAUSA') return 'Pausa';
        return subshift.note || subshift.reparto?.nome || '';
    };

    // Render della UI
    return (
        // Contenitore principale con sfondo bianco, angoli arrotondati e ombra
        <div className="w-full bg-white rounded-lg shadow border border-gray-200">
            <div>
                {/* Tabella: una riga per dipendente, e una "timeline" orizzontale */}
                <table className="w-full border-collapse">
                    <thead className="bg-gray-50">
                        <tr>
                            {/* Colonna sticky con nome dipendente:
                                - sticky + left-0 => resta visibile quando scrolli orizzontalmente
                                - top-0 => resta visibile anche quando scrolli verticalmente (header)
                            */}
                            <th className="sticky left-0 top-0 z-30 bg-gray-100 border-b border-r border-gray-300 px-4 py-2 min-w-[200px] text-left text-sm font-semibold text-gray-700">
                                Dipendente
                            </th>

                            {/* Intestazione slot orari:
                                slots contiene anche l'ultimo tick (boundary finale),
                                ma per le colonne header non lo mostri (slice(0, -1))es:se il primo turno inizia alle 7:30 vedo anche 7 sul lineare
                            */}
                            {slots.slice(0, -1).map((slot, index) => (
                                <th
                                    key={index}
                                    className="sticky top-0 z-20 bg-gray-50 border-b border-r border-gray-200 px-1 py-2 min-w-[60px] text-xs text-gray-500 font-medium"
                                >
                                    {/* Stampo l'orario del tick */}
                                    {format(slot, 'HH:mm')}
                                </th>
                            ))}
                        </tr>
                    </thead>

                    <tbody>
                        {/* Per ogni dipendente creo una riga */}
                        {employees.map(emp => (
                            <tr key={emp.idUtente} className="hover:bg-gray-50">
                                {/* Nome dipendente sticky a sinistra */}
                                <td className="sticky left-0 z-10 bg-white border-b border-r border-gray-300 px-4 py-3 font-medium text-gray-900 text-sm whitespace-nowrap">
                                    {emp.cognome} {emp.nome}
                                </td>

                                {/* Cella unica che contiene tutta la “timeline”
                                    colSpan = numero di colonne orarie (slots.length - 1)
                                    relative + h-12 => serve per posizionare i blocchi assoluti dentro
                                */}
                                <td colSpan={slots.length - 1} className="p-0 border-b border-gray-100 relative h-12">
                                    <div className="relative w-full h-full">
                                        {/* Linee verticali di sfondo (griglia):
                                            - absolute inset-0 => copre tutta la cella
                                            - flex con tanti div flex-1 => colonne uguali
                                            - pointer-events-none => non intercetta click/hover
                                        */}
                                        <div className="absolute inset-0 flex pointer-events-none">
                                            {slots.slice(0, -1).map((_, i) => (//per ogni slot creo una linea verticale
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
                                                // Date di inizio/fine del sottoturno
                                                const sDate = new Date(sub.oraInizio);
                                                const eDate = new Date(sub.oraFine);

                                                // Boundary della timeline:
                                                // - inizio = primo slot
                                                // - fine = ultimo slot (boundary finale)
                                                const timelineStart = slots[0];
                                                const timelineEnd = slots[slots.length - 1];

                                                // Durata totale timeline (in minuti)
                                                const totalDuration = differenceInMinutes(timelineEnd, timelineStart);

                                                // Offset dall'inizio timeline (minuti) e durata blocco (minuti)
                                                const startOffset = differenceInMinutes(sDate, timelineStart);
                                                const duration = differenceInMinutes(eDate, sDate);

                                                // Converto in percentuali per CSS (left e width), per capire la larghezza del blocco in proporzione alla timeline e da dove deve partire
                                                const leftPct = (startOffset / totalDuration) * 100;
                                                const widthPct = (duration / totalDuration) * 100;

                                                // Safety:(PER NON MOSTRARE BLOCCHI FUORI DALLA TIMELINE)
                                                // - se il blocco è completamente a sinistra (finisce prima di 0%) => non render
                                                // - se parte oltre il 100% => non render
                                                if (leftPct < 0 && (leftPct + widthPct) <= 0) return null;
                                                if (leftPct >= 100) return null;

                                                // Clamp:
                                                // - left non può essere < 0
                                                // - width non può sforare a destra oltre il 100%
                                                const style = {
                                                    left: `${Math.max(0, leftPct)}%`,
                                                    width: `${Math.min(100 - Math.max(0, leftPct), widthPct)}%`
                                                };

                                                return (
                                                    // Div assoluto dentro la cella timeline
                                                    <div
                                                        key={sub.idSottoturno}
                                                        // classi:
                                                        // - absolute + top/bottom => altezza del blocco dentro la riga
                                                        // - truncate/overflow-hidden => testo tagliato se troppo lungo
                                                        // - shadow-sm => ombra leggera
                                                        // - getBlockColor(sub) => colore in base al tipo/reparto
                                                        className={`absolute top-2 bottom-2 rounded-sm text-xs flex items-center justify-center overflow-hidden truncate px-1 shadow-sm ${getBlockColor(sub)}`}
                                                        style={style}
                                                        // Tooltip con orari e info (pausa o nome reparto), se faccio hover col mouse me lo mostra
                                                        title={`${format(sDate, 'HH:mm')} - ${format(eDate, 'HH:mm')} | ${sub.tipo === 'PAUSA' ? 'Pausa' : sub.reparto?.nome}`}
                                                    >
                                                        {/* Testo dentro il blocco */}
                                                        {getBlockLabel(sub)}
                                                    </div>
                                                );
                                            })
                                        )}

                                        {/* -----------------------------------------------------------
                                           5) Blocchi GAP "Non assegnato"

                                           Obiettivo:
                                           Per ogni turno padre (t):
                                           - ordino i sottoturni per orario di inizio
                                           - cerco i buchi temporali tra shiftStart e shiftEnd che non sono coperti
                                           - disegno blocchi grigi tratteggiati su quei buchi
                                        ------------------------------------------------------------ */}
                                        {emp.turni.map(t => {
                                            // Orari del turno padre
                                            const shiftStart = new Date(t.oraInizio);
                                            const shiftEnd = new Date(t.oraFine);

                                            // Array che conterrà i gap trovati
                                            const gaps = [];

                                            // Puntatore che parte dall'inizio del turno
                                            let currentPointer = shiftStart;

                                            // Copio e ordino i sottoturni per oraInizio crescente
                                            const sortedSubs = [...t.sottoturni].sort(
                                                (a, b) => new Date(a.oraInizio) - new Date(b.oraInizio)
                                            );

                                            // Scorro i sottoturni ordinati per trovare buchi
                                            sortedSubs.forEach(sub => {
                                                const subStart = new Date(sub.oraInizio);
                                                const subEnd = new Date(sub.oraFine);

                                                // Se il sottoturno inizia dopo il currentPointer,
                                                // significa che c'è un gap tra currentPointer e subStart
                                                if (subStart > currentPointer) {
                                                    gaps.push({ start: currentPointer, end: subStart });
                                                }

                                                // Aggiorno il pointer: deve puntare al massimo tra dove sono arrivato
                                                // e la fine del sottoturno corrente
                                                if (subEnd > currentPointer) {
                                                    currentPointer = subEnd;
                                                }
                                            });

                                            // Dopo aver processato tutti i sottoturni,
                                            // se il pointer non ha raggiunto shiftEnd, c'è un gap finale
                                            if (currentPointer < shiftEnd) {
                                                gaps.push({ start: currentPointer, end: shiftEnd });
                                            }

                                            // Render dei gap trovati
                                            return gaps.map((gap, gIdx) => {
                                                // Boundary timeline e durata totale
                                                const timelineStart = slots[0];
                                                const timelineEnd = slots[slots.length - 1];
                                                const totalDuration = differenceInMinutes(timelineEnd, timelineStart);

                                                // Offset e durata del gap
                                                const startOffset = differenceInMinutes(gap.start, timelineStart);
                                                const duration = differenceInMinutes(gap.end, gap.start);

                                                // Se per qualche motivo non ha durata positiva, non renderizzo
                                                if (duration <= 0) return null;

                                                // Percentuali per posizionamento CSS
                                                const leftPct = (startOffset / totalDuration) * 100;
                                                const widthPct = (duration / totalDuration) * 100;

                                                return (
                                                    <div
                                                        key={`gap-${t.idTurno}-${gIdx}`}
                                                        // Blocco grigio tratteggiato, non cliccabile (pointer-events-none)
                                                        className="absolute top-2 bottom-2 rounded-sm bg-gray-200 text-gray-500 text-[10px] flex items-center justify-center shadow-sm pointer-events-none border border-gray-300 border-dashed"
                                                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                                                        title="Non assegnato"
                                                    >
                                                        {/* testo solo se gap abbastanza lungo (>= 60 minuti) */}
                                                        {duration >= 60 ? 'Non assegnato' : ''}
                                                    </div>
                                                );
                                            });
                                        })}
                                    </div>
                                </td>
                            </tr>
                        ))}

                        {/* Caso: nessun dipendente (quindi nessun turno) */}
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

            {/* Legenda colori: spiega cosa significano i colori usati nei blocchi */}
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
