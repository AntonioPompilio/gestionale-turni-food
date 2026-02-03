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
        const tipo = formData.get('tipo'); // "LAVORO" oppure "PAUSA"
        const oraInizioStr = formData.get('oraInizio'); // stringa data/ora (tipicamente ISO)
        const oraFineStr = formData.get('oraFine');     // stringa data/ora (tipicamente ISO)
        const note = formData.get('note');

        // idReparto è opzionale perche' non tutti i turni hanno un reparto associato
        const idRepartoStr = formData.get('idReparto');
        const idReparto = idRepartoStr ? parseInt(idRepartoStr) : null;

        // Attivita opzionale (commentato: da implementare se serve)
        // const idAttivita = ...

        // 3) Validazione base: campi obbligatori
        if (!idTurno || !tipo || !oraInizioStr || !oraFineStr) {
            return { message: 'Dati mancanti.', success: false };
        }

        // Converte le stringhe in Date
        const start = new Date(oraInizioStr);
        const end = new Date(oraFineStr);

        // Controllo: start deve essere < end
        if (start >= end) {
            return {
                message: 'L\'ora di inizio deve essere precedente all\'ora di fine.',
                success: false
            };
        }

        // 4) Validation 1: il sottoturno deve stare dentro il turno principale
        // Recupera il turno e tutti i sottoturni già presenti (servono per controllare sovrapposizioni)
        const turno = await prisma.turno.findUnique({
            where: { idTurno },
            include: { sottoturni: true }
        });

        if (!turno) {
            return { message: 'Turno pass non trovato.', success: false };
        }

        // Se il sottoturno esce fuori dall'intervallo del turno principale, blocca
        if (start < new Date(turno.oraInizio) || end > new Date(turno.oraFine)) {
            return {
                message: 'Il sottoturno deve essere all\'interno dell\'orario del turno principale.',
                success: false
            };
        }

        // 5) Validation 2: no sovrapposizioni con altri sottoturni dello stesso turno
        // Se stai modificando un sottoturno esistente, lo escludi dal check.
        const idSottoturnoStr = formData.get('idSottoturno');
        const idSottoturno = idSottoturnoStr ? parseInt(idSottoturnoStr) : null;

        const overlaps = turno.sottoturni.some(sub => {
            // Se stiamo editando e questo è proprio il sottoturno che stiamo modificando,
            // non lo consideriamo nella verifica delle sovrapposizioni.
            if (idSottoturno && sub.idSottoturno === idSottoturno) return false;

            const s = new Date(sub.oraInizio);
            const e = new Date(sub.oraFine);

            // Overlap standard: (A.start < B.end) && (A.end > B.start)
            return (start < e && end > s);
        });

        if (overlaps) {
            return { message: 'Sovrapposizione con un altro sottoturno esistente.', success: false };
        }

        // 6) Se idSottoturno esiste -> UPDATE, altrimenti -> CREATE
        if (idSottoturno) {
            // Update sottoturno esistente
            await prisma.sottoturno.update({
                where: { idSottoturno },
                data: {
                    tipo,
                    oraInizio: start,
                    oraFine: end,
                    note,
                    idReparto,
                    // idAttivita
                }
            });
        } else {
            // Create nuovo sottoturno
            await prisma.sottoturno.create({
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
        }

        // 7) Revalida la pagina: serve a “refreshare” i dati della route dopo la mutation
        revalidatePath(`/dashboard/responsabile/${session.userId}/turni`);

        return { message: 'Sottoturno salvato con successo.', success: true };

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
