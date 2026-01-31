import { fetchWeeklyShifts } from '@/app/lib/data';

// Utility di date-fns per calcolare inizio/fine settimana, formattare date/orari, ecc.
import { startOfWeek, endOfWeek, format, addDays, isSameDay } from 'date-fns';

// Locale italiano per i nomi dei giorni (lunedì, martedì, ...)
import { it } from 'date-fns/locale';

export default async function Page() {
    // 1) Determina l'intervallo della settimana corrente
    const today = new Date();

    // startOfWeek con weekStartsOn: 1 -> settimana che inizia di LUNEDÌ
    // start sarà il lunedì della settimana corrente
    const start = startOfWeek(today, { weekStartsOn: 1 });

    // endOfWeek con weekStartsOn: 1 -> fine settimana DOMENICA
    // end sarà la domenica della settimana corrente 
    const end = endOfWeek(today, { weekStartsOn: 1 });

    // 2) Recupera i dati dei turni per la settimana [start, end]
    // Si assume che ritorni un array di dipendenti con dentro i turni nel range.
    const employees = await fetchWeeklyShifts(start, end);

    // 3) Crea un array di 7 giorni (da lunedì a domenica) da usare come intestazione della tabella
    const weekDays = [];
    let currentDay = start;
    for (let i = 0; i < 7; i++) {
        weekDays.push(currentDay);
        currentDay = addDays(currentDay, 1); // passa al giorno successivo
    }

    return (
        <div className="w-full">
            <h1 className="text-2xl font-bold mb-4 text-black">Turni Settimanali</h1>

            {/* Contenitore con scroll orizzontale, utile perché la tabella è larga */}
            <div className="overflow-x-auto shadow-md rounded-lg">
                <table className="w-full text-sm text-left rtl:text-right text-gray-500">
                    <thead className="text-xs text-center uppercase border-b bg-gray-50">
                        {/* PRIMA RIGA HEADER: nome giorno + data.
                            Ogni giorno occupa 2 colonne perché sotto avrà In/Out */}
                        <tr>
                            {/* Colonna "Name" fissa a sinistra (sticky) */}
                            <th className="px-4 py-3 border-r bg-gray-100 min-w-[200px] sticky left-0 z-10">
                                Name
                            </th>

                            {weekDays.map((day) => {
                                // Controlla se "day" è oggi, per evidenziarlo in tabella
                                const isToday = isSameDay(day, today);

                                return (
                                    <th
                                        key={day.toISOString()}
                                        colSpan={2} // ogni giorno "copre" 2 colonne (In e Out)
                                        className={`px-2 py-2 border-r min-w-[140px] ${isToday
                                            ? 'bg-blue-100 border-b-2 border-blue-500 text-blue-800'
                                            : 'bg-gray-100 text-gray-700'
                                            }`}//per evidenziare il giorno corrente
                                    >
                                        {/* Nome del giorno in italiano (EEEE -> lunedì/martedì/...) */}
                                        <div className="font-bold">{format(day, 'EEEE', { locale: it })}</div>

                                        {/* Data nel formato dd/MM/yyyy */}
                                        <div className="font-normal">{format(day, 'dd/MM/yyyy')}</div>
                                    </th>
                                );
                            })}
                        </tr>

                        {/* SECONDA RIGA HEADER: sotto ogni giorno metti "In" e "Out" */}
                        <tr>
                            {/* Cella vuota per allineamento sotto la colonna Name */}
                            <th className="px-4 py-2 border-r bg-gray-100 sticky left-0 z-10">
                                {/* Empty cell */}
                            </th>

                            {weekDays.map((day) => (
                                // React.Fragment serve per raggruppare 2 <th> senza un wrapper extra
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
                        {/* Righe: una per dipendente */}
                        {employees.map((employee) => (
                            <tr key={employee.idUtente} className="bg-white border-b hover:bg-gray-50">
                                {/* Nome dipendente fisso a sinistra (sticky) */}
                                <td className="px-4 py-3 font-medium text-gray-900 border-r bg-gray-50 sticky left-0 z-10">
                                    {employee.cognome} {employee.nome}
                                </td>

                                {/* Per ogni giorno della settimana, stampiamo In/Out */}
                                {weekDays.map((day) => {
                                    // Cerca il turno di quel dipendente che cade in quel giorno
                                    // Nota: questa logica assume (o prende) un solo turno al giorno.
                                    // Se un dipendente può avere più turni nello stesso giorno, qui andrebbe cambiata.
                                    const shift = employee.turni.find((t) =>
                                        isSameDay(new Date(t.oraInizio), day)
                                    );

                                    // Se esiste un turno, formatta ora inizio/fine HH:mm, altrimenti stringa vuota
                                    const startTime = shift ? format(new Date(shift.oraInizio), 'HH:mm') : '';
                                    const endTime = shift ? format(new Date(shift.oraFine), 'HH:mm') : '';

                                    return (
                                        <React.Fragment key={`${employee.idUtente}-${day.toISOString()}`}>
                                            {/* Colonna In: verde se esiste un turno */}
                                            <td
                                                className={`px-2 py-2 border-r text-center ${shift ? 'bg-green-50 text-green-700 font-semibold' : ''
                                                    }`}
                                            >
                                                {startTime}
                                            </td>

                                            {/* Colonna Out: rosso se esiste un turno */}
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

                        {/* Caso in cui non ci sono dipendenti/risultati */}
                        {employees.length === 0 && (
                            <tr>
                                {/* 15 = 1 colonna Name + (7 giorni * 2 colonne) = 1 + 14 */}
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

// Import di React per usare React.Fragment (utile se non è già disponibile globalmente)
import React from 'react';
