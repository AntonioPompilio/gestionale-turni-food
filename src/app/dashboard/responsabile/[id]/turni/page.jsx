import { fetchWeeklyShifts } from '@/app/lib/data';
import { startOfWeek, endOfWeek, format, addDays, isSameDay } from 'date-fns';
import { it } from 'date-fns/locale';
import React from 'react';
import Link from 'next/link';
import WeekPicker from '@/app/ui/dashboard/turni/week-picker';
import PublishButton from '@/app/ui/dashboard/turni/publish-button';

// Pagina Next.js (App Router). Essendo "async" e senza "use client",
// gira sul SERVER e può fare fetch diretto ai dati.
export default async function Page({ params, searchParams }) {

    const { id } = await params;          // id utente dalla route (es. /dashboard/turni/[id])
    const query = await searchParams;     // query string (es. ?date=2026-02-01)

    // 1) Determina la data di riferimento:
    // - se esiste ?date=..., usa quella
    // - altrimenti usa la data di oggi
    const dateParam = query?.date;
    const referenceDate = dateParam ? new Date(dateParam) : new Date();

    // 2) Calcola inizio e fine settimana della referenceDate
    // weekStartsOn: 1 => la settimana inizia di LUNEDÌ
    const start = startOfWeek(referenceDate, { weekStartsOn: 1 });

    // Fine settimana coerente con weekStartsOn: 1 => DOMENICA
    const end = endOfWeek(referenceDate, { weekStartsOn: 1 });

    // 3) Recupera i dati dei turni per la settimana [start, end]
    // Si assume che la funzione ritorni una lista di "employees"
    // e che ciascun employee abbia proprietà come:
    // - idUtente, cognome, nome
    // - turni: array con oraInizio e oraFine
    const employees = await fetchWeeklyShifts(start, end);

    // 4) Crea un array di 7 giorni a partire da "start" (lunedì)
    const weekDays = [];
    let currentDay = start;

    for (let i = 0; i < 7; i++) {
        weekDays.push(currentDay);         // aggiunge il giorno corrente
        currentDay = addDays(currentDay, 1); // passa al giorno successivo
    }

    // 5) Render UI: titolo + selettore settimana (WeekPicker è un Client Component)
    return (
        <div className="w-full">
            <div className="flex items-center justify-between mb-4">
                <h1 className="text-2xl font-bold text-black">Turni Settimanali</h1>

                <div className="flex items-center gap-4">
                    {/* Client component per cambiare settimana (probabilmente modifica ?date=...) */}
                    <WeekPicker userId={id} />
                </div>
            </div>

            {/* Wrapper con scroll orizzontale nel caso la tabella sia larga */}
            <div className="shadow-md rounded-lg">
                <table className="w-full text-sm text-left rtl:text-right text-gray-500">
                    <thead className="text-xs text-center uppercase border-b bg-gray-50">
                        {/* HEADER 1: Nome + giorni della settimana (ognuno occupa 2 colonne: In/Out) */}
                        <tr>
                            {/* Prima colonna fissa (sticky) con il label "Name" */}
                            <th className="px-4 py-3 border-r bg-gray-100 min-w-[200px] sticky left-0 top-0 z-30">
                                Name
                            </th>

                            {weekDays.map((day) => {
                                // Evidenzia SEMPRE il giorno di oggi reale (new Date())
                                // anche se stai visualizzando un'altra settimana.
                                const isToday = isSameDay(day, new Date());

                                return (
                                    <th
                                        key={day.toISOString()}
                                        colSpan={2} // ogni giorno ha due colonne: In e Out
                                        className={`px-2 py-2 border-r min-w-[140px] sticky top-0 z-20 ${isToday
                                            ? 'bg-blue-100 border-b-2 border-blue-500 text-blue-800'
                                            : 'bg-gray-100 text-gray-700'
                                            } hover:bg-blue-50 transition-colors cursor-pointer`}
                                    >
                                        <Link href={`/dashboard/responsabile/${id}/turni/${format(day, 'yyyy-MM-dd')}`} className="block h-full w-full">
                                            {/* Nome del giorno in italiano (lunedì, martedì, ...) */}
                                            <div className="font-bold">
                                                {format(day, 'EEEE', { locale: it })}
                                            </div>

                                            {/* Data (dd/MM/yyyy) */}
                                            <div className="font-normal">
                                                {format(day, 'dd/MM/yyyy')}
                                            </div>
                                        </Link>
                                    </th>
                                );
                            })}
                        </tr>

                        {/* HEADER 2: sotto-intestazioni "In" e "Out" per ogni giorno */}
                        <tr>
                            {/* cella vuota per allinearsi sotto la colonna "Name" */}
                            <th className="px-4 py-2 border-r bg-gray-100 sticky left-0 z-10">
                            </th>

                            {weekDays.map((day) => (
                                <React.Fragment key={`subheader-${day.toISOString()}`}>
                                    {/* colonna entrata */}
                                    <th className="px-1 py-1 border-r border-b text-center bg-gray-50 text-gray-500 font-medium w-[70px]">
                                        In
                                    </th>
                                    {/* colonna uscita */}
                                    <th className="px-1 py-1 border-r border-b text-center bg-gray-50 text-gray-500 font-medium w-[70px]">
                                        Out
                                    </th>
                                </React.Fragment>
                            ))}
                        </tr>
                    </thead>

                    <tbody>
                        {/* Righe dipendenti */}
                        {employees.map((employee) => (
                            <tr key={employee.idUtente} className="bg-white border-b hover:bg-gray-50">
                                {/* Nome dipendente sticky a sinistra */}
                                <td className="px-4 py-3 font-medium text-gray-900 border-r bg-gray-50 sticky left-0 z-10">
                                    {employee.cognome} {employee.nome}
                                </td>

                                {/* Celle della settimana: per ogni giorno, trova l'eventuale turno */}
                                {weekDays.map((day) => {
                                    // Cerca il turno che cade nello stesso giorno della colonna
                                    const shift = employee.turni.find((t) =>
                                        isSameDay(new Date(t.oraInizio), day)
                                    );

                                    // Cerca se c'è un'assenza approvata che copre questo giorno
                                    const absence = employee.richiesteAssenza?.find(r => {
                                        const start = new Date(r.dataInizio);
                                        const end = new Date(r.dataFine);
                                        // Normalizza per confronto solo data
                                        start.setHours(0, 0, 0, 0);
                                        end.setHours(23, 59, 59, 999);
                                        // Check se day è dentro [start, end]
                                        return day >= start && day <= end;
                                    });

                                    // Se c'è assenza, mostra "FERIE" (o tipo) e rendi read-only (anche se qui visualizziamo stringhe, l'input è in Modifica Turni)
                                    // Questa pagina è VIEW ONLY, ma coloriamo la cella.
                                    // Nota: La richiesta parlava di read-only, che solitamente conta nell'edit.
                                    // Utente ha detto: "i turni per i giorni di ferie assegnati siano readonly"
                                    // Se questa è la view-only page, l'utente non può editare comunque.
                                    // Ma probabilmente intendeva nel form di modifica?
                                    // O intendeva che qui appaia diverso?
                                    // Assumiamo che voglia vederlo qui. E nel form di edit (che è un altro file) sia bloccato.
                                    // Wait, il file `page.jsx` che sto editando ha un link "Modifica turni".
                                    // Quindi questa è la VIEW page.
                                    // Qui mostreremo che è in Ferie.

                                    if (absence) {
                                        return (
                                            <React.Fragment key={`${employee.idUtente}-${day.toISOString()}`}>
                                                <td colSpan={2} className="px-2 py-2 border-r text-center bg-yellow-100 text-yellow-800 font-semibold text-xs">
                                                    FERIE
                                                </td>
                                            </React.Fragment>
                                        );
                                    }

                                    // Se esiste il turno, formatta ore di inizio/fine, altrimenti stringa vuota
                                    const startTime = shift ? format(new Date(shift.oraInizio), 'HH:mm') : '';
                                    const endTime = shift ? format(new Date(shift.oraFine), 'HH:mm') : '';

                                    const isBozza = shift?.schedule?.stato === 'BOZZA';

                                    // Classi base
                                    let startClass = 'px-2 py-2 border-r text-center';
                                    let endClass = 'px-2 py-2 border-r text-center';

                                    if (shift) {
                                        if (isBozza) {
                                            startClass += ' bg-gray-100 text-gray-600 font-semibold italic';
                                            endClass += ' bg-gray-100 text-gray-600 font-semibold italic';
                                        } else {
                                            startClass += ' bg-green-50 text-green-700 font-semibold';
                                            endClass += ' bg-red-50 text-red-700 font-semibold';
                                        }
                                    }

                                    return (
                                        <React.Fragment key={`${employee.idUtente}-${day.toISOString()}`}>
                                            {/* Colonna "In" */}
                                            <td className={startClass}>
                                                {startTime}
                                            </td>

                                            {/* Colonna "Out" */}
                                            <td className={endClass}>
                                                {endTime}
                                            </td>
                                        </React.Fragment>
                                    );
                                })}
                            </tr>
                        ))}

                        {/* Caso: nessun dipendente trovato */}
                        {employees.length === 0 && (
                            <tr>
                                {/* 15 = 1 colonna nome + 14 (7 giorni * 2) */}
                                <td colSpan={15} className="px-6 py-4 text-center">
                                    Nessun dipendente trovato.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <div className="mt-4 flex justify-end gap-x-4">
                <PublishButton responsabileId={id} currentWeekStart={start} />
                <Link
                    href={`/dashboard/responsabile/${id}/turni/modifica?date=${format(start, 'yyyy-MM-dd')}`}
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
                >
                    Modifica turni
                </Link>
            </div>
        </div >
    );
}
