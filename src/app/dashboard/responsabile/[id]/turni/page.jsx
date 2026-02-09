import { fetchWeeklyShifts } from '@/app/lib/data';
// Funzione che recupera dal database i turni settimanali dei dipendenti

import prisma from '@/app/lib/prisma'; //
// Client Prisma per interrogare direttamente il database

import { startOfWeek, endOfWeek, format, addDays, isSameDay } from 'date-fns';
// Funzioni di utilità per lavorare con le date:
// - startOfWeek: trova l'inizio della settimana
// - endOfWeek: trova la fine della settimana
// - format: formatta una data in stringa
// - addDays: aggiunge giorni a una data
// - isSameDay: confronta due date per vedere se sono lo stesso giorno

import { it } from 'date-fns/locale';
// Locale italiano per formattare i nomi dei giorni in italiano

import React from 'react';
import Link from 'next/link';

import WeekPicker from '@/app/ui/dashboard/turni/week-picker';
// Componente UI per selezionare una settimana diversa

import PublishButton from '@/app/ui/dashboard/turni/publish-button';
// Bottone per pubblicare i turni della settimana

import GenerateButton from '@/app/ui/dashboard/turni/generate-button';
// Bottone per generare automaticamente i turni

// Pagina Next.js (App Router). Essendo "async" e senza "use client",
// gira sul SERVER e può fare fetch diretto ai dati.
export default async function Page({ params, searchParams }) {//params sarà l'id del responsabile, i searchParams saranno la data di riferimento

    const { id } = await params;
    // id utente dalla route (es. /dashboard/turni/[id])


    const query = await searchParams;
    // query string (es. ?date=2026-02-01)

    // 1) Determina la data di riferimento:
    const dateParam = query?.date;
    // Se c'è un parametro "date" nella query lo uso, altrimenti uso la data di oggi, in questo modo posso mostrare di default la settimana corrente
    const referenceDate = dateParam ? new Date(dateParam) : new Date();

    // 2) Calcola inizio e fine settimana della referenceDate
    // weekStartsOn: 1 significa che la settimana inizia il Lunedì
    const start = startOfWeek(referenceDate, { weekStartsOn: 1 });//weekStartsOn: 1 significa che la settimana inizia il Lunedì(di default inizia la domenica)
    const end = endOfWeek(referenceDate, { weekStartsOn: 1 });

    // 3) Recupera i dati dei turni per la settimana [start, end]
    const employees = await fetchWeeklyShifts(start, end);

    // prendo le richieste di assenza in attesa per la settimana corrente
    const pendingAbsences = await prisma.richiestaAssenza.findMany({
        where: {
            stato: 'IN_ATTESA',
            dataInizio: { lt: end },
            dataFine: { gt: start }
        },
        include: { utente: true }
    });

    // 4) Crea un array di 7 giorni a partire da "start" (lunedì)
    const weekDays = [];
    let currentDay = start;

    for (let i = 0; i < 7; i++) {
        weekDays.push(currentDay);          // aggiunge il giorno corrente
        currentDay = addDays(currentDay, 1); // passa al giorno successivo
    }

    // prendo le schedules giornaliere per la settimana corrente
    const schedules = await prisma.scheduleGiornaliera.findMany({
        where: {
            data: {
                gte: start,
                lt: end
            }
        }
    });

    // 5) Render UI: titolo + selettore settimana
    return (
        <div className="w-full">
            <div className="flex items-center justify-between mb-4">
                <h1 className="text-2xl font-bold text-black">Turni Settimanali</h1>

                <div className="flex items-center gap-4">
                    <WeekPicker userId={id} />
                </div>
            </div>

            <div className="flex justify-end gap-3 mb-4">
                {/* bottone per generare i turni automaticamente */}
                <GenerateButton
                    weekStartStr={format(start, 'yyyy-MM-dd')}
                    pendingAbsences={pendingAbsences}
                    schedules={schedules}
                />
                {/* bottone per pubblicare i turni */}
                <PublishButton responsabileId={id} currentWeekStart={start} />
                {/* bottone per modificare i turni */}
                <Link
                    href={`/dashboard/responsabile/${id}/turni/modifica?date=${format(start, 'yyyy-MM-dd')}`}
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
                >
                    Modifica turni
                </Link>
            </div>

            {/* Wrapper con scroll orizzontale nel caso la tabella sia larga, rtl:text-right = se il testo è da dx verso sx, lo allinea a destra   */}
            <div className="shadow-md rounded-lg">
                <table className="w-full text-sm text-left rtl:text-right text-gray-500">
                    <thead className="text-xs text-center uppercase border-b bg-gray-50">
                        {/* HEADER 1: Nome + giorni della settimana (ognuno occupa 2 colonne: In/Out) */}
                        <tr>
                            {/* Prima colonna fissa (sticky) con il label "Name" */}
                            <th className="px-4 py-3 border-r bg-gray-100 min-w-[200px] sticky left-0 top-0 z-30">
                                Nome
                            </th>

                            {weekDays.map((day) => {
                                // Evidenzia  il giorno di oggi reale (new Date())
                                // anche se stai visualizzando un'altra settimana.
                                const isToday = isSameDay(day, new Date());

                                return (
                                    <th
                                        key={day.toISOString()}//chiave che associa la data al pulsante
                                        colSpan={2} // ogni giorno ha due colonne: In e Out
                                        className={`px-2 py-2 border-r min-w-[140px] sticky top-0 z-20 ${isToday
                                            ? 'bg-blue-100 border-b-2 border-blue-500 text-blue-800'//stile applicato al giorno di oggi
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
                            <th className="px-4 py-2 border-r bg-gray-100 sticky top-0 left-0 z-10">
                            </th>

                            {weekDays.map((day) => (
                                <React.Fragment key={`subheader-${day.toISOString()}`}>
                                    {/* colonna entrata */}
                                    <th className="px-1 py-1 border-r border-b text-center bg-gray-50 text-gray-500 font-medium w-[70px]">
                                        in
                                    </th>
                                    {/* colonna uscita */}
                                    <th className="px-1 py-1 border-r border-b text-center bg-gray-50 text-gray-500 font-medium w-[70px]">
                                        out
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

                                    if (absence) {
                                        return (//react.fragment serve per non creare un elemento in più nel DOM, dandogli questa chiave occupa sia la cella in che la cella out
                                            <React.Fragment key={`${employee.idUtente}-${day.toISOString()}`}>
                                                <td colSpan={2} className="px-2 py-2 border-r text-center bg-yellow-100 text-yellow-800 font-semibold text-xs">
                                                    ASSENTE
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
                                        if (isBozza) {//se il turno è in bozza, colora la cella di grigio
                                            startClass += ' bg-gray-100 text-gray-600 font-semibold italic';
                                            endClass += ' bg-gray-100 text-gray-600 font-semibold italic';
                                        } else {//se i turni sono pubblicati, colora la cella di verde e rosso(in e out)
                                            startClass += ' bg-green-50 text-green-700 font-semibold';
                                            endClass += ' bg-red-50 text-red-700 font-semibold';
                                        }
                                    }

                                    return (// react fragment serve per non creare un elemento in più nel DOM(non potrei usare div perchè non potrei creare un div in tr), dandogli questa chiave occupa sia la cella in che la cella out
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
        </div >
    );
}
