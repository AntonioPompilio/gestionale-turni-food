import { fetchWeeklyShifts } from '@/app/lib/data';
import { startOfWeek, endOfWeek, format, addDays, isSameDay } from 'date-fns';
import { it } from 'date-fns/locale';
import React from 'react';
import WeekPicker from '@/app/ui/dashboard/turni/week-picker';

export default async function Page({ params, searchParams }) {
    // Await params e searchParams
    const { id } = await params;
    const query = await searchParams;

    // 1) Determina la data di riferimento
    const dateParam = query?.date;
    const referenceDate = dateParam ? new Date(dateParam) : new Date();

    // startOfWeek con weekStartsOn: 1 -> settimana che inizia di LUNEDÌ
    const start = startOfWeek(referenceDate, { weekStartsOn: 1 });
    // endOfWeek con weekStartsOn: 1 -> fine settimana DOMENICA
    const end = endOfWeek(referenceDate, { weekStartsOn: 1 });

    // 2) Recupera i dati dei turni per la settimana [start, end]
    const employees = await fetchWeeklyShifts(start, end);

    // 3) Crea un array di 7 giorni
    const weekDays = [];
    let currentDay = start;
    for (let i = 0; i < 7; i++) {
        weekDays.push(currentDay);
        currentDay = addDays(currentDay, 1);
    }

    return (
        <div className="w-full">
            <div className="flex items-center justify-between mb-4">
                <h1 className="text-2xl font-bold text-black">Turni Settimanali</h1>

                {/* Componente Client per selezione settimana */}
                <WeekPicker userId={id} />
            </div>

            {/* Contenitore con scroll orizzontale */}
            <div className="overflow-x-auto shadow-md rounded-lg">
                <table className="w-full text-sm text-left rtl:text-right text-gray-500">
                    <thead className="text-xs text-center uppercase border-b bg-gray-50">
                        <tr>
                            <th className="px-4 py-3 border-r bg-gray-100 min-w-[200px] sticky left-0 z-10">
                                Name
                            </th>

                            {weekDays.map((day) => {
                                const isToday = isSameDay(day, new Date()); // Sempre highlight per OGGI reale

                                return (
                                    <th
                                        key={day.toISOString()}
                                        colSpan={2}
                                        className={`px-2 py-2 border-r min-w-[140px] ${isToday
                                            ? 'bg-blue-100 border-b-2 border-blue-500 text-blue-800'
                                            : 'bg-gray-100 text-gray-700'
                                            }`}
                                    >
                                        <div className="font-bold">{format(day, 'EEEE', { locale: it })}</div>
                                        <div className="font-normal">{format(day, 'dd/MM/yyyy')}</div>
                                    </th>
                                );
                            })}
                        </tr>

                        <tr>
                            <th className="px-4 py-2 border-r bg-gray-100 sticky left-0 z-10">
                            </th>

                            {weekDays.map((day) => (
                                <React.Fragment key={`subheader-${day.toISOString()}`}>
                                    <th className="px-1 py-1 border-r border-b text-center bg-gray-50 text-gray-500 font-medium w-[70px]">
                                        In
                                    </th>
                                    <th className="px-1 py-1 border-r border-b text-center bg-gray-50 text-gray-500 font-medium w-[70px]">
                                        Out
                                    </th>
                                </React.Fragment>
                            ))}
                        </tr>
                    </thead>

                    <tbody>
                        {employees.map((employee) => (
                            <tr key={employee.idUtente} className="bg-white border-b hover:bg-gray-50">
                                <td className="px-4 py-3 font-medium text-gray-900 border-r bg-gray-50 sticky left-0 z-10">
                                    {employee.cognome} {employee.nome}
                                </td>

                                {weekDays.map((day) => {
                                    const shift = employee.turni.find((t) =>
                                        isSameDay(new Date(t.oraInizio), day)
                                    );

                                    const startTime = shift ? format(new Date(shift.oraInizio), 'HH:mm') : '';
                                    const endTime = shift ? format(new Date(shift.oraFine), 'HH:mm') : '';

                                    return (
                                        <React.Fragment key={`${employee.idUtente}-${day.toISOString()}`}>
                                            <td
                                                className={`px-2 py-2 border-r text-center ${shift ? 'bg-green-50 text-green-700 font-semibold' : ''
                                                    }`}
                                            >
                                                {startTime}
                                            </td>

                                            <td
                                                className={`px-2 py-2 border-r text-center ${shift ? 'bg-red-50 text-red-700 font-semibold' : ''
                                                    }`}
                                            >
                                                {endTime}
                                            </td>
                                        </React.Fragment>
                                    );
                                })}
                            </tr>
                        ))}

                        {employees.length === 0 && (
                            <tr>
                                <td colSpan={15} className="px-6 py-4 text-center">
                                    Nessun dipendente trovato.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
