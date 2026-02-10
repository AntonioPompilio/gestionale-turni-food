'use client';

import { useState, useRef, useEffect } from 'react';
// Hook di React:
// - useState: per gestire lo stato del componente
// - useRef: per referenziare elementi DOM
// - useEffect: per gestire effetti collaterali 

import { useRouter, useSearchParams } from 'next/navigation';
// Hook di Next.js:
// - useRouter: per cambiare pagina direttamente cambiando l'url
// - useSearchParams: per leggere i parametri dalla query string dell'URL

import {
    format,
    addDays,
    startOfWeek,
    endOfWeek,
    subWeeks,
    addWeeks,
    startOfMonth,
    endOfMonth,
    eachDayOfInterval,
    addMonths,
    subMonths,
    isSameMonth,
    isSameDay
} from 'date-fns';
// Funzioni di utilità per lavorare con le date:
// - format: formatta una data in stringa
// - addDays: aggiunge giorni
// - startOfWeek / endOfWeek: inizio e fine settimana
// - subWeeks / addWeeks: settimana precedente/successiva
// - startOfMonth / endOfMonth: inizio e fine mese
// - eachDayOfInterval: genera array di giorni in un intervallo
// - addMonths / subMonths: mese successivo/precedente
// - isSameMonth / isSameDay: confronti tra date

import { it } from 'date-fns/locale';
// Locale italiano per nomi dei mesi e giorni

import { ChevronLeftIcon, ChevronRightIcon, CalendarDaysIcon } from '@heroicons/react/24/outline';
// Icone usate nell'interfaccia

export default function WeekPicker({ userId }) {//id del responsabile loggato
    const router = useRouter();
    const searchParams = useSearchParams();

    // Recupera la data dall'URL o usa oggi
    const dateParam = searchParams.get('date');
    const referenceDate = dateParam ? new Date(dateParam) : new Date();

    // Stato che controlla se il popup del calendario è aperto o chiuso
    const [isCalendarOpen, setIsCalendarOpen] = useState(false);

    // Stato per il mese visualizzato nel calendario popup
    const [currentMonth, setCurrentMonth] = useState(referenceDate);

    // per referenziare l'elemento calendario nel dom e capire se clicchiamo fuori 
    const calendarRef = useRef(null);

    // Chiudi il calendario se si clicca fuori
    useEffect(() => {
        function handleClickOutside(event) {
            // Se il click è fuori dal calendario, lo chiudiamo
            if (calendarRef.current && !calendarRef.current.contains(event.target)) {//calendarRef.current contiene il riferimento all'elemento calendario
                setIsCalendarOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);//aggiunge event listener per click fuori dal calendario(quando il calendario è aperto)
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);//rimuove event listener per click fuori dal calendario
        };
    }, []);

    // Calcolo range settimana corrente da mostrare
    const start = startOfWeek(referenceDate, { weekStartsOn: 1 }); // lunedì
    const end = endOfWeek(referenceDate, { weekStartsOn: 1 });     // domenica

    // Etichetta testuale della settimana (es. "5 feb - 11 feb 2026")
    const weekLabel = `${format(start, 'd MMM', { locale: it })} - ${format(end, 'd MMM yyyy', { locale: it })}`;

    // Navigazione Settimana (Frecce Esterne)

    // Vai alla settimana precedente
    const handlePrevWeek = () => {
        const prev = subWeeks(referenceDate, 1);
        router.push(`/dashboard/responsabile/${userId}/turni?date=${format(prev, 'yyyy-MM-dd')}`);
    };

    // Vai alla settimana successiva
    const handleNextWeek = () => {
        const next = addWeeks(referenceDate, 1);
        router.push(`/dashboard/responsabile/${userId}/turni?date=${format(next, 'yyyy-MM-dd')}`);
    };

    // Navigazione Calendario (Frecce Interne)
    // Cambia mese visualizzato nel popup
    const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
    const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));

    // Quando clicchi su un giorno nel calendario
    const onDateClick = (day) => {
        // Naviga alla pagina dei turni per quella data
        router.push(`/dashboard/responsabile/${userId}/turni?date=${format(day, 'yyyy-MM-dd')}`);
        // Chiude il calendario
        setIsCalendarOpen(false);
        // Aggiorna il mese visualizzato se necessario
        setCurrentMonth(day);
    };

    // Generazione griglia calendario

    // Inizio e fine del mese corrente
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);

    // Allineiamo l'inizio e la fine alla settimana completa (lunedì-domenica)
    const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

    // Genera tutti i giorni da calendarStart a calendarEnd
    const calendarDays = eachDayOfInterval({
        start: calendarStart,
        end: calendarEnd
    });

    // Nomi abbreviati dei giorni (header calendario)
    const weekDays = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

    return (
        <div className="relative inline-block" ref={calendarRef}>
            {/* Barra principale con frecce e label settimana */}
            <div className="flex items-center space-x-4 bg-white p-2 rounded-lg shadow-sm border">
                <button
                    onClick={handlePrevWeek}
                    className="p-1 hover:bg-gray-100 rounded-full transition-colors"
                    title="Settimana precedente"
                >
                    <ChevronLeftIcon className="w-5 h-5 text-gray-600" />
                </button>

                {/* Bottone centrale che mostra la settimana e apre il calendario */}
                <button
                    onClick={() => setIsCalendarOpen(!isCalendarOpen)}
                    className="font-medium text-gray-900 capitalize flex items-center gap-2 px-2 py-1 hover:bg-gray-50 rounded-md transition-colors"
                >
                    <CalendarDaysIcon className="w-5 h-5 text-gray-500" />
                    {weekLabel}
                </button>

                <button
                    onClick={handleNextWeek}
                    className="p-1 hover:bg-gray-100 rounded-full transition-colors"
                    title="Settimana successiva"
                >
                    <ChevronRightIcon className="w-5 h-5 text-gray-600" />
                </button>
            </div>

            {/* Popup Calendario , top full per posizionarlo sotto la barra principale, left 1/2 e -translate-x-1/2 per centrarlo,w-72 per dargli la larghezza rispetto alla barra principale*/}
            {isCalendarOpen && (
                <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 bg-white border border-gray-200 shadow-xl rounded-lg p-4 z-50 w-72">
                    {/* Header Calendario (mese + frecce) */}
                    <div className="flex items-center justify-between mb-4">
                        <button onClick={prevMonth} className="p-1 hover:bg-gray-100 rounded">
                            <ChevronLeftIcon className="w-4 h-4 text-gray-600" />
                        </button>
                        <span className="font-semibold text-gray-800 capitalize">
                            {format(currentMonth, 'MMMM yyyy', { locale: it })}
                        </span>
                        <button onClick={nextMonth} className="p-1 hover:bg-gray-100 rounded">
                            <ChevronRightIcon className="w-4 h-4 text-gray-600" />
                        </button>
                    </div>

                    {/* Giorni Settimana Header */}
                    <div className="grid grid-cols-7 mb-2 text-center">
                        {weekDays.map(d => (
                            <div key={d} className="text-xs font-medium text-gray-500">{d}</div>
                        ))}
                    </div>

                    {/* Griglia Giorni */}
                    <div className="grid grid-cols-7 gap-1">
                        {calendarDays.map((day) => {
                            // Verifica se questo giorno è quello selezionato
                            const isSelected = isSameDay(day, referenceDate);

                            // Verifica se appartiene al mese corrente
                            const isCurrentMonth = isSameMonth(day, currentMonth);
                            //con questa return coloro di grigio i giorni del calendario che non appartengono al mese corrente ed evidenzio il giorno selezionato
                            return (
                                <button
                                    key={day.toISOString()}
                                    onClick={() => onDateClick(day)}
                                    className={`
                                         h-8 w-8 text-sm rounded-full flex items-center justify-center transition-colors
                                         ${!isCurrentMonth ? 'text-gray-300' : 'text-gray-700'}
                                         ${isSelected ? 'bg-blue-600 text-white font-bold hover:bg-blue-700' : 'hover:bg-gray-100'} 
                                     `}
                                >
                                    {format(day, 'd')}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
