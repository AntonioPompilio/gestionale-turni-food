'use server';

import prisma from './prisma';
import { createSession, deleteSession, verifySession } from './session';
import bcrypt from 'bcrypt';
import { redirect } from 'next/navigation';//per il reindirizzamento
import { revalidatePath } from 'next/cache';//per aggiornare la cache della route, quindi se una action modifica i dati di una route, allora posso aggiornare la cache della route
import { verifyGlobalCoverage } from './coverage';


//funzione per autenticare l'utente
export async function authenticate(prevState, formData) {
    //prendo i dati del form   
    const role = formData.get('role');
    const username = formData.get('username');
    const password = formData.get('password');

    let user;
    //faccio la query per trovare l'utente e controllo se esiste
    try {
        user = await prisma.utente.findUnique({
            where: { username },
        });
        //controllo se l'utente esiste
        if (!user) {
            return 'Credenziali non valide.';
        }
        //controllo se la password è corretta, abche compare sarà asincrona perchè è una operazione di hash
        const passwordsMatch = await bcrypt.compare(password, user.password);//confronta la pw inserita(hashandola ) con quella del db
        if (!passwordsMatch) {
            return 'Credenziali non valide.';
        }

        if (user.ruolo !== role) {
            return 'Ruolo selezionato non corretto per questo utente.';
        }

        await createSession(user.idUtente, user.ruolo, user.nome);

    } catch (error) {
        //se c'è un errore di redirect, lo lancio
        if ((error).message.includes('NEXT_REDIRECT')) throw error;
        console.error('Login error:', error);
        return 'Qualcosa è andato storto.';
    }

    // redirect in base al ruolo 
    if (role === 'RESPONSABILE') {
        redirect(`/dashboard/responsabile/${user.idUtente}`);
    } else {
        redirect(`/dashboard/dipendente/${user.idUtente}`);
    }
}


//funzione per logout
export async function logout() {
    await deleteSession();
    redirect('/');
}

// US1: creazione di un dipendente

export async function createEmployee(prevState, formData) {
    const session = await verifySession();
    if (!session || session.role !== 'RESPONSABILE') {
        return 'Accesso negato: Solo i responsabili possono creare dipendenti.';
    }

    const username = formData.get('username');
    const password = formData.get('password');
    const nome = formData.get('nome');
    const cognome = formData.get('cognome');
    const oreContratto = parseInt(formData.get('oreContratto'));
    const qualificheJson = formData.get('qualifiche_json');

    // Departments Levels
    const livBar = parseInt(formData.get('livello_Bar')) || 1;
    const livRist = parseInt(formData.get('livello_Ristorante')) || 1;
    const livBist = parseInt(formData.get('livello_Bistrot')) || 1;
    //per verificare che non venga assegnato un username esistente
    try {
        const existingUser = await prisma.utente.findUnique({ where: { username } });
        if (existingUser) return `L'username "${username}" è già in uso. Scegline un altro.`;

        const passwordHash = await bcrypt.hash(password, 10);
        let qualificheList = [];
        try { qualificheList = JSON.parse(qualificheJson); } catch (e) { qualificheList = []; }
        //transaction indica che l'operazione di creazione del dipendente deve essere fatta in un unico blocco
        await prisma.$transaction(async (tx) => {
            const newUser = await tx.utente.create({
                data: { username, password: passwordHash, nome, cognome, oreContratto, ruolo: 'DIPENDENTE' }
            });
            //ciclo per assegnare le qualifiche al dipendente
            for (const qName of qualificheList) {
                let q = await tx.qualifica.findUnique({ where: { nome: qName } });
                if (!q) q = await tx.qualifica.create({ data: { nome: qName } });
                await tx.dipendenteQualifica.create({
                    data: { idUtente: newUser.idUtente, idQualifica: q.idQualifica }
                });
            }
            //ciclo per assegnare i livelli ai dipendenti
            const departments = ['Bar', 'Ristorante', 'Bistrot'];
            const levels = { 'Bar': livBar, 'Ristorante': livRist, 'Bistrot': livBist };
            for (const deptName of departments) {
                const dept = await tx.reparto.findUnique({ where: { nome: deptName } });
                if (dept) {
                    await tx.livelloRepartoDipendente.create({
                        data: { idUtente: newUser.idUtente, idReparto: dept.idReparto, livello: levels[deptName] }
                    });
                }
            }
        });

    } catch (error) {
        console.error('Database Error:', error);
        return 'Errore durante la creazione del dipendente.';
    }

    revalidatePath(`/dashboard/responsabile/${session.userId}/dipendenti`);//aggiorna la cache della route, cioè aggiorna i dati che visualizziamo
    redirect(`/dashboard/responsabile/${session.userId}/dipendenti`);
}


// US2: aggiornamento del profilo di un dipendente
export async function updateEmployee(id, prevState, formData) {
    const session = await verifySession();
    if (!session || session.role !== 'RESPONSABILE') {
        return { message: 'Accesso negato.' };
    }

    const qualificheJson = formData.get('qualifiche_json');
    const oreContratto = parseInt(formData.get('oreContratto'));
    const livBar = parseInt(formData.get('livello_Bar')) || 1;
    const livRist = parseInt(formData.get('livello_Ristorante')) || 1;
    const livBist = parseInt(formData.get('livello_Bistrot')) || 1;

    try {
        let qualificheList = [];
        try { qualificheList = JSON.parse(qualificheJson); } catch (e) { qualificheList = []; }

        await prisma.$transaction(async (tx) => {

            if (oreContratto && !isNaN(oreContratto)) {
                await tx.utente.update({
                    where: { idUtente: id },
                    data: { oreContratto }
                });
            }



            const departments = ['Bar', 'Ristorante', 'Bistrot'];
            const levels = { 'Bar': livBar, 'Ristorante': livRist, 'Bistrot': livBist };
            //ciclo per aggiornare i livelli dei dipendenti
            for (const deptName of departments) {
                const dept = await tx.reparto.findUnique({ where: { nome: deptName } });
                if (dept) {
                    await tx.livelloRepartoDipendente.upsert({
                        where: { idUtente_idReparto: { idUtente: id, idReparto: dept.idReparto } },
                        update: { livello: levels[deptName] },
                        create: { idUtente: id, idReparto: dept.idReparto, livello: levels[deptName] }
                    });
                }
            }

            // Update Qualifications
            // Easiest strategy: delete all for user, recreate current list.
            await tx.dipendenteQualifica.deleteMany({ where: { idUtente: id } });
            //ciclo per aggiornare le qualifiche dei dipendenti
            for (const qName of qualificheList) {
                let q = await tx.qualifica.findUnique({ where: { nome: qName } });
                //se la qualifica esiste, la aggiunge al dipendente
                if (q) {
                    await tx.dipendenteQualifica.create({
                        data: { idUtente: id, idQualifica: q.idQualifica }
                    });
                }
            }
        });

    } catch (error) {
        console.error('Update Error:', error);
        return { message: 'Errore durante l\'aggiornamento.' };
    }

    revalidatePath(`/dashboard/responsabile/${session.userId}/dipendenti`);
    redirect(`/dashboard/responsabile/${session.userId}/dipendenti`);
}

// US3: Eliminazione logica (Soft Delete) / Toggle Status
export async function toggleEmployeeStatus(id) {
    const session = await verifySession();
    if (!session || session.role !== 'RESPONSABILE') {
        return { message: 'Accesso negato.' };
    }

    try {
        const user = await prisma.utente.findUnique({ where: { idUtente: id } });
        if (!user) {
            return { message: 'Utente non trovato.' };
        }

        const newStatus = user.stato === 'ATTIVO' ? 'INATTIVO' : 'ATTIVO';

        await prisma.utente.update({
            where: { idUtente: id },
            data: { stato: newStatus }
        });

    } catch (error) {
        console.error('Toggle Status Error:', error);
        return { message: 'Errore durante l\'aggiornamento dello stato.' };
    }

    revalidatePath(`/dashboard/responsabile/${session.userId}/dipendenti`);
}

// US-D3: Invia Richiesta Assenza
// Questa funzione gestisce l'invio delle richieste dal form
export async function inviaRichiestaAssenza(prevState, formData) {
    // 1. Verifica Sicurezza: Controllo che l'utente sia loggato e sia un DIPENDENTE
    const session = await verifySession();
    if (!session || session.role !== 'DIPENDENTE') {
        return { message: 'Accesso negato: Solo i dipendenti possono inviare richieste.' };
    }

    // 2. Recupero Dati: Estraggo i valori inseriti dall'utente nel form
    const dataInizio = formData.get('dataInizio');
    const dataFine = formData.get('dataFine');
    const note = formData.get('note');

    // 3. Validazione Basilare: Controllo che le date siano presenti
    if (!dataInizio || !dataFine) {
        return { message: 'Date obbligatorie.' };
    }

    // Converto le stringhe in oggetti Date per poterle confrontare
    const start = new Date(dataInizio);
    const end = new Date(dataFine);

    // 4. Validazione Logica: La data fine non può essere prima dell'inizio
    if (start >= end) {
        return { message: 'La data di fine deve essere successiva alla data di inizio.' };
    }

    try {
        // 5. Salvataggio nel DB: Creo il record nella tabella RichiestaAssenza
        await prisma.richiestaAssenza.create({
            data: {
                idUtente: parseInt(session.userId), // Collego la richiesta all'ID dell'utente loggato
                dataInizio: start,
                dataFine: end,
                stato: 'IN_ATTESA', // Imposto lo stato iniziale
                // note è opzionale nello schema, gestisco il caso in cui sia vuoto
                note: note || ''
            }
        });
    } catch (error) {
        console.error('Errore creazione richiesta:', error);
        return { message: 'Errore durante l\'invio della richiesta.' };
    }

    // 6. Aggiornamento UI: Dico a Next.js di aggiornare i dati mostrati nella pagina
    revalidatePath(`/dashboard/dipendente/${session.userId}/richieste`);
    // Reindirizzo l'utente alla stessa pagina per "pulire" il form e mostrare la nuova richiesta
    redirect(`/dashboard/dipendente/${session.userId}/richieste`);
}



// US5: Modifica Reparto (Personale Minimo Fasce)
export async function updateDepartment(idReparto, responsabileId, prevState, formData) {
    const session = await verifySession();
    if (!session || session.role !== 'RESPONSABILE') {
        return { message: 'Accesso negato.' };
    }

    const fasceJson = formData.get('fasce_json');
    let fasceList = [];
    try {
        fasceList = JSON.parse(fasceJson);
    } catch (e) {
        return { message: 'Errore nel formato dati.' };
    }

    try {
        await prisma.$transaction(async (tx) => {
            for (const f of fasceList) {
                if (f.personaleMinimo < 1) {
                    throw new Error('Personale minimo deve essere >= 1');
                }

                // Only update personaleMinimo, strictly ignoring other fields to satisfy requirement (read-only)
                await tx.fasciaReparto.update({
                    where: { idFascia: f.idFascia },
                    data: { personaleMinimo: parseInt(f.personaleMinimo) }
                });
            }
        });
    } catch (error) {
        console.error('Update Department Error:', error);
        return { message: 'Errore durante l\'aggiornamento.' };
    }

    revalidatePath(`/dashboard/responsabile/${responsabileId}/reparti`);
    revalidatePath(`/dashboard/responsabile/${responsabileId}/reparti`);
    // NOTE: redirecting to the specific responsable's department list 
    redirect(`/dashboard/responsabile/${responsabileId}/reparti`);
}

// US6: Sospensione Reparto (Soft Delete / Toggle Status)
export async function toggleDepartmentStatus(idReparto, responsabileId) {
    const session = await verifySession();
    if (!session || session.role !== 'RESPONSABILE') {
        return { message: 'Accesso negato.' };
    }

    try {
        const reparto = await prisma.reparto.findUnique({ where: { idReparto: idReparto } });
        if (!reparto) {
            return { message: 'Reparto non trovato.' };
        }

        const newStatus = reparto.stato === 'ATTIVO' ? 'INATTIVO' : 'ATTIVO';

        await prisma.reparto.update({
            where: { idReparto: idReparto },
            data: { stato: newStatus }
        });

    } catch (error) {
        console.error('Toggle Department Status Error:', error);
        return { message: 'Errore durante l\'aggiornamento dello stato del reparto.' };
    }

    revalidatePath(`/dashboard/responsabile/${session.userId}/reparti`);
}

// US7: Creazione manuale turni (Salvataggio)
export async function saveWeeklyShifts(responsabileId, shiftsData, weekStartStr) {
    const session = await verifySession();
    if (!session || session.role !== 'RESPONSABILE') {
        return { message: 'Accesso negato.' };
    }

    // shiftsData struct: { userId: { 'YYYY-MM-DD': { start: 'HH:mm', end: 'HH:mm' } } }
    // weekStartStr: ISO string of the start of the week (Monday)

    try {
        await prisma.$transaction(async (tx) => {
            // Pre-fetch absences validation (Safety Net)
            // It's expensive to query for every single shift, so let's check broadly or inside loop?
            // Inside loop is fine given N users is small.
            // Or better: for each user we are saving, check their absences.

            // Iteriamo sui dati ricevuti
            for (const [userIdStr, daysMap] of Object.entries(shiftsData)) {
                const userId = parseInt(userIdStr);

                // Fetch approvals for this user only once if needed, or query specifically.
                // Let's do it inside the loop for simplicity and correctness with transaction.

                // Get approved absences for this user
                // We need to check if ANY of the dates being saved overlaps with an approved absence.
                const datesToSave = Object.keys(daysMap).filter(d => {
                    // Only care if we are saving actual times (not deleting)
                    // But wait, if we are deleting, it's fine. We only block CREATION/UPDATE on absence days.
                    const t = daysMap[d];
                    return t && (t.start || t.end);
                });

                if (datesToSave.length > 0) {
                    // Check overlap with absences
                    const activeAbsences = await tx.richiestaAssenza.findMany({
                        where: {
                            idUtente: userId,
                            stato: 'APPROVATA',
                            // Overlap with any of the dates? 
                            // It's harder to do "ANY of these dates" in one query without many ORs.
                            // Easier: Get all approved absences for the user that intersect the *min* and *max* date of this batch? 
                            // Or just all future/current stats.
                            // Let's just find overlapping absences for each specific date being saved.
                        }
                    });

                    for (const dateStr of datesToSave) {
                        const shiftDate = new Date(dateStr);
                        shiftDate.setHours(0, 0, 0, 0);

                        const Conflict = activeAbsences.find(a => {
                            const start = new Date(a.dataInizio); start.setHours(0, 0, 0, 0);
                            const end = new Date(a.dataFine); end.setHours(23, 59, 59, 999);
                            return shiftDate >= start && shiftDate <= end;
                        });

                        if (Conflict) {
                            throw new Error(`Impossibile salvare turno per il dipendente (ID: ${userId}) il ${dateStr}: Assenza Approvata.`);
                        }
                    }
                }

                for (const [dateStr, times] of Object.entries(daysMap)) {
                    // dateStr es: "2026-02-02"
                    // times: { start: "09:00", end: "14:00" } oppure null/empty se cancellato

                    const dateObj = new Date(dateStr); // Attenzione a timezone, ma assumiamo dateStr YYYY-MM-DD sia locale o gestita correttamente

                    // 1. Assicuriamoci che esista la ScheduleGiornaliera per questa data
                    // Cerca o crea
                    let schedule = await tx.scheduleGiornaliera.findFirst({
                        where: { data: dateObj }
                    });

                    if (!schedule) {
                        schedule = await tx.scheduleGiornaliera.create({
                            data: {
                                data: dateObj,
                                stato: 'BOZZA'
                            }
                        });
                    } else {
                        // Se è PUBBLICATA, non possiamo modificarla!
                        // Lanciamo un errore o saltiamo? Il requisito dice "rifiutata (errore o return controllato)"
                        // Se la UI è fatta bene, non dovremmo arrivare qui, ma sicurezza prima di tutto.
                        if (schedule.stato === 'PUBBLICATA') {
                            // Se stiamo cercando di modificare qualcosa su una schedule pubblicata
                            // Verifichiamo se c'è un cambiamento reale? 
                            // Per semplicità, blocchiamo qualsiasi scrittura su date pubblicate.
                            // MA: shiftsData potrebbe contenere dati invariati. 
                            // Però il task boundary dice "modifica turni". 
                            // Se l'utente preme salva, invia tutto lo stato.
                            // Se invia lo stesso stato invariato, non importa. 
                            // Se invia modifiche su published, errore.

                            // Comunque, per sicurezza estrema, se è PUBBLICATA, ignoriamo le modifiche per quel giorno
                            // e magari logghiamo un warning. Oppure lanciamo errore se vediamo che stiamo cambiando i dati.
                            // Per ora: BLOCCA SEVERAMENTE se c'è un tentativo di modifica.

                            // Siccome non stiamo facendo un diff granulare qui, lanciare errore bloccherebbe tutto il form.
                            throw new Error(`Impossibile modificare i turni del ${dateStr} perché sono stati PUBBLICATI.`);
                        }

                        // Check 2: Date passate (Read-Only)
                        // Calcoliamo "oggi" (start of day)
                        const today = new Date();
                        today.setHours(0, 0, 0, 0);
                        const scheduleDate = new Date(dateObj); // dateObj è già Date, ma assicuriamoci
                        scheduleDate.setHours(0, 0, 0, 0);
                        //per ora la lascio commentata perchè altrimenti non mi fa modificare i turni della settimana corrente
                        // if (scheduleDate < today) {
                        //     throw new Error(`Impossibile modificare i turni del ${dateStr} perché è una data passata.`);
                        // }

                        // Se esiste ed è BOZZA, assicuriamoci che resti BOZZA o la aggiorniamo se necessario
                        if (schedule.stato !== 'BOZZA') {
                            await tx.scheduleGiornaliera.update({
                                where: { idSchedule: schedule.idSchedule },
                                data: { stato: 'BOZZA' }
                            });
                        }
                    }

                    // 2. Gestione del Turno
                    // Cerchiamo se esiste già un turno per questo utente in questa schedule
                    const existingTurno = await tx.turno.findFirst({
                        where: {
                            idSchedule: schedule.idSchedule,
                            idUtente: userId
                        }
                    });

                    // Caso A: Cancellazione (times è null o vuoto)
                    if (!times || (!times.start && !times.end)) {
                        if (existingTurno) {
                            // Elimina anche i sottoturni collegati (cascade se configurato, altrimenti manuale)
                            await tx.sottoturno.deleteMany({ where: { idTurno: existingTurno.idTurno } });
                            await tx.turno.delete({ where: { idTurno: existingTurno.idTurno } });
                        }
                        continue;
                    }

                    // Caso B: Creazione o Modifica
                    // Costruiamo i datetime completi.
                    // dateStr = "2026-02-02", times.start = "09:00" -> "2026-02-02T09:00:00"
                    // ATTENZIONE: le date in JS/Prisma sono oggetto Date.
                    // Assumiamo che l'input sia coerente.
                    const startDateTime = new Date(`${dateStr}T${times.start}`);
                    const endDateTime = new Date(`${dateStr}T${times.end}`);

                    if (existingTurno) {
                        await tx.turno.update({
                            where: { idTurno: existingTurno.idTurno },
                            data: {
                                oraInizio: startDateTime,
                                oraFine: endDateTime
                            }
                        });
                    } else {
                        await tx.turno.create({
                            data: {
                                oraInizio: startDateTime,
                                oraFine: endDateTime,
                                idSchedule: schedule.idSchedule,
                                idUtente: userId
                            }
                        });
                    }
                }
            }
        });
    } catch (error) {
        console.error('Save Shifts Error:', error);
        return { message: 'Errore durante il salvataggio dei turni.' };
    }

    revalidatePath(`/dashboard/responsabile/${responsabileId}/turni`);
    redirect(`/dashboard/responsabile/${responsabileId}/turni?date=${weekStartStr}`);
}

// US16: Pubblicazione turni
import { verifyConstraints } from './constraints';

export async function publishWeeklyShifts(responsabileId, weekStartStr) {
    const session = await verifySession();
    if (!session || session.role !== 'RESPONSABILE') {
        return { message: 'Accesso negato.' };
    }

    try {
        const weekStart = new Date(weekStartStr);
        // Assicuriamoci che sia lunedì, anche se weekStartStr dovrebbe già esserlo
        // Ma per coerenza con il resto, fidiamoci della data passata o ricalcoliamo
        // Per semplicità usiamo la data passata come inizio

        // US14: Verifica Copertura Globale
        const coverageIssues = await verifyGlobalCoverage(weekStartStr);

        // US15: Verifica Vincoli Ore e Riposi
        const constraintIssues = await verifyConstraints(weekStartStr);

        if (coverageIssues.length > 0 || constraintIssues.length > 0) {
            return {
                status: 'validation_failed',
                coverageIssues,
                constraintIssues
            };
        }

        // Transaction per consistenza
        const result = await prisma.$transaction(async (tx) => {
            // Cerchiamo tutte le schedule della settimana (7 giorni)
            // Dobbiamo trovare le schedule che ricadono in [weekStart, weekStart + 6 days]

            // Costruiamo range date con buffer per gestire fuso orario (es. Seed crea a 23:00 UTC del giorno prima)
            // Assumiamo che weekStart sia lunedì UTC 00:00

            const startRange = new Date(weekStart);
            startRange.setHours(startRange.getHours() - 6); // es. Domenica 18:00 UTC

            const endRange = new Date(weekStart);
            endRange.setDate(endRange.getDate() + 7);
            endRange.setHours(endRange.getHours() - 6); // es. Domenica successiva 18:00 UTC

            // Recuperiamo le schedule esistenti in questo range
            const schedules = await tx.scheduleGiornaliera.findMany({
                where: {
                    data: {
                        gte: startRange,
                        lt: endRange
                    }
                }
            });

            // Se non c'è nessuna schedule, non c'è nulla da pubblicare.
            // O consideriamo che sia "tutto già pubblicato" (vuoto) o "successo".
            if (schedules.length === 0) {
                // Tuttavia, l'utente vede la griglia. Se è vuota, tecnicamente è "published empty".
                // Ma il requisito dice: "se l'utente tenta di pubblicare una settimana in cui i turni sono già tutti pubblicati... scritta temporanea"
                // Se non esistono record, non sono "già pubblicati" nel senso di "stato=PUBBLICATO".
                // Ma se non ci sono bozze, forse dovremmo dire "Già pubblicato"?
                // Controlliamo se ce n'è almeno una in BOZZA.
                return { status: 'already_published' };
            }

            // Controlliamo se sono TUTTE GIÀ PUBBLICATE
            const allPublished = schedules.every(s => s.stato === 'PUBBLICATA');
            if (allPublished) {
                return { status: 'already_published' };
            }

            // Se c'è almeno una NON pubblicata (quindi BOZZA), pubblichiamo quelle in BOZZA.
            await tx.scheduleGiornaliera.updateMany({
                where: {
                    idSchedule: { in: schedules.map(s => s.idSchedule) },
                    stato: 'BOZZA'
                },
                data: { stato: 'PUBBLICATA' }
            });

            // Rifiuta automaticamente le richieste "IN_ATTESA" per la settimana pubblicata
            const absenceStart = new Date(weekStart);
            const absenceEnd = new Date(weekStart);
            absenceEnd.setDate(absenceEnd.getDate() + 7);

            await tx.richiestaAssenza.updateMany({
                where: {
                    stato: 'IN_ATTESA',
                    dataInizio: { lt: absenceEnd },
                    dataFine: { gte: absenceStart }
                },
                data: { stato: 'RIFIUTATA' }
            });

            return { status: 'success' };
        });

        revalidatePath(`/dashboard/responsabile/${responsabileId}/turni`);
        return result;

    } catch (error) {
        console.error('Publish Shifts Error:', error);
        return { message: 'Errore durante la pubblicazione dei turni.' };
    }
}

// US18: Gestione Richieste Assenza (Approva/Rifiuta/Attesa)
export async function updateAbsenceRequestStatus(requestId, newStatus) {
    const session = await verifySession();
    if (!session || session.role !== 'RESPONSABILE') {
        return { message: 'Accesso negato.' };
    }

    const allowedStatuses = ['APPROVATA', 'RIFIUTATA', 'IN_ATTESA'];
    if (!allowedStatuses.includes(newStatus)) {
        return { message: 'Stato non valido.' };
    }

    try {
        await prisma.richiestaAssenza.update({
            where: { idRichiesta: requestId },
            data: { stato: newStatus }
        });
    } catch (error) {
        console.error('Update Absence Status Error:', error);
        return { message: 'Errore durante l\'aggiornamento dello stato.' };
    }

    revalidatePath(`/dashboard/responsabile/${session.userId}/assenze`);
    return { success: true, message: 'Stato aggiornato con successo.' };
}

// US8: Generazione Automatica Turni
import { generateWeeklyShifts } from './generation';

export async function generateWeeklyShiftsAction(weekStartStr, pendingAbsenceDecisions) {
    const session = await verifySession();
    if (!session || session.role !== 'RESPONSABILE') {
        return { success: false, message: 'Accesso negato.' };
    }

    try {
        // Step 0: Persist Absence Decisions (Approve/Reject)
        if (pendingAbsenceDecisions && Object.keys(pendingAbsenceDecisions).length > 0) {
            for (const [reqId, decision] of Object.entries(pendingAbsenceDecisions)) {
                if (decision === 'APPROVE') {
                    await prisma.richiestaAssenza.update({
                        where: { idRichiesta: parseInt(reqId) },
                        data: { stato: 'APPROVATA' }
                    });
                } else if (decision === 'REJECT') {
                    await prisma.richiestaAssenza.update({
                        where: { idRichiesta: parseInt(reqId) },
                        data: { stato: 'RIFIUTATA' }
                    });
                }
            }
        }

        const result = await generateWeeklyShifts(weekStartStr, pendingAbsenceDecisions);

        revalidatePath(`/dashboard/responsabile/${session.userId}/turni`);
        return result;

    } catch (error) {
        console.error('Auto Generation Error:', error);
        return { success: false, message: 'Errore interno durante la generazione.' };
    }
}

