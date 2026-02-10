'use client';

import React, { useMemo, useState } from 'react';//useMemo per memorizzare i dati e non ricalcolarli ad ogni render
import { format, differenceInMinutes, addMinutes, startOfDay } from 'date-fns';
import { saveSubShift, deleteSubShift } from '@/app/lib/subshift-actions';

export default function EditSubShiftTimeline({ date, initialEmployees, departments, responsableId }) {
    // -------------------------------------------------------------------------
    // 1) CALCOLO SLOT (timeline a step di 30 minuti), per ASSEGNARE LA LINEA DEGLI ORARI IN MANIERA DINAMICA
    // - trova l'orario minimo e massimo tra tutti i turni del giorno
    // - crea un array di Date: [start, start+30m, start+60m, ...]
    // - useMemo serve per memorizzare i dati e non ricalcolarli ad ogni render, in questo caso i dati sono gli slot
    // -------------------------------------------------------------------------
    const { startHour, endHour, slots } = useMemo(() => {
        let minTime = 24 * 60; // minuti minimi (inizialmente 24h)
        let maxTime = 0;       // minuti massimi



        // Scorre tutti i turni per trovare l'ora di inizio e fine turno, per costruire il range orario dei turni dinamicamente
        initialEmployees.forEach(emp => {
            emp.turni.forEach(t => {
                const s = new Date(t.oraInizio);
                const e = new Date(t.oraFine);

                const sMins = s.getHours() * 60 + s.getMinutes();
                const eMins = e.getHours() * 60 + e.getMinutes();

                if (sMins < minTime) minTime = sMins;//trova l'ora minima tra tutti i turni
                if (eMins > maxTime) maxTime = eMins;//trova l'ora massima tra tutti i turni
            });
        });

        // Converte min/max minuti in ore intere (inizio arrotondato per difetto, fine arrotondata per eccesso)
        let startH = Math.floor(minTime / 60);
        let endH = Math.ceil(maxTime / 60);

        // Vincoli "minimi" di visualizzazione: se i turni partono tardi, comunque mostra da 8
        if (startH > 8) startH = 8;
        // e se finiscono presto, comunque mostra fino a 18
        if (endH < 18) endH = 18;

        // Costruisce gli slot da 30 minuti
        const slotsArr = [];
        const baseDate = startOfDay(new Date(date)); // 00:00 del giorno
        baseDate.setHours(startH, 0, 0, 0);          // imposta l'ora di inizio timeline

        const totalMinutes = (endH - startH) * 60; //calcola il numero totale di minuti tra l'ora di inizio e l'ora di fine
        const totalSlots = totalMinutes / 30; // slot da 30 minuti

        // <= per includere anche l'ultima "tacca" (utile per i calcoli percentuali)
        for (let i = 0; i <= totalSlots; i++) {
            slotsArr.push(addMinutes(baseDate, i * 30));
        }

        return { startHour: startH, endHour: endH, slots: slotsArr };
    }, [initialEmployees, date]);

    // -------------------------------------------------------------------------
    // 2) STATE
    // selection: definisce l'intervallo selezionato (inizio/fine) per creare il sottoturno e il metodo associato per gestire la selezione
    // modalOpen: apertura modale
    // modalData: dati del form modale (tipo, reparto, note)
    // errorMsg: messaggi di errore (validazioni)
    // isSaving: blocca UI durante save/delete
    // -------------------------------------------------------------------------
    const [selection, setSelection] = useState(null);
    // selection esempio:
    // { empId, startSlot: Date, endSlot: Date, idTurno: number }

    const [modalOpen, setModalOpen] = useState(false);
    const [modalData, setModalData] = useState({ tipo: 'LAVORO', idReparto: '', note: '' });
    const [errorMsg, setErrorMsg] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    // -------------------------------------------------------------------------
    // 3) CLICK LOGIC: selezione intervallo
    // - 1° click: salva startSlot
    // - 2° click: calcola endSlot e apre modale
    // Controlli:
    // - deve esserci un turno principale in quello slot
    // - selezione deve stare dentro turno principale
    // - non deve sovrapporsi a sottoturni esistenti
    // -------------------------------------------------------------------------
    const handleSlotClick = (empId, slotDate, parentTurnoId) => {
        setErrorMsg('');

        // se non c'è un turno "padre" in quello slot, non si può creare un sottoturno
        if (!parentTurnoId) return;

        // Caso 1: nessuna selezione o dipendente diverso -> inizia nuova selezione
        if (!selection || selection.empId !== empId) {
            setSelection({ empId, startSlot: slotDate, endSlot: null, idTurno: parentTurnoId });
            return;
        }

        // Caso 2: avevi già start ed end (selezione completa) -> reset e riparti(nel caso in cui chiudo il popup e clicco fuori dal popup per chiuderlo, la selezione viene resettata)
        if (selection.endSlot) {
            setSelection({ empId, startSlot: slotDate, endSlot: null, idTurno: parentTurnoId });
            return;
        }

        // Caso 3: hai già lo start, questo click è la fine potenziale
        const start = selection.startSlot;
        const end = slotDate;

        // Garantisce start < end (se l'utente clicca "a ritroso", scambia)
        let actualStart = start;
        let actualEnd = end;
        if (end < start) {
            actualStart = end;
            actualEnd = start;
        }

        // IMPORTANTISSIMO: qui includi lo slot finale.(PERCHE' SE SELEZIONO FINO A 11(CASELLA DELLE 11 PIENE), considererò anche la mezz'ora fino allo slot successivo)
        // Se clicchi 10:00 e poi 11:00, vuoi includere anche lo slot 11:00–11:30.
        // Per questo fai end + 30 minuti.
        const effectiveEnd = addMinutes(actualEnd, 30);

        // Recupera il turno padre e i sottoturni per fare controlli (bounds + overlap)
        const emp = initialEmployees.find(e => e.idUtente === empId);//trova il dipendente
        const shift = emp.turni.find(t => t.idTurno === parentTurnoId);//trova il turno padre

        // Controllo: la selezione deve stare dentro oraInizio/oraFine del turno padre
        if (actualStart < new Date(shift.oraInizio) || effectiveEnd > new Date(shift.oraFine)) {
            setErrorMsg('Selezione fuori dai limiti del turno.');
            setSelection(null);
            return;
        }

        // Se tutto ok, salva selezione completa e apre modale
        setSelection({//setto il sottoturno selezionato per l'employee
            empId,
            startSlot: actualStart,
            endSlot: effectiveEnd,
            idTurno: parentTurnoId
        });

        setModalOpen(true);
        setModalData({ tipo: 'LAVORO', idReparto: '', note: '' });//imposta i dati del form modale
    };

    // -------------------------------------------------------------------------
    // 4) SALVATAGGIO: chiama server action saveSubShift
    // - costruisce FormData come vuole la server action
    // - passa oraInizio/oraFine come ISO string (toISOString())
    // -------------------------------------------------------------------------
    const handleSave = async () => {
        if (!selection) return;

        setIsSaving(true);//imposta lo stato di salvataggio

        const formData = new FormData();
        formData.append('idTurno', selection.idTurno);
        formData.append('tipo', modalData.tipo);
        formData.append('oraInizio', selection.startSlot.toISOString());
        formData.append('oraFine', selection.endSlot.toISOString());

        if (modalData.note) formData.append('note', modalData.note);//Se ci sono note le aggiunge

        // idReparto richiesto solo se tipo=LAVORO
        if (modalData.tipo === 'LAVORO' && modalData.idReparto) {
            formData.append('idReparto', modalData.idReparto);
        }

        const res = await saveSubShift(null, formData);//chiama la server action saveSubShift(in subshift-action.js)

        setIsSaving(false);//imposta lo stato di salvataggio

        if (res.success) {
            // Chiude modale e reset selezione.
            //  la UI si aggiornerà perché sul server faremo revalidatePath nella server action
            setModalOpen(false);
            setSelection(null);
        } else {
            setErrorMsg(res.message);//imposta il messaggio di errore
        }
    };

    // -------------------------------------------------------------------------
    // 5) ELIMINAZIONE: clic su sottoturno -> confirm -> server action deleteSubShift
    // -------------------------------------------------------------------------
    const handleDelete = async (subId) => {
        if (!confirm('Eliminare questo sottoturno?')) return;

        setIsSaving(true);//imposta lo stato di salvataggio
        await deleteSubShift(subId, responsableId);//chiama la server action deleteSubShift
        setIsSaving(false);//imposta lo stato di salvataggio
    };

    // -------------------------------------------------------------------------
    // 6) UTILITY: colore dei blocchi sottoturno
    // - PAUSA = rosso
    // - LAVORO: colore in base al nome reparto
    // -------------------------------------------------------------------------
    const getBlockColor = (subshift) => {
        if (subshift.tipo === 'PAUSA') return 'bg-red-500 text-white';

        const deptName = subshift.reparto?.nome?.toLowerCase() || '';
        if (deptName.includes('bar')) return 'bg-green-600 text-white';
        if (deptName.includes('ristorante')) return 'bg-yellow-600 text-white';
        if (deptName.includes('bistrot')) return 'bg-blue-500 text-white';

        return 'bg-gray-400 text-white';
    };

    // -------------------------------------------------------------------------
    // 7) RENDER PRINCIPALE
    // Tabella:
    // - header: orari degli slot
    // - righe: dipendenti
    // Ogni riga ha un "contenitore" con 3 layer:
    //   Layer 0: gap non assegnati (grigio)
    //   Layer 1: griglia slot cliccabile (se dentro un turno)
    //   Layer 2: sottoturni esistenti (blocchi colorati cliccabili per eliminare)
    // + modale per inserire dettagli del sottoturno nuovo
    // -------------------------------------------------------------------------
    return (
        <div className="w-full relative">
            {/* Se c’è un errore (errorMsg), mostra un riquadro rosso con il messaggio; cliccando sulla X a destra, l’errore viene cancellato e il riquadro sparisce*/}
            {errorMsg && (
                <div className="mb-4 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative">
                    {errorMsg}
                    <span
                        className="absolute top-0 bottom-0 right-0 px-4 py-3"
                        onClick={() => setErrorMsg('')}
                    >
                        <svg className="fill-current h-6 w-6 text-red-500" role="button" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                            <title>Close</title>
                            <path d="M14.348 14.849a1.2 1.2 0 0 1-1.697 0L10 11.819l-2.651 3.029a1.2 1.2 0 1 1-1.697-1.697l2.758-3.15-2.759-3.152a1.2 1.2 0 1 1 1.697-1.697L10 8.183l2.651-3.031a1.2 1.2 0 1 1 1.697 1.697l-2.758 3.152 2.758 3.15a1.2 1.2 0 0 1 0 1.698z" />
                        </svg>
                    </span>
                </div>
            )}

            <div className="w-full bg-white rounded-lg shadow border border-gray-200">
                <table className="w-full border-collapse">
                    <thead className="bg-gray-50">
                        <tr>
                            {/* colonna dipendente sticky */}
                            <th className="sticky left-0 top-0 z-50 bg-gray-100 border-b border-r border-gray-300 px-4 py-2 min-w-[200px] text-left text-sm font-semibold text-gray-700">
                                Dipendente
                            </th>

                            {/* intestazione orari slot */}
                            {slots.map((slot, index) => (
                                <th
                                    key={index}
                                    className="sticky top-0 z-40 bg-gray-50 border-b border-r border-gray-200 px-1 py-2 min-w-[40px] text-xs text-gray-500 font-medium"
                                >
                                    {format(slot, 'HH:mm')}
                                </th>
                            ))}
                        </tr>
                    </thead>

                    <tbody>
                        {initialEmployees.map(emp => (//stampo tutti i dipendenti che lavorano quel giorno
                            <tr key={emp.idUtente} className="hover:bg-gray-50">
                                {/* nome dipendente sticky */}
                                <td className="sticky left-0 z-30 bg-white border-b border-r border-gray-300 px-4 py-3 font-medium text-gray-900 text-sm whitespace-nowrap">
                                    {emp.cognome} {emp.nome}
                                </td>

                                {/* cella unica che contiene tutta la timeline (layer assoluti) */}
                                <td colSpan={slots.length} className="p-0 border-b border-gray-100 relative h-12">
                                    <div className="relative w-full h-full">

                                        {/* ------------------ Layer 0: GAP NON ASSEGNATI ------------------ */}
                                        {/* Per ogni turno padre, calcola i "buchi" non coperti da sottoturni */}
                                        {emp.turni.map(t => {
                                            const shiftStart = new Date(t.oraInizio);
                                            const shiftEnd = new Date(t.oraFine);

                                            // gaps = intervalli dentro il turno non coperti da sottoturni
                                            const gaps = [];
                                            let currentPointer = shiftStart;

                                            // Sottoturni ordinati per oraInizio
                                            const sortedSubs = [...t.sottoturni].sort(
                                                (a, b) => new Date(a.oraInizio) - new Date(b.oraInizio)
                                            );

                                            sortedSubs.forEach(sub => {
                                                const subStart = new Date(sub.oraInizio);
                                                const subEnd = new Date(sub.oraFine);

                                                // se tra currentPointer e subStart c'è spazio, è un gap
                                                if (subStart > currentPointer) {
                                                    gaps.push({ start: currentPointer, end: subStart });
                                                }

                                                // sposta il puntatore in avanti
                                                if (subEnd > currentPointer) {
                                                    currentPointer = subEnd;
                                                }
                                            });

                                            // gap finale dopo l'ultimo sottoturno
                                            if (currentPointer < shiftEnd) {
                                                gaps.push({ start: currentPointer, end: shiftEnd });
                                            }

                                            // Renderizza i gap come blocchi grigi
                                            return gaps.map((gap, gIdx) => {//disegna i gap come blocchi grigi
                                                const timelineStart = slots[0];//primo slot
                                                const timelineEnd = slots[slots.length - 1];//ultimo slot
                                                const totalDuration = differenceInMinutes(timelineEnd, timelineStart);//durata totale

                                                const startOffset = differenceInMinutes(gap.start, timelineStart);//offset del gap
                                                const duration = differenceInMinutes(gap.end, gap.start);//durata del gap

                                                if (duration <= 0) return null;

                                                const leftPct = (startOffset / totalDuration) * 100;//percentuale di partenza
                                                const widthPct = (duration / totalDuration) * 100;//percentuale di larghezza

                                                return (
                                                    <div
                                                        key={`gap-${t.idTurno}-${gIdx}`}
                                                        className="absolute top-2 bottom-2 rounded-sm bg-gray-200 text-gray-500 text-[10px] flex items-center justify-center shadow-sm pointer-events-none border border-gray-300 border-dashed"
                                                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                                                    >
                                                        {duration >= 60 ? 'Non assegnato' : ''}
                                                    </div>
                                                );
                                            });
                                        })}

                                        {/* ------------------ Layer 1: GRIGLIA SLOT CLICCABILE ------------------ */}
                                        <div className="absolute inset-0 flex h-full w-full">
                                            {slots.map((slot, i) => {
                                                // Trova il turno padre che copre questo slot
                                                const shift = emp.turni.find(t => {
                                                    const s = new Date(t.oraInizio);
                                                    const e = new Date(t.oraFine);
                                                    return slot >= s && slot < e;
                                                });

                                                // cliccabile solo se esiste un turno padre
                                                const isClickable = !!shift;

                                                // evidenzia lo slot di start selezionato
                                                const isSelected =
                                                    selection &&
                                                    selection.empId === emp.idUtente &&
                                                    selection.startSlot.getTime() === slot.getTime();

                                                return (
                                                    <div
                                                        key={i}
                                                        className={`flex-1 border-r border-gray-100 h-full transition-colors ${!isClickable
                                                            ? 'bg-gray-100 bg-opacity-50 cursor-not-allowed'//rende non cliccabili gli slot che non sono coperti da turni
                                                            : 'cursor-crosshair hover:bg-blue-50 hover:bg-opacity-50'//cambia il cursore e assegna sfumatura azzurra allo slot cliccato(all'hover)
                                                            } ${isSelected ? '!bg-blue-300 !bg-opacity-50' : ''}`}//da sfondo azzurro allo slot cliccato
                                                        onClick={() =>
                                                            isClickable && handleSlotClick(emp.idUtente, slot, shift.idTurno)//gestisce il click sullo slot
                                                        }
                                                        title={isClickable ? format(slot, 'HH:mm') : ''}//mostra l'ora dello slot cliccato
                                                    />
                                                );
                                            })}
                                        </div>

                                        {/* ------------------ Layer 2: BLOCCHI SOTTOTURNI ESISTENTI ------------------ */}
                                        {emp.turni.map(turno =>
                                            turno.sottoturni.map(sub => {
                                                const sDate = new Date(sub.oraInizio);//data di inizio del sottoturno
                                                const eDate = new Date(sub.oraFine);//data di fine del sottoturno

                                                const timelineStart = slots[0];//data di inizio della timeline
                                                const timelineEnd = slots[slots.length - 1];//data di fine della timeline

                                                const totalDuration = differenceInMinutes(timelineEnd, timelineStart);//durata totale della timeline
                                                const startOffset = differenceInMinutes(sDate, timelineStart);//offset di inizio del sottoturno
                                                const duration = differenceInMinutes(eDate, sDate);//durata del sottoturno

                                                const leftPct = (startOffset / totalDuration) * 100;//percentuale di inizio del sottoturno
                                                const widthPct = (duration / totalDuration) * 100;//percentuale di durata del sottoturno

                                                return (
                                                    <div
                                                        key={sub.idSottoturno}
                                                        className={`absolute top-2 bottom-2 rounded-sm text-xs flex items-center justify-between overflow-hidden px-1 shadow-sm ${getBlockColor(sub)} z-20 pointer-events-none group`}//colore del blocco del sottoturno
                                                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}//posizione e larghezza del blocco del sottoturno
                                                        title="Sottoturno"
                                                    >
                                                        {/* se il sottoturno è una pausa, mostra "pausa", altrimenti mostra il reparto , truncate taglia il testo se è troppo corto*/}
                                                        <span className="truncate flex-1">
                                                            {sub.tipo === 'PAUSA' ? 'pausa' : (sub.note || sub.reparto?.nome)}
                                                        </span>

                                                        {/* Delete button - visibile sempre o on hover, ma deve essere cliccabile (pointer-events-auto) */}
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();//ferma la propagazione dell'evento, in modo che il click non venga gestito dal layer sottostante(in questo caso selezionerebbe uno slot)
                                                                handleDelete(sub.idSottoturno);//gestisce il click sul pulsante di eliminazione
                                                            }}
                                                            className="ml-1 text-white hover:text-red-200 pointer-events-auto opacity-0 group-hover:opacity-100 transition-opacity"
                                                            title="Elimina"
                                                        >
                                                            {/* icona di eliminazione */}
                                                            <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                                            </svg>
                                                        </button>
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* ------------------ MODALE CREAZIONE SOTTOTURNO ------------------ */}
            {modalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 sm:p-6"
                    aria-labelledby="modal-title"
                    role="dialog"
                    aria-modal="true"
                >
                    {/* Backdrop: clic -> chiude modale */}
                    <div
                        className="fixed inset-0 backdrop-blur-sm transition-opacity"
                    />

                    {/* Pannello modale */}
                    <div className="relative bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:max-w-lg w-full mx-auto z-10">
                        <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                            <h3 className="text-lg leading-6 font-medium text-gray-900" id="modal-title">
                                Dettagli Sottoturno
                            </h3>

                            {/* Mostra intervallo selezionato */}
                            <div className="mt-2 text-sm text-gray-500 mb-4">
                                Intervallo: {selection && format(selection.startSlot, 'HH:mm')} - {selection && selection.endSlot && format(selection.endSlot, 'HH:mm')}
                            </div>

                            <div className="space-y-4">
                                {/* Tipo sottoturno */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Tipo</label>
                                    <select
                                        value={modalData.tipo}
                                        onChange={(e) => setModalData({ ...modalData, tipo: e.target.value })}
                                        className="mt-1 block w-full pl-3 pr-10 py-2 text-base text-gray-900 border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
                                    >
                                        <option value="LAVORO">Lavoro</option>
                                        <option value="PAUSA">Pausa</option>
                                    </select>
                                </div>

                                {/* Se LAVORO -> scegli reparto */}
                                {modalData.tipo === 'LAVORO' && (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Reparto</label>
                                        <select
                                            value={modalData.idReparto}
                                            onChange={(e) => setModalData({ ...modalData, idReparto: e.target.value })}
                                            className="mt-1 block w-full pl-3 pr-10 py-2 text-base text-gray-900 border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
                                        >
                                            <option value="">Seleziona Reparto...</option>
                                            {departments.map(d => (
                                                <option key={d.idReparto} value={d.idReparto}>
                                                    {d.nome}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                {/* Note */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Note (opzionale)</label>
                                    <textarea
                                        value={modalData.note}
                                        onChange={(e) => setModalData({ ...modalData, note: e.target.value })}
                                        className="mt-1 shadow-sm focus:ring-blue-500 focus:border-blue-500 block w-full sm:text-sm text-gray-900 border-gray-300 rounded-md"
                                        rows="2"
                                        placeholder="Note aggiuntive..."
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Footer modale: salva / annulla */}
                        <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse border-t border-gray-100">
                            <button
                                type="button"
                                onClick={handleSave}
                                disabled={isSaving || (modalData.tipo === 'LAVORO' && !modalData.idReparto)}
                                className={`w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-blue-600 text-base font-medium text-white hover:bg-blue-700 focus:outline-none sm:ml-3 sm:w-auto sm:text-sm ${isSaving ? 'opacity-50 cursor-not-allowed' : ''
                                    }`}
                            >
                                {isSaving ? 'Salvataggio...' : 'Salva'}
                            </button>

                            <button
                                type="button"
                                onClick={() => { setModalOpen(false); setSelection(null); }}
                                className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
                            >
                                Annulla
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
