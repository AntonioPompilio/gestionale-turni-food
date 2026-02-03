'use server';

import prisma from './prisma';
import { verifySession } from './session';
import { revalidatePath } from 'next/cache';

/**
 * Crea o aggiorna un sottoturno (es. PAUSA o LAVORO) associato a un turno principale.
 * È una Server Action: gira sul server e riceve i dati tramite FormData.
 *
 * @param {*} prevState - Stato precedente (tipico delle Server Actions con useFormState).
 * @param {FormData} formData - Dati del form.
 * @returns {Promise<{message: string, success: boolean}>}
 */
export async function saveSubShift(prevState, formData) {
    // 1) Autorizzazione: solo RESPONSABILE
    const session = await verifySession();
    if (!session || session.role !== 'RESPONSABILE') {
        return {
            message: 'Accesso negato: Solo i responsabili possono gestire i sottoturni.',
            success: false
        };
    }

    try {
        // 2) Lettura dati dal form
        const idTurno = parseInt(formData.get('idTurno'));
        // Se stiamo modificando un sottoturno esistente, abbiamo un idSottoturno (NON usato in questa logica di overwrite, ma teniamo traccia)
        // La logica di "overwrite" implica che se seleziono un intervallo, quello vince sugli altri.

        const tipo = formData.get('tipo'); // "LAVORO" oppure "PAUSA"
        const oraInizioStr = formData.get('oraInizio');
        const oraFineStr = formData.get('oraFine');
        const note = formData.get('note');

        const idRepartoStr = formData.get('idReparto');
        const idReparto = idRepartoStr ? parseInt(idRepartoStr) : null;

        // 3) Validazione base
        if (!idTurno || !tipo || !oraInizioStr || !oraFineStr) {
            return { message: 'Dati mancanti.', success: false };
        }

        const start = new Date(oraInizioStr);
        const end = new Date(oraFineStr);

        if (start >= end) {
            return { message: 'L\'ora di inizio deve essere precedente all\'ora di fine.', success: false };
        }

        // 4) Verifiche sul turno principale (il contenitore)
        const turno = await prisma.turno.findUnique({
            where: { idTurno },
            include: { sottoturni: true }
        });

        if (!turno) {
            return { message: 'Turno padre non trovato.', success: false };
        }

        // Il nuovo sottoturno deve stare dentro il turno padre
        if (start < new Date(turno.oraInizio) || end > new Date(turno.oraFine)) {
            return {
                message: 'Il sottoturno deve essere all\'interno dell\'orario del turno principale.',
                success: false
            };
        }

        // 5) GESTIONE SOVRAPPOSIZIONI (OVERLAP RESOLUTION)
        // Invece di bloccare, adattiamo i sottoturni esistenti.

        // Eseguiamo tutto in una transazione per atomicità
        await prisma.$transaction(async (tx) => {

            // Ciclo su tutti i sottoturni esistenti per vedere se si sovrappongono al NUOVO range [start, end]
            for (const sub of turno.sottoturni) {
                const subStart = new Date(sub.oraInizio);
                const subEnd = new Date(sub.oraFine);

                // Controllo se c'è sovrapposizione
                // Condizione overload: (subStart < end) && (subEnd > start)
                if (subStart < end && subEnd > start) {

                    // Caso A: Il sottoturno esistente è COMPLETAMENTE DENTRO il nuovo intervallo
                    // vecchio: |---|
                    // nuovo: |-------|
                    // Azione: CANCELLA il vecchio
                    if (subStart >= start && subEnd <= end) {
                        await tx.sottoturno.delete({
                            where: { idSottoturno: sub.idSottoturno }
                        });
                    }

                    // Caso B: Sovrapposizione a SINISTRA (la fine del vecchio entra nell'inizio del nuovo)
                    // vecchio: |-------|
                    // nuovo:       |-------|
                    // Azione: ACCORCIA la fine del vecchio
                    else if (subStart < start && subEnd > start && subEnd <= end) {
                        await tx.sottoturno.update({
                            where: { idSottoturno: sub.idSottoturno },
                            data: { oraFine: start }
                        });
                    }

                    // Caso C: Sovrapposizione a DESTRA (l'inizio del vecchio entra nella fine del nuovo)
                    // vecchio:       |-------|
                    // nuovo: |-------|
                    // Azione: ACCORCIA l'inizio del vecchio
                    else if (subStart >= start && subStart < end && subEnd > end) {
                        await tx.sottoturno.update({
                            where: { idSottoturno: sub.idSottoturno },
                            data: { oraInizio: end }
                        });
                    }

                    // Caso D: SPLIT (il nuovo intervallo è DENTRO il vecchio, spezzandolo in due)
                    // vecchio: |---------------|
                    // nuovo:       |-------|
                    // Azione: 
                    // 1. Accorcia il vecchio fin dove inizia il nuovo (diventa parte sinistra)
                    // 2. Crea un nuovo pezzo per la parte destra rimanente
                    else if (subStart < start && subEnd > end) {
                        // 1. Modifica esistente (parte sinistra) -> fine = start
                        await tx.sottoturno.update({
                            where: { idSottoturno: sub.idSottoturno },
                            data: { oraFine: start }
                        });

                        // 2. Crea nuovo sottoturno (parte destra) -> inizio = end, fine = vecchio fine
                        // Copia le stesse proprietà del turno originale
                        await tx.sottoturno.create({
                            data: {
                                idTurno: sub.idTurno,
                                tipo: sub.tipo,
                                oraInizio: end,
                                oraFine: subEnd, // la fine originale
                                note: sub.note,
                                idReparto: sub.idReparto,
                                // idAttivita: sub.idAttivita
                            }
                        });
                    }
                }
            }

            // 6) Creazione del NUOVO sottoturno (quello che vince su tutti)
            await tx.sottoturno.create({
                data: {
                    idTurno,
                    tipo,
                    oraInizio: start,
                    oraFine: end,
                    note,
                    idReparto,
                    // idAttivita
                }
            });
        });

        // 7) Revalida
        revalidatePath(`/dashboard/responsabile/${session.userId}/turni`);

        return { message: 'Sottoturno salvato con sovrascrittura.', success: true };

    } catch (error) {
        console.error('Save SubShift Error:', error);
        return { message: 'Errore durante il salvataggio.', success: false };
    }
}

/**
 * Elimina un sottoturno dato il suo id.
 *
 * @param {number} idSottoturno - id del sottoturno da eliminare
 * @param {number} responsabileId - id del responsabile (usato per revalidatePath della pagina corretta)
 * @returns {Promise<{message: string, success: boolean}>}
 */
export async function deleteSubShift(idSottoturno, responsabileId) {
    // 1) Autorizzazione: solo RESPONSABILE
    const session = await verifySession();
    if (!session || session.role !== 'RESPONSABILE') {
        return { message: 'Accesso negato.', success: false };
    }

    try {
        // 2) Delete sul DB
        await prisma.sottoturno.delete({
            where: { idSottoturno }
        });

        // 3) Revalida la pagina dei turni
        revalidatePath(`/dashboard/responsabile/${responsabileId}/turni`);

        return { message: 'Sottoturno eliminato.', success: true };
    } catch (error) {
        console.error('Delete SubShift Error:', error);
        return { message: 'Errore durante l\'eliminazione.', success: false };
    }
}
