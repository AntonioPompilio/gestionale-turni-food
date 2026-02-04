// Funzioni "data fetcher" per interrogare il database
import { fetchEmployeePublishedShifts, fetchDailyPublishedSchedule } from '@/app/lib/data';
// Funzione per controllare se l'utente è loggato e chi è
import { verifySession } from '@/app/lib/session';
// Funzione per reindirizzare l'utente
import { redirect } from 'next/navigation';

// Componente principale della pagina(export default avvisa Js che questo è il componente principale)
// async indica che la funzione è asincrona e può utilizzare await
// function Page({ params, searchParams }) { ... } definisce la funzione Page che riceve i parametri params e searchParams
// params contiene i parametri dinamici della route, in questo caso l'id del dipendente
// searchParams contiene i parametri dinamici della query string, in questo caso la data selezionata
export default async function Page({ params, searchParams }) {
    // 1. Verifica sessione e permessi
    const session = await verifySession();
    const { id } = await params;

    // Se l'utente non è loggato, reindirizza alla pagina di login
    if (!session) {
        redirect('/login');
    }

    // Se l'utente non è autorizzato, reindirizza alla pagina di login
    if (Number(session.userId) !== Number(id)) {
        redirect(`/dashboard/dipendente/${session.userId}/turni`);
    }

    // 2. Recupera i turni del dipendente
    const myShifts = await fetchEmployeePublishedShifts(id);

    // 3. Recupera il programma giornaliero
    // gestisce la selezione della data tramite searchParams
    const sp = await searchParams;
    // Assicura che la data sia valida, altrimenti torna al giorno corrente
    // (Una semplice implementazione, passando la stringa alla funzione dati che costruisce la data)
    const selectedDate = sp?.date || new Date().toISOString().split('T')[0];

    // Recupera il programma giornaliero
    const dailySchedule = await fetchDailyPublishedSchedule(selectedDate);

    return (
        <div className="space-y-12">

            {/* --- SEZIONE 1: I MIEI TURNI --- */}
            <section>
                <h2 className="text-2xl font-bold text-gray-800 mb-6 border-b pb-2">I Miei Turni</h2>

                {/* Se non ci sono turni, mostra un messaggio */}
                {myShifts.length === 0 ? (
                    <div className="bg-gray-50 p-6 rounded-lg border border-gray-200 text-gray-500">
                        Non hai turni futuri pubblicati al momento.
                    </div>
                ) : (
                    // Se ci sono turni, mostra una griglia di turni
                    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                        {/*  Cicliamo sull'array degli spostamenti/turni */}
                        {myShifts.map((shift) => {
                            //  Trasformiamo la stringa della data in un oggetto Date di JavaScript
                            // Fondamentale per poter usare i metodi di formattazione successivi.
                            const dateObj = new Date(shift.oraInizio);
                            //  Estraiamo l'ora di inizio in formato italiano (HH:mm)
                            // Es: "14:30" invece di "2024-05-20T14:30:00Z"
                            const startTime = dateObj.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
                            // Facciamo lo stesso per l'ora di fine
                            const endTime = new Date(shift.oraFine).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
                            // Ora creiamo una stringa leggibile per la data completa
                            const dateString = dateObj.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });

                            return (
                                // key è fondamentale per React per identificare ogni elemento in modo univoco
                                //tramite esso riesce a capire quali elementi sono cambiati, aggiunti o rimossi
                                //e di conseguenza aggiorna solo quelli necessari, migliorando le performance
                                <div key={shift.idTurno} className="bg-white p-5 rounded-lg shadow-sm border-l-4 border-blue-600 hover:shadow-md transition-shadow">
                                    <h3 className="font-bold text-lg text-gray-800 capitalize mb-1">{dateString}</h3>
                                    <p className="text-2xl font-semibold text-blue-600 mb-3">
                                        {/* Mostra l'ora di inizio e fine del turno */}
                                        {startTime} - {endTime}
                                    </p>

                                    {/* Dettagli dei sottoturni */}
                                    {/* Se ci sono sottoturni, mostra una lista di sottoturni */}
                                    {shift.sottoturni && shift.sottoturni.length > 0 && (
                                        <div className="mt-4 pt-3 border-t border-gray-100 text-sm">
                                            <p className="font-medium text-gray-600 mb-2">Attività:</p>
                                            <ul className="space-y-2">
                                                {/* Cicliamo sull'array dei sottoturni */}
                                                {shift.sottoturni.map(st => (
                                                    <li key={st.idSottoturno} className="text-gray-600">
                                                        <div className="flex justify-between items-start gap-2">
                                                            <div className="flex gap-2 items-center flex-wrap">
                                                                <span className="font-medium">{st.tipo}</span>
                                                                {st.reparto && (
                                                                    <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-medium">
                                                                        {st.reparto.nome}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <span className="text-gray-400 text-xs whitespace-nowrap">
                                                                {new Date(st.oraInizio).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })} -
                                                                {new Date(st.oraFine).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
                                                            </span>
                                                        </div>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>

            {/* --- SEZIONE 2: TURNO COMPLETO DEL GIORNO --- */}
            <section>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4">
                    <h2 className="text-2xl font-bold text-gray-800 border-b pb-2 sm:border-0 sm:pb-0">Turno Completo del Giorno</h2>

                    {/* Modulo per selezionare la data */}
                    <form className="flex items-center gap-3 bg-white p-2 rounded-lg shadow-sm border border-gray-200">
                        <label htmlFor="date" className="text-sm font-medium text-gray-600">Data:</label>
                        <input
                            type="date"
                            id="date"
                            name="date"
                            defaultValue={selectedDate}
                            className="p-1 text-gray-700 bg-transparent outline-none cursor-pointer"
                        />
                        <button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 rounded text-sm font-medium transition-colors">
                            Vedi Turni
                        </button>
                    </form>
                </div>

                {/* Se non ci sono turni, mostra un messaggio */}
                {!dailySchedule || dailySchedule.length === 0 ? (
                    <div className="bg-yellow-50 p-6 rounded-lg border border-yellow-200 flex items-start gap-3">
                        <svg className="w-6 h-6 text-yellow-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        <div>
                            <h3 className="font-bold text-yellow-800">Nessun turno pubblicato</h3>
                            <p className="text-yellow-700 mt-1">Non è stato pubblicato alcun turno per la data selezionata ({new Date(selectedDate).toLocaleDateString('it-IT')}).</p>
                        </div>
                    </div>
                ) : (
                    <div className="bg-white rounded-lg shadow border border-gray-200 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Dipendente</th>
                                        <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Orario</th>
                                        <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Dettagli</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {dailySchedule.map((shift) => (
                                        <tr key={shift.idTurno} className="hover:bg-gray-50 transition-colors">
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                {/* Mostra il nome e il ruolo del dipendente */}
                                                <div className="text-sm font-medium text-gray-900">{shift.utente.nome} {shift.utente.cognome}</div>
                                                <div className="text-xs text-gray-500">{shift.utente.ruolo}</div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                {/* Mostra l'ora di inizio e fine del turno */}
                                                <div className="text-sm text-gray-900 font-medium">
                                                    {new Date(shift.oraInizio).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })} - {new Date(shift.oraFine).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                {/* Se ci sono sottoturni, mostra una lista di sottoturni */}
                                                {shift.sottoturni && shift.sottoturni.length > 0 ? (
                                                    <div className="space-y-1">
                                                        {/* Cicliamo sull'array dei sottoturni */}
                                                        {shift.sottoturni.map(st => (
                                                            <div key={st.idSottoturno} className="text-xs text-gray-600 flex gap-2 items-center">
                                                                <span className="font-medium bg-gray-100 px-1 rounded">{st.tipo}</span>
                                                                {st.reparto && (
                                                                    <span className="bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-medium">
                                                                        {st.reparto.nome}
                                                                    </span>
                                                                )}
                                                                <span className="text-gray-400">
                                                                    {/* Mostra l'ora di inizio e fine del sottoturno */}
                                                                    {new Date(st.oraInizio).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}-{new Date(st.oraFine).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
                                                                </span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-gray-400 italic">Nessun dettaglio</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </section>
        </div>
    );
}
