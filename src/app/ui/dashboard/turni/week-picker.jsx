'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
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
import { it } from 'date-fns/locale';
import { ChevronLeftIcon, ChevronRightIcon, CalendarDaysIcon } from '@heroicons/react/24/outline';

export default function WeekPicker({ userId }) {
    const router = useRouter();
    const searchParams = useSearchParams();

    // Recupera la data dall'URL o usa oggi
    const dateParam = searchParams.get('date');
    const referenceDate = dateParam ? new Date(dateParam) : new Date();

    const [isCalendarOpen, setIsCalendarOpen] = useState(false);
    // Stato per il mese visualizzato nel calendario popup
    const [currentMonth, setCurrentMonth] = useState(referenceDate);

    const calendarRef = useRef(null);

    // Chiudi il calendario se si clicca fuori
    useEffect(() => {
        function handleClickOutside(event) {
            if (calendarRef.current && !calendarRef.current.contains(event.target)) {
                setIsCalendarOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    // Calcolo range settimana corrente da mostrare
    const start = startOfWeek(referenceDate, { weekStartsOn: 1 });
    const end = endOfWeek(referenceDate, { weekStartsOn: 1 });
    const weekLabel = `${format(start, 'd MMM', { locale: it })} - ${format(end, 'd MMM yyyy', { locale: it })}`;

    // Navigazione Settimana (Frecce Esterne)
    const handlePrevWeek = () => {
        const prev = subWeeks(referenceDate, 1);
        router.push(`/dashboard/responsabile/${userId}/turni?date=${format(prev, 'yyyy-MM-dd')}`);
    };

    const handleNextWeek = () => {
        const next = addWeeks(referenceDate, 1);
        router.push(`/dashboard/responsabile/${userId}/turni?date=${format(next, 'yyyy-MM-dd')}`);
    };

    // Navigazione Calendario (Frecce Interne)
    const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
    const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));

    const onDateClick = (day) => {
        router.push(`/dashboard/responsabile/${userId}/turni?date=${format(day, 'yyyy-MM-dd')}`);
        setIsCalendarOpen(false);
        setCurrentMonth(day); // Aggiorna anche il mese se necessario
    };

    // Generazione griglia calendario
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

    const calendarDays = eachDayOfInterval({
        start: calendarStart,
        end: calendarEnd
    });

    const weekDays = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

    return (
        <div className="relative inline-block" ref={calendarRef}>
            <div className="flex items-center space-x-4 bg-white p-2 rounded-lg shadow-sm border">
                <button
                    onClick={handlePrevWeek}
                    className="p-1 hover:bg-gray-100 rounded-full transition-colors"
                    title="Settimana precedente"
                >
                    <ChevronLeftIcon className="w-5 h-5 text-gray-600" />
                </button>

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

            {/* Popup Calendario */}
            {isCalendarOpen && (
                <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 bg-white border border-gray-200 shadow-xl rounded-lg p-4 z-50 w-72">
                    {/* Header Calendario */}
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
                            const isSelected = isSameDay(day, referenceDate);
                            const isCurrentMonth = isSameMonth(day, currentMonth);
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
