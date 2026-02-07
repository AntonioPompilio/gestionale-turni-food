//importo il client di prisma
import prisma from './prisma';

// Funzione asincrona per recuperare il profilo completo dell'utente(asincrona perchè è un'operazione costosa e js altrimenti si bloccherebbe )
export async function getEmployeeProfile(id) {
    try {
        // Cerca un utente univoco tramite il suo ID
        const user = await prisma.utente.findUnique({
            where: { idUtente: Number(id) }, // Filtra per ID (convertito in numero per sicurezza)
            // INCLUDE: Fondamentale per caricare le relazioni.
            // Oltre ai dati dell'utente, chiediamo a Prisma di recuperare anche i dati collegati.
            include: {
                qualifiche: {
                    // Carica la tabella di relazione DipendenteQualifica...
                    include: {
                        // ...e per ogni riga, carica i dettagli della Qualifica (es. "Barman")
                        qualifica: true
                    }
                },
                livelliReparto: {
                    // Carica la tabella LivelloRepartoDipendente...
                    include: {
                        // ...e per ogni riga, carica i dettagli del Reparto (es. "Cucina")
                        reparto: true
                    }
                }
            }
        });
        return user; // Restituisce l'oggetto utente completo con tutte le informazioni nidificate
    } catch (error) {
        console.error('Database Error:', error);
        throw new Error('Failed to fetch employee profile.');
    }
}

// query per ottenere tutti i dipendenti e i loro turni per una settimana specifica
export async function fetchWeeklyShifts(startOfWeek, endOfWeek) {
    try {
        const employees = await prisma.utente.findMany({
            where: {
                ruolo: 'DIPENDENTE',

            },
            orderBy: {
                cognome: 'asc', // Ordine alfabetico per cognome
            },
            include: {
                turni: {
                    where: {
                        oraInizio: {
                            gte: startOfWeek,
                            lte: endOfWeek,
                        },
                    },
                    orderBy: {
                        oraInizio: 'asc',
                    },
                    include: {
                        sottoturni: true,
                        schedule: true,
                    }
                },
                richiesteAssenza: {
                    where: {
                        stato: 'APPROVATA',
                        // Controllo le richieste di assenza in quella settimana 
                        // (StartA <= EndB) and (EndA >= StartB)
                        // Qui: RequestStart <= WeekEnd AND RequestEnd >= WeekStart
                        dataInizio: { lte: endOfWeek },
                        dataFine: { gte: startOfWeek }
                    }
                }
            },
        });
        return employees;
    } catch (error) {
        console.error('Database Error:', error);
        throw new Error('Failed to fetch weekly shifts.');
    }
}

// query per ottenere richieste assenza
// Helper per ottenere la mezzanotte di oggi
function getTodayUTC() {
    const now = new Date();
    // Creiamo una data UTC pura: YYYY-MM-DDT00:00:00.000Z
    // Metodo sicuro per l'app: stringa ISO data corrente
    const isoDate = now.toISOString().split('T')[0];
    return new Date(`${isoDate}T00:00:00.000Z`);
}

// 1. Richieste FUTURE (da oggi in poi), prende in input lo status delle richieste che deve prendere(in attesa, approvate e rifiutate)
export async function fetchFutureAbsenceRequests(statusFilter) {
    try {
        const today = getTodayUTC();

        const whereClause = {
            dataFine: { gte: today } // Finiscono oggi o dopo
        };
        //per filtrare le richieste per stato
        if (statusFilter && statusFilter !== 'Tutte') {
            whereClause.stato = statusFilter;
        }

        const requests = await prisma.richiestaAssenza.findMany({
            where: whereClause,
            include: { utente: true },
            orderBy: { dataInizio: 'asc' }
        });

        // Ordinamento Custom per Stato (IN_ATTESA prioritario)
        const statusOrder = { 'IN_ATTESA': 0, 'APPROVATA': 1, 'RIFIUTATA': 2 };
        //se le 2 richieste hanno lo stesso stato, ordina per data di inizio, quella più vicina viene prima
        requests.sort((a, b) => {
            const statusA = statusOrder[a.stato] ?? 99;
            const statusB = statusOrder[b.stato] ?? 99;

            if (statusA !== statusB) {
                return statusA - statusB;
            }
            // A parità di stato, vince la data più vicina (start)
            return new Date(a.dataInizio) - new Date(b.dataInizio);
        });

        return requests;
    } catch (error) {
        console.error('Database Error (Future Absences):', error);
        throw new Error('Failed to fetch future absence requests.');
    }
}

// 2. Richieste PASSATE (storico)
export async function fetchPastAbsenceRequests() {
    try {
        const today = getTodayUTC();

        const requests = await prisma.richiestaAssenza.findMany({
            where: {
                dataFine: { lt: today } // Finite prima di oggi
            },
            include: { utente: true },
            orderBy: { dataFine: 'desc' } // Dalla più recente passata alla più vecchia
        });

        return requests;
    } catch (error) {
        console.error('Database Error (Past Absences):', error);
        throw new Error('Failed to fetch past absence requests.');
    }
}

// 3. Turni DIPENDENTE (solo PUBBLICATI)
export async function fetchEmployeePublishedShifts(userId) {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0); // include i turni del giorno corrente

        const shifts = await prisma.turno.findMany({
            where: {
                idUtente: Number(userId),
                schedule: {
                    stato: 'PUBBLICATA'
                },
                oraInizio: {
                    gte: today
                }
            },
            include: {
                sottoturni: {
                    include: {
                        reparto: true
                    }
                },
                schedule: true
            },
            orderBy: {
                oraInizio: 'asc'
            }
        });
        return shifts;
    } catch (error) {
        console.error('Database Error (Employee Shifts):', error);
        throw new Error('Failed to fetch employee shifts.');
    }
}

// 4. Schedule Giornaliera COMPLETA (solo se PUBBLICATA)
export async function fetchDailyPublishedSchedule(dateStr) {
    try {
        // Crea il  range per il giorno specifico
        const startOfDay = new Date(dateStr);
        startOfDay.setHours(0, 0, 0, 0);

        const endOfDay = new Date(dateStr);
        endOfDay.setHours(23, 59, 59, 999);

        // Trova il programma per quel giorno che è PUBBLICATA
        const schedule = await prisma.scheduleGiornaliera.findFirst({
            where: {
                data: {
                    gte: startOfDay,
                    lte: endOfDay
                },
                stato: 'PUBBLICATA'
            },
            include: {
                turni: {
                    include: {
                        utente: true,
                        sottoturni: {
                            include: {
                                reparto: true
                            }
                        }
                    },
                    orderBy: {
                        oraInizio: 'asc'
                    }
                }
            }
        });

        return schedule ? schedule.turni : null; // Return null se i turni non sono stati pubblicati
    } catch (error) {
        console.error('Database Error (Daily Schedule):', error);
        throw new Error('Failed to fetch daily schedule.');
    }
}


// US13: Visualizzazione Turni Giornalieri(i sottoturni)
export async function fetchDailyShifts(date) {
    try {
        // Range di ricerca: intera giornata specificata
        // date è una stringa "YYYY-MM-DD" o un oggetto Date
        const dayStart = new Date(date);
        dayStart.setHours(0, 0, 0, 0);

        const dayEnd = new Date(date);
        dayEnd.setHours(23, 59, 59, 999);

        const employees = await prisma.utente.findMany({
            where: {
                ruolo: 'DIPENDENTE',
                // Filtriamo solo utenti che hanno ALMENO UN turno in quel giorno
                turni: {
                    some: {
                        oraInizio: {
                            gte: dayStart,//gte = greater than or equal to
                            lte: dayEnd//lte = less than or equal to
                        }
                    }
                }
            },
            orderBy: [
                { cognome: 'asc' },
                { nome: 'asc' }
            ],
            include: {
                turni: {
                    where: {
                        oraInizio: {
                            gte: dayStart,
                            lte: dayEnd
                        }
                    },
                    include: {
                        sottoturni: {
                            include: {
                                reparto: true,
                                attivita: true
                            },
                            orderBy: {
                                oraInizio: 'asc'
                            }
                        }
                    }
                }
            }
        });

        return employees;
    } catch (error) {
        console.error('Database Error (Daily Shifts):', error);
        throw new Error('Failed to fetch daily shifts.');
    }
}

// per mostrare i reparti nel dropdown del sottoturno, per quando si imposta un sottoturno e lo si vuole assegnare a un reparto
export async function fetchDepartments() {
    try {
        const departments = await prisma.reparto.findMany({
            where: { stato: 'ATTIVO' },
            orderBy: { nome: 'asc' }
        });
        return departments;
    } catch (error) {
        console.error('Database Error (Departments):', error);
        throw new Error('Failed to fetch departments.');
    }
}
