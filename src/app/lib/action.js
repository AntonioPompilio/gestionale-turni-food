'use server';

import prisma from './prisma';//per la connessione al database
import { createSession, deleteSession, verifySession } from './session';//per creare e eliminare sessioni
import bcrypt from 'bcrypt';//per il confronto delle password
import { redirect } from 'next/navigation';//per il reindirizzamento
import { revalidatePath } from 'next/cache';//per aggiornare la cache della route, quindi se una action modifica i dati di una route, allora posso aggiornare la cache della route
import { verifyGlobalCoverage } from './coverage';//per verificare la copertura globale dei reparti, verrà usato in publishWeeklyShifts
import { verifyConstraints } from './constraints';//per verificare i vincoli, verrà usato in publishWeeklyShifts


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

        await createSession(user.idUtente, user.ruolo, user.nome);//crea la sessione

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
    const session = await verifySession();//verifico che l'utente sia loggato e che sia un responsabile
    if (!session || session.role !== 'RESPONSABILE') {
        return 'Accesso negato: Solo i responsabili possono creare dipendenti.';
    }
    //prendo i dati del form
    const username = formData.get('username');
    const password = formData.get('password');
    const nome = formData.get('nome');
    const cognome = formData.get('cognome');
    const oreContratto = parseInt(formData.get('oreContratto'));
    const qualificheJson = formData.get('qualifiche_json');

    // Departments Levels, con parseInt prendo il valore numerico, se non viene inserito nulla, viene preso 1 di default
    const livBar = parseInt(formData.get('livello_Bar')) || 1;
    const livRist = parseInt(formData.get('livello_Ristorante')) || 1;
    const livBist = parseInt(formData.get('livello_Bistrot')) || 1;
    //per verificare che non venga assegnato un username esistente
    try {
        const existingUser = await prisma.utente.findUnique({ where: { username } });
        if (existingUser) return `L'username "${username}" è già in uso. Scegline un altro.`;//per evitare username duplicati

        const passwordHash = await bcrypt.hash(password, 10);//hash della password
        let qualificheList = [];
        try { qualificheList = JSON.parse(qualificheJson); } catch (e) { qualificheList = []; }
        //transaction indica che l'operazione di creazione del dipendente deve essere fatta in un unico blocco
        await prisma.$transaction(async (tx) => {
            const newUser = await tx.utente.create({
                data: { username, password: passwordHash, nome, cognome, oreContratto, ruolo: 'DIPENDENTE' }
            });
            //ciclo per assegnare le qualifiche al dipendente
            for (const qName of qualificheList) {
                let q = await tx.qualifica.findUnique({ where: { nome: qName } });//controlla che la qualifica assegnata esista nel db
                await tx.dipendenteQualifica.create({
                    data: { idUtente: newUser.idUtente, idQualifica: q.idQualifica }
                });
            }
            //ciclo per assegnare i livelli ai dipendenti
            const departments = ['Bar', 'Ristorante', 'Bistrot'];
            const levels = { 'Bar': livBar, 'Ristorante': livRist, 'Bistrot': livBist };
            for (const deptName of departments) {
                const dept = await tx.reparto.findUnique({ where: { nome: deptName } });//controlla che il reparto esista nel db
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
    redirect(`/dashboard/responsabile/${session.userId}/dipendenti`);//reindirizza alla pagina dei dipendenti
}


// US2: aggiornamento del profilo di un dipendente, prende in input l'id del dipendente da aggiornare, il previous state e i dati del form
export async function updateEmployee(id, prevState, formData) {
    const session = await verifySession();//verifico che l'utente sia loggato e che sia un responsabile
    if (!session || session.role !== 'RESPONSABILE') {
        return { message: 'Accesso negato.' };
    }
    //prendo i dati del form
    const qualificheJson = formData.get('qualifiche_json');
    const oreContratto = parseInt(formData.get('oreContratto'));
    const livBar = parseInt(formData.get('livello_Bar')) || 1;
    const livRist = parseInt(formData.get('livello_Ristorante')) || 1;
    const livBist = parseInt(formData.get('livello_Bistrot')) || 1;

    try {
        let qualificheList = [];
        try { qualificheList = JSON.parse(qualificheJson); } catch (e) { qualificheList = []; }

        await prisma.$transaction(async (tx) => {//inizia la transazione

            if (oreContratto && !isNaN(oreContratto)) {//aggiorna le ore del contratto se sono state modificate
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
                    await tx.livelloRepartoDipendente.upsert({//aggiorna il livello del dipendente se esiste, altrimenti lo crea
                        where: { idUtente_idReparto: { idUtente: id, idReparto: dept.idReparto } },
                        update: { livello: levels[deptName] },
                        create: { idUtente: id, idReparto: dept.idReparto, livello: levels[deptName] }
                    });
                }
            }

            //aggiorna le qualifiche dei dipendenti
            await tx.dipendenteQualifica.deleteMany({ where: { idUtente: id } });//elimina tutte le qualifiche del dipendente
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

    revalidatePath(`/dashboard/responsabile/${session.userId}/dipendenti`);//aggiorna la cache della route
    redirect(`/dashboard/responsabile/${session.userId}/dipendenti`);//reindirizza alla pagina dei dipendenti
}

// US3: Eliminazione logica (Soft Delete) / Toggle Status
export async function toggleEmployeeStatus(id) {
    const session = await verifySession();//verifico che l'utente sia loggato e che sia un responsabile
    if (!session || session.role !== 'RESPONSABILE') {
        return { message: 'Accesso negato.' };
    }

    try {//inizia la transazione
        const user = await prisma.utente.findUnique({ where: { idUtente: id } });//trova l'utente da eliminare
        if (!user) {
            return { message: 'Utente non trovato.' };
        }

        const newStatus = user.stato === 'ATTIVO' ? 'INATTIVO' : 'ATTIVO';//cambia lo stato dell'utente

        await prisma.utente.update({
            where: { idUtente: id },
            data: { stato: newStatus }
        });

    } catch (error) {
        console.error('Toggle Status Error:', error);
        return { message: 'Errore durante l\'aggiornamento dello stato.' };
    }

    revalidatePath(`/dashboard/responsabile/${session.userId}/dipendenti`);//aggiorna la cache della route
    redirect(`/dashboard/responsabile/${session.userId}/dipendenti`);//reindirizza alla pagina dei dipendenti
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
    const session = await verifySession();//verifico che l'utente sia loggato e che sia un responsabile
    if (!session || session.role !== 'RESPONSABILE') {
        return { message: 'Accesso negato.' };
    }

    try {//inizia la transazione
        const reparto = await prisma.reparto.findUnique({ where: { idReparto: idReparto } });
        if (!reparto) {
            return { message: 'Reparto non trovato.' };
        }

        const newStatus = reparto.stato === 'ATTIVO' ? 'INATTIVO' : 'ATTIVO';//setta il nuovo stato del reparto

        await prisma.reparto.update({
            where: { idReparto: idReparto },//aggiorna lo stato del reparto
            data: { stato: newStatus }
        });

    } catch (error) {
        console.error('Toggle Department Status Error:', error);//gestisce l'errore
        return { message: 'Errore durante l\'aggiornamento dello stato del reparto.' };
    }

    revalidatePath(`/dashboard/responsabile/${session.userId}/reparti`);//aggiorna la pagina
}

// US7: Creazione manuale turni (Salvataggio)
export async function saveWeeklyShifts(responsabileId, shiftsData, weekStartStr) {//prende in input l'id del responsabile, i dati dei turni e la data di inizio della settimana
    const session = await verifySession();//verifico che l'utente sia loggato e che sia un responsabile
    if (!session || session.role !== 'RESPONSABILE') {//se l'utente non è loggato o non è un responsabile
        return { message: 'Accesso negato.' };//ritorna un messaggio di errore
    }

    //  struttura dei dati dei turni: { userId: { 'YYYY-MM-DD': { start: 'HH:mm', end: 'HH:mm' } } }
    //  data di inizio della settimana: ISO string della settimana (Lunedì)

    try {//inizia la transazione
        await prisma.$transaction(async (tx) => {

            // Iteriamo sui dati ricevuti
            for (const [userIdStr, daysMap] of Object.entries(shiftsData)) {
                const userId = parseInt(userIdStr);



                // Costruisce un array con SOLO le date in cui c'è  un turno da salvare(si comporta come una mappa questo oggetto, in cui le date sono le chiavi e i valori associati sono ora di inizio e fine turno)
                const datesToSave = Object.keys(daysMap).filter(d => {

                    // Per ogni data 'd', recupero il valore associato in daysMap
                    // (può essere: { start, end } oppure null/undefined)
                    const t = daysMap[d];

                    // Tengo questa data SOLO se:
                    // 1) t esiste (non è null/undefined)
                    // 2) E contiene almeno un orario (start o end)
                    return t && (t.start || t.end);
                });


                if (datesToSave.length > 0) {
                    // prendo i giorni
                    //prendo le assenze approvate per l'utente in modo tale da escluderle dal salvataggio dei turni
                    const activeAbsences = await tx.richiestaAssenza.findMany({
                        where: {
                            idUtente: userId,
                            stato: 'APPROVATA',

                        }
                    });

                    for (const dateStr of datesToSave) {
                        const shiftDate = new Date(dateStr);
                        shiftDate.setHours(0, 0, 0, 0);
                        //controllo che non ci siano assenze approvate per la data in cui si vuole salvare il turno
                        const Conflict = activeAbsences.find(a => {
                            const start = new Date(a.dataInizio); start.setHours(0, 0, 0, 0);
                            const end = new Date(a.dataFine); end.setHours(23, 59, 59, 999);
                            return shiftDate >= start && shiftDate <= end;
                        });
                        //se c'è un conflitto, lancia un errore
                        if (Conflict) {
                            throw new Error(`Impossibile salvare turno per il dipendente (ID: ${userId}) il ${dateStr}: Assenza Approvata.`);
                        }
                    }
                }
                //iteriamo sui giorni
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
                        //per impedire di modificare i turni già pubblicati
                        if (schedule.stato === 'PUBBLICATA') {

                            throw new Error(`Impossibile modificare i turni del ${dateStr} perché sono stati PUBBLICATI.`);
                        }

                        // Check 2: Date passate (Read-Only), in modo tale che le date passate al giorno attuale siano in sola lettura
                        // Calcoliamo "oggi" (start of day)
                        const today = new Date();
                        today.setHours(0, 0, 0, 0);
                        const scheduleDate = new Date(dateObj); // dateObj è già Date, ma assicuriamoci
                        scheduleDate.setHours(0, 0, 0, 0);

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

                    // Caso B: Creazione o Modifica, permette di modificare o creare un turno in bozza per un dipendente
                    // Costruiamo i datetime completi.
                    // dateStr = "2026-02-02", times.start = "09:00" -> "2026-02-02T09:00:00"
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

                        // 3. Invariante Sottoturni: Se riduco il turno, devo tagliare/rimuovere i sottoturni in eccesso per mantenere la coerenza
                        await enforceSubshiftConsistency(tx, existingTurno.idTurno, startDateTime, endDateTime);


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

    revalidatePath(`/dashboard/responsabile/${responsabileId}/turni`);//aggiorna la cache del percorso
    redirect(`/dashboard/responsabile/${responsabileId}/turni?date=${weekStartStr}`);
}

// US16: Pubblicazione turni
//la funzione controlla se ci sono problemi di copertura o vincoli, se non ci sono, pubblica i turni, altrimenti
//restituisce un oggetto con i problemi di copertura e vincoli, che è generato dalle funzioni verifyGlobalCoverage e verifyConstraints
export async function publishWeeklyShifts(responsabileId, weekStartStr) {
    const session = await verifySession();//verifico che l'utente sia loggato
    if (!session || session.role !== 'RESPONSABILE') {//verifico che l'utente sia un responsabile
        return { message: 'Accesso negato.' };
    }

    try {
        const weekStart = new Date(weekStartStr);
        // Assicuriamoci che sia lunedì, anche se weekStartStr dovrebbe già esserlo
        // Ma per coerenza con il resto, fidiamoci della data passata o ricalcoliamo
        // Per semplicità usiamo la data passata come inizio

        // US14: Verifica Copertura Globale
        const coverageIssues = await verifyGlobalCoverage(weekStartStr);//verifico che per quella settimana siano coperti tutti i reparti

        // US15: Verifica Vincoli Ore e Riposi
        const constraintIssues = await verifyConstraints(weekStartStr);//verifico che per quella settimana siano rispettati i vincoli legali

        if (coverageIssues.length > 0 || constraintIssues.length > 0) {//se ci sono problemi di copertura o vincoli, restituisco un errore
            return {
                status: 'validation_failed',
                coverageIssues,//lista di errori di copertura(quindi per ogni fascia oraria mi viene mostrato quanto personale serve e quanto personale c'è)
                constraintIssues//lista di errori di vincoli(quindi per ogni dipendente mi viene mostrato se ha violato qualche vincolo)
            };
        }

        // Transazione per la pubblicazione dei turni
        const result = await prisma.$transaction(async (tx) => {
            // Cerchiamo tutte le schedule della settimana (7 giorni)
            // Dobbiamo trovare le schedule che ricadono in [weekStart, weekStart + 6 days]
            // Costruiamo range date con buffer per non avere problemi con il fuso orario
            // Assumiamo che weekStart sia lunedì UTC 00:00

            const startRange = new Date(weekStart);
            startRange.setHours(startRange.getHours() - 6); // es. Domenica 18:00 UTC(da lunedi a mezzanotte UTC - 6 ore)

            const endRange = new Date(weekStart);
            endRange.setDate(endRange.getDate() + 7);
            endRange.setHours(endRange.getHours() - 6); // es. Domenica successiva 18:00 UTC(da lunedi a mezzanotte UTC - 6 ore)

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
                // se non ci sono schedule con turni in bozza, significa che sono già tutti pubblicati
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
            //setto il loro stato su rifiutate se pubblico e non considero le richieste in attesa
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

        revalidatePath(`/dashboard/responsabile/${responsabileId}/turni`);//aggiorna la cache del percorso
        return result;

    } catch (error) {
        console.error('Publish Shifts Error:', error);
        return { message: 'Errore durante la pubblicazione dei turni.' };
    }
}

// US18: Gestione Richieste Assenza (Approva/Rifiuta/Attesa)
export async function updateAbsenceRequestStatus(requestId, newStatus) {
    const session = await verifySession();
    if (!session || session.role !== 'RESPONSABILE') {//verifico che l'utente sia loggato e sia un responsabile
        return { message: 'Accesso negato.' };
    }

    const allowedStatuses = ['APPROVATA', 'RIFIUTATA', 'IN_ATTESA'];
    if (!allowedStatuses.includes(newStatus)) {//verifico che lo stato della richiesta sia valido
        return { message: 'Stato non valido.' };
    }

    try {
        //aggiorno lo stato della richiesta
        await prisma.richiestaAssenza.update({
            where: { idRichiesta: requestId },
            data: { stato: newStatus }
        });
    } catch (error) {
        console.error('Update Absence Status Error:', error);
        return { message: 'Errore durante l\'aggiornamento dello stato.' };
    }

    revalidatePath(`/dashboard/responsabile/${session.userId}/assenze`);//aggiorna la cache del percorso
    return { success: true, message: 'Stato aggiornato con successo.' };
}

// US8: Generazione Automatica Turni
import { generateWeeklyShifts } from './generation';//importo la funzione di generazione turni
//prende in input la data di inizio della settimana e le richieste con stato "in attesa"
export async function generateWeeklyShiftsAction(weekStartStr, pendingAbsenceDecisions) {
    const session = await verifySession();
    if (!session || session.role !== 'RESPONSABILE') {
        return { success: false, message: 'Accesso negato.' };
    }

    try {
        //prendo le richieste di assenza con stato "in attesa"
        if (pendingAbsenceDecisions && Object.keys(pendingAbsenceDecisions).length > 0) {//se ci sono richieste in attesa
            for (const [reqId, decision] of Object.entries(pendingAbsenceDecisions)) {//per ogni richiesta in attesa
                if (decision === 'APPROVE') {//se la richiesta è approvata
                    await prisma.richiestaAssenza.update({//setta lo stato su approvata
                        where: { idRichiesta: parseInt(reqId) },
                        data: { stato: 'APPROVATA' }
                    });
                } else if (decision === 'REJECT') {//se la richiesta è rifiutata
                    await prisma.richiestaAssenza.update({//setta lo stato su rifiutata
                        where: { idRichiesta: parseInt(reqId) },
                        data: { stato: 'RIFIUTATA' }
                    });
                }
            }
        }

        const result = await generateWeeklyShifts(weekStartStr, pendingAbsenceDecisions);//metto in result il risultato della generazione turni

        revalidatePath(`/dashboard/responsabile/${session.userId}/turni`);//aggiorna la cache del percorso
        return result;

    } catch (error) {
        console.error('Auto Generation Error:', error);
        return { success: false, message: 'Errore interno durante la generazione.' };
    }
}


// Helper per garantire che i sottoturni stiano dentro il turno (Invariante)
/**
 * Controlla e corregge i sottoturni associati a un turno.
 * Se un sottoturno esce dai nuovi limiti del turno (newStart, newEnd):
 * - Se è completamente fuori -> DELETE
 * - Se è parzialmente fuori -> CLAMP (taglio) ai nuovi limiti
 * - Se dopo il taglio è invalido -> DELETE
 */
async function enforceSubshiftConsistency(tx, idTurno, newStart, newEnd) {
    // Recupera tutti i sottoturni del turno
    const subshifts = await tx.sottoturno.findMany({
        where: { idTurno: idTurno }
    });

    for (const sub of subshifts) {
        // Date oggetti per i confronti
        const subStart = new Date(sub.oraInizio);
        const subEnd = new Date(sub.oraFine);

        // 1. Caso: Completamente fuori
        // Fuori se finisce prima dell'inizio turno OPPURE inizia dopo la fine turno
        if (subEnd <= newStart || subStart >= newEnd) {
            await tx.sottoturno.delete({ where: { idSottoturno: sub.idSottoturno } });
            continue;
        }

        // 2. Calcolo intersezioni (Clamp)
        // La nuova partenza è il massimo tra inizio sottoturno e inizio turno
        const clampedStart = subStart < newStart ? newStart : subStart;
        // La nuova fine è il minimo tra fine sottoturno e fine turno
        const clampedEnd = subEnd > newEnd ? newEnd : subEnd;

        // 3. Verifica validità post-clamp
        // Se dopo il taglio l'intervallo è nullo o negativo (es. start == end), elimino
        if (clampedEnd <= clampedStart) {
            await tx.sottoturno.delete({ where: { idSottoturno: sub.idSottoturno } });
            continue;
        }

        // 4. Update se necessario
        // Se gli orari sono cambiati, aggiorno il DB
        if (subStart.getTime() !== clampedStart.getTime() || subEnd.getTime() !== clampedEnd.getTime()) {
            await tx.sottoturno.update({
                where: { idSottoturno: sub.idSottoturno },
                data: {
                    oraInizio: clampedStart,
                    oraFine: clampedEnd
                }
            });
        }
    }
}
