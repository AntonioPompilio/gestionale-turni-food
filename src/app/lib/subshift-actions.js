'use server'; // Indica che questo file contiene Server Actions (anche se di default lo sono)

import prisma from './prisma';          // Client Prisma per parlare con il database
import { verifySession } from './session'; // Funzione per verificare chi è loggato e con quale ruolo
import { revalidatePath } from 'next/cache'; // Serve a revalidare le pagine in Next.js

/**
 * Crea o aggiorna un sottoturno (es. PAUSA o LAVORO) associato a un turno principale.
 * È una Server Action: gira sul server e riceve i dati tramite FormData.
 *
 * @param {*} prevState - Stato precedente (tipico delle Server Actions con useFormState).
 * @param {FormData} formData - Dati del form.
 * @returns {Promise<{message: string, success: boolean}>}
 */
export async function saveSubShift(prevState, formData) {//prevState è lo stato precedente, formData sono i dati del form
    // ------------------------------------------------------------------
    // 1) AUTORIZZAZIONE
    // Solo un utente con ruolo RESPONSABILE può creare/modificare sottoturni
    // ------------------------------------------------------------------
    const session = await verifySession(); // Recupera la sessione dell'utente loggato

    // Se non c'è sessione o l'utente non è RESPONSABILE, blocchiamo tutto
    if (!session || session.role !== 'RESPONSABILE') {
        return {
            message: 'Accesso negato: Solo i responsabili possono gestire i sottoturni.',
            success: false
        };
    }

    try {
        // ------------------------------------------------------------------
        // 2) LETTURA DEI DATI DAL FORM
        // Prendiamo i valori inviati dal frontend tramite FormData
        // ------------------------------------------------------------------

        // id del turno "padre" dentro cui vogliamo creare il sottoturno
        const idTurno = parseInt(formData.get('idTurno'));

        // Tipo di sottoturno: "LAVORO" oppure "PAUSA"
        const tipo = formData.get('tipo');

        // Orari di inizio e fine (stringhe ISO YYYY-MM-DDTHH:mm:ss.sss)
        const oraInizioStr = formData.get('oraInizio');
        const oraFineStr = formData.get('oraFine');

        // Eventuali note/testo associato al sottoturno
        const note = formData.get('note');

        // Reparto (può essere null)
        const idRepartoStr = formData.get('idReparto');
        const idReparto = idRepartoStr ? parseInt(idRepartoStr) : null;

        // ------------------------------------------------------------------
        // 3) VALIDAZIONE BASE DEI DATI
        // Verifichiamo che i campi essenziali siano presenti
        // ------------------------------------------------------------------
        if (!idTurno || !tipo || !oraInizioStr || !oraFineStr) {
            return { message: 'Dati mancanti.', success: false };
        }

        // Converto le stringhe in oggetti Date
        const start = new Date(oraInizioStr);
        const end = new Date(oraFineStr);

        // Controllo logico: l'inizio deve essere prima della fine
        if (start >= end) {
            return { message: 'L\'ora di inizio deve essere precedente all\'ora di fine.', success: false };
        }

        // ------------------------------------------------------------------
        // 4) VERIFICHE SUL TURNO PADRE (IL CONTENITORE)
        // Recuperiamo il turno principale dal database
        // includendo anche i suoi sottoturni
        // ------------------------------------------------------------------
        const turno = await prisma.turno.findUnique({
            where: { idTurno },
            include: { sottoturni: true }
        });

        // Se non esiste, errore
        if (!turno) {
            return { message: 'Turno padre non trovato.', success: false };
        }

        // Il nuovo sottoturno deve essere DENTRO il turno padre
        if (start < new Date(turno.oraInizio) || end > new Date(turno.oraFine)) {
            return {
                message: 'Il sottoturno deve essere all\'interno dell\'orario del turno principale.',
                success: false
            };
        }

        // ------------------------------------------------------------------
        // 5) GESTIONE SOVRAPPOSIZIONI (OVERLAP RESOLUTION)
        //
        // Qui non blocchiamo se c'è sovrapposizione:
        // invece "adattiamo" (tagliamo, eliminiamo o dividiamo) i sottoturni esistenti
        // in modo che il NUOVO sottoturno prevalga.
        //
        // Usiamo una TRANSAZIONE per garantire atomicità:
        // o tutto va a buon fine, o niente viene salvato.
        // ------------------------------------------------------------------
        await prisma.$transaction(async (tx) => {

            // Cicliamo su tutti i sottoturni già esistenti nel turno
            for (const sub of turno.sottoturni) {
                const subStart = new Date(sub.oraInizio);
                const subEnd = new Date(sub.oraFine);

                // Controllo di sovrapposizione:
                // c'è overlap se:
                // subStart < end  E  subEnd > start
                if (subStart < end && subEnd > start) {

                    // ------------------------------------------------------
                    // CASO A: il vecchio sottoturno è completamente DENTRO il nuovo
                    // vecchio: |---|
                    // nuovo:   |-------|
                    // Azione: ELIMINO il vecchio
                    // ------------------------------------------------------
                    if (subStart >= start && subEnd <= end) {
                        await tx.sottoturno.delete({
                            where: { idSottoturno: sub.idSottoturno }
                        });
                    }

                    // ------------------------------------------------------
                    // CASO B: sovrapposizione a SINISTRA
                    // vecchio: |-------|
                    // nuovo:       |-------|
                    // Azione: ACCORCIO la fine del vecchio
                    // ------------------------------------------------------
                    else if (subStart < start && subEnd > start && subEnd <= end) {
                        await tx.sottoturno.update({
                            where: { idSottoturno: sub.idSottoturno },
                            data: { oraFine: start }
                        });
                    }

                    // ------------------------------------------------------
                    // CASO C: sovrapposizione a DESTRA
                    // vecchio:       |-------|
                    // nuovo:   |-------|
                    // Azione: ACCORCIO l'inizio del vecchio
                    // ------------------------------------------------------
                    else if (subStart >= start && subStart < end && subEnd > end) {
                        await tx.sottoturno.update({
                            where: { idSottoturno: sub.idSottoturno },
                            data: { oraInizio: end }
                        });
                    }

                    // ------------------------------------------------------
                    // CASO D: SPLIT (divisione in due)
                    //
                    // vecchio: |---------------|
                    // nuovo:       |-------|
                    //
                    // Azione:
                    // 1) accorcio il vecchio fino a start (parte sinistra)
                    // 2) creo un NUOVO sottoturno per la parte destra rimanente
                    // ------------------------------------------------------
                    else if (subStart < start && subEnd > end) {

                        // 1) Modifico il sottoturno esistente (parte sinistra)
                        await tx.sottoturno.update({
                            where: { idSottoturno: sub.idSottoturno },
                            data: { oraFine: start }
                        });

                        // 2) Creo un nuovo sottoturno per la parte destra
                        await tx.sottoturno.create({
                            data: {
                                idTurno: sub.idTurno,
                                tipo: sub.tipo,
                                oraInizio: end,
                                oraFine: subEnd, // mantengo la fine originale
                                note: sub.note,
                                idReparto: sub.idReparto,

                            }
                        });
                    }
                }
            }

            // ------------------------------------------------------------------
            // 6) CREAZIONE DEL NUOVO SOTTOTURNO
            //
            // Questo è il sottoturno che l'utente ha appena inviato.
            // Viene creato DOPO aver sistemato tutte le sovrapposizioni.
            // ------------------------------------------------------------------
            await tx.sottoturno.create({
                data: {
                    idTurno,
                    tipo,
                    oraInizio: start,
                    oraFine: end,
                    note,
                    idReparto,

                }
            });
        });

        // ------------------------------------------------------------------
        // 7) REVALIDA DELLA PAGINA
        //
        // Dice a Next.js di ricaricare i dati della pagina dei turni,
        // così il frontend vede subito le modifiche.
        // ------------------------------------------------------------------
        revalidatePath(`/dashboard/responsabile/${session.userId}/turni`);

        return { message: 'Sottoturno salvato con sovrascrittura.', success: true };

    } catch (error) {
        // Se qualcosa va storto, logghiamo l'errore e ritorniamo errore generico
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

    // ------------------------------------------------------------------
    // 1) AUTORIZZAZIONE
    // Solo RESPONSABILE può eliminare sottoturni
    // ------------------------------------------------------------------
    const session = await verifySession();

    if (!session || session.role !== 'RESPONSABILE') {
        return { message: 'Accesso negato.', success: false };
    }

    try {
        // ------------------------------------------------------------------
        // 2) CANCELLAZIONE DAL DATABASE
        // ------------------------------------------------------------------
        await prisma.sottoturno.delete({
            where: { idSottoturno }
        });

        // ------------------------------------------------------------------
        // 3) REVALIDA DELLA PAGINA DEI TURNI
        // ------------------------------------------------------------------
        revalidatePath(`/dashboard/responsabile/${responsabileId}/turni`);

        return { message: 'Sottoturno eliminato.', success: true };

    } catch (error) {
        console.error('Delete SubShift Error:', error);
        return { message: 'Errore durante l\'eliminazione.', success: false };
    }
}
