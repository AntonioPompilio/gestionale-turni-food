//importo il client di prisma
import prisma from './prisma';

//funzione per ottenere il profilo di un dipendente
// Funzione asincrona per recuperare il profilo completo dell'utente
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
                // Opzionale: filtrare solo utenti attivi se richiesto
                // stato: 'ATTIVO' 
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
                        sottoturni: true, // Potrebbe servire per dettagli extra
                        schedule: true, // Needed to check status (BOZZA/PUBBLICATA)
                    }
                },
            },
        });
        return employees;
    } catch (error) {
        console.error('Database Error:', error);
        throw new Error('Failed to fetch weekly shifts.');
    }
}
