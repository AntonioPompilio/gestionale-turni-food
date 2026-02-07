import { fetchWeeklyShifts } from '@/app/lib/data';
// Import della funzione che recupera i turni settimanali dal database / backend

import { startOfWeek, endOfWeek, addDays, format } from 'date-fns';
// Import di funzioni di utilità per gestire le date:
// - startOfWeek: calcola l’inizio della settimana
// - endOfWeek: calcola la fine della settimana
// - addDays: aggiunge giorni a una data
// - format: formatta una data in stringa

import EditShiftGrid from '@/app/ui/dashboard/turni/edit-shift-grid';
// Componente React che visualizza e permette di modificare la griglia dei turni

// Componente di pagina Server (async perché fa operazioni lato server)
export default async function Page({ params, searchParams }) {

    // Estraiamo l'id dalla route (es. /turni/[id])
    const { id } = await params;

    // Recuperiamo i parametri della query string dall'URL (es. ?date=...)
    const query = await searchParams;

    // Proviamo a leggere il parametro "date" dall'URL
    const dateParam = query?.date;

    // Se esiste un parametro "date", lo usiamo come riferimento,
    // altrimenti usiamo la data di oggi
    const referenceDate = dateParam ? new Date(dateParam) : new Date();

    // Calcoliamo l'inizio della settimana (lunedì = 1)
    const start = startOfWeek(referenceDate, { weekStartsOn: 1 });

    // Calcoliamo la fine della settimana (domenica = 0 ma qui calcolata rispetto a lunedì)
    const end = endOfWeek(referenceDate, { weekStartsOn: 1 });

    // Recuperiamo dal server i turni per questa settimana
    // passando data di inizio e fine
    const employees = await fetchWeeklyShifts(start, end);

    // Creiamo un array con i 7 giorni della settimana
    const weekDays = [];

    // Partiamo dal primo giorno della settimana (lunedì)
    let currentDay = start;

    // Ciclo per 7 giorni (una settimana)
    for (let i = 0; i < 7; i++) {

        // Convertiamo la data in stringa ISO e la salviamo nell'array
        // (più facile da passare a un componente client)
        weekDays.push(currentDay.toISOString());

        // Passiamo al giorno successivo
        currentDay = addDays(currentDay, 1);
    }

    // Formattiamo la data di inizio settimana come "yyyy-MM-dd"
    // (serve per passarla ai componenti client e/o usarla in URL)
    const weekStartStr = format(start, 'yyyy-MM-dd');

    // Renderizziamo il componente principale della griglia dei turni
    return (
        <EditShiftGrid
            employees={employees}   // Dati dei dipendenti con i turni
            weekDates={weekDays}    // Array di 7 date (in stringa ISO)
            responsabileId={id}     // ID del responsabile (dalla route)
            weekStartStr={weekStartStr} // Data di inizio settimana formattata
        />
    );
}
