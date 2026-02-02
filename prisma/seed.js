// script per seedare il database
const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcrypt')//per inserire le pw hashate
const fs = require('fs');
const path = require('path');

const prisma = new PrismaClient()

// Helper per log su file
const logFile = path.resolve('seed_debug_log.txt');
function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  console.log(msg);
  fs.appendFileSync(logFile, line);
}

async function main() {
  log('Inizio del seeding...')

  try {
    // 1. CLEANUP,svuoto tutte le tabelle del db
    log('--- Pulizia Database ---')
    await prisma.sottoturno.deleteMany()
    await prisma.turno.deleteMany()
    await prisma.scheduleGiornaliera.deleteMany()
    await prisma.livelloRepartoDipendente.deleteMany()
    await prisma.dipendenteQualifica.deleteMany()
    await prisma.richiestaAssenza.deleteMany()
    await prisma.utente.deleteMany()
    await prisma.attivitaQualificaRichiesta.deleteMany()
    await prisma.attivita.deleteMany()
    await prisma.fasciaReparto.deleteMany()
    await prisma.reparto.deleteMany()
    await prisma.qualifica.deleteMany()

    // 2. REPARTI
    log('--- Creazione Reparti ---')
    const bar = await prisma.reparto.create({
      data: {
        nome: 'Bar',
        oraApertura: '07:30',
        oraChiusura: '21:00',
        stato: 'ATTIVO'
      }
    })
    const ristorante = await prisma.reparto.create({
      data: {
        nome: 'Ristorante',
        oraApertura: '07:30',
        oraChiusura: '21:00',
        stato: 'ATTIVO'
      }
    })
    const bistrot = await prisma.reparto.create({
      data: {
        nome: 'Bistrot',
        oraApertura: '07:30',
        oraChiusura: '21:30',
        stato: 'ATTIVO'
      }
    })

    const allReparti = [bar, ristorante, bistrot]

    // 3. FASCIA_REPARTO (Specifiche Operative)
    log('--- Creazione Fasce Reparto ---')

    const fasceData = [
      // BAR - LUN_GIO
      { idReparto: bar.idReparto, periodo: 'LUN_GIO', oraInizio: '07:30', oraFine: '10:00', personaleMinimo: 1 },
      { idReparto: bar.idReparto, periodo: 'LUN_GIO', oraInizio: '09:00', oraFine: '12:00', personaleMinimo: 2 },
      { idReparto: bar.idReparto, periodo: 'LUN_GIO', oraInizio: '12:00', oraFine: '14:30', personaleMinimo: 1 },
      { idReparto: bar.idReparto, periodo: 'LUN_GIO', oraInizio: '14:30', oraFine: '20:30', personaleMinimo: 3 },
      { idReparto: bar.idReparto, periodo: 'LUN_GIO', oraInizio: '20:30', oraFine: '21:00', personaleMinimo: 1 },
      // BAR - VEN_DOM
      { idReparto: bar.idReparto, periodo: 'VEN_DOM', oraInizio: '07:30', oraFine: '10:00', personaleMinimo: 2 },
      { idReparto: bar.idReparto, periodo: 'VEN_DOM', oraInizio: '09:00', oraFine: '12:00', personaleMinimo: 4 },
      { idReparto: bar.idReparto, periodo: 'VEN_DOM', oraInizio: '12:00', oraFine: '14:30', personaleMinimo: 2 },
      { idReparto: bar.idReparto, periodo: 'VEN_DOM', oraInizio: '14:30', oraFine: '20:30', personaleMinimo: 5 },
      { idReparto: bar.idReparto, periodo: 'VEN_DOM', oraInizio: '20:30', oraFine: '21:00', personaleMinimo: 2 },

      // RISTORANTE - LUN_GIO
      { idReparto: ristorante.idReparto, periodo: 'LUN_GIO', oraInizio: '07:30', oraFine: '11:00', personaleMinimo: 1 },
      { idReparto: ristorante.idReparto, periodo: 'LUN_GIO', oraInizio: '11:00', oraFine: '12:00', personaleMinimo: 2 },
      { idReparto: ristorante.idReparto, periodo: 'LUN_GIO', oraInizio: '12:00', oraFine: '16:00', personaleMinimo: 4 },
      { idReparto: ristorante.idReparto, periodo: 'LUN_GIO', oraInizio: '16:00', oraFine: '21:00', personaleMinimo: 1 },
      // RISTORANTE - VEN_DOM
      { idReparto: ristorante.idReparto, periodo: 'VEN_DOM', oraInizio: '07:30', oraFine: '11:30', personaleMinimo: 2 },
      { idReparto: ristorante.idReparto, periodo: 'VEN_DOM', oraInizio: '11:30', oraFine: '12:00', personaleMinimo: 3 },
      { idReparto: ristorante.idReparto, periodo: 'VEN_DOM', oraInizio: '12:00', oraFine: '16:00', personaleMinimo: 6 },
      { idReparto: ristorante.idReparto, periodo: 'VEN_DOM', oraInizio: '16:00', oraFine: '21:00', personaleMinimo: 1 },

      // BISTROT - LUN_GIO
      { idReparto: bistrot.idReparto, periodo: 'LUN_GIO', oraInizio: '07:30', oraFine: '11:00', personaleMinimo: 1 },
      { idReparto: bistrot.idReparto, periodo: 'LUN_GIO', oraInizio: '11:00', oraFine: '21:00', personaleMinimo: 2 },
      { idReparto: bistrot.idReparto, periodo: 'LUN_GIO', oraInizio: '21:00', oraFine: '21:30', personaleMinimo: 1 },
      // BISTROT - VEN_DOM
      { idReparto: bistrot.idReparto, periodo: 'VEN_DOM', oraInizio: '07:30', oraFine: '11:00', personaleMinimo: 2 },
      { idReparto: bistrot.idReparto, periodo: 'VEN_DOM', oraInizio: '11:00', oraFine: '21:00', personaleMinimo: 4 },
      { idReparto: bistrot.idReparto, periodo: 'VEN_DOM', oraInizio: '21:00', oraFine: '21:30', personaleMinimo: 2 },
    ]

    // promise all serve a far eseguire tutte le creazioni in parallelo
    await Promise.all(fasceData.map(fascia => prisma.fasciaReparto.create({ data: fascia })))


    // 4. QUALIFICHE
    log('--- Creazione Qualifiche ---')
    const qCassiere = await prisma.qualifica.create({ data: { nome: 'Cassiere' } })
    const qChef = await prisma.qualifica.create({ data: { nome: 'Chef' } })


    // 5. ATTIVITA & Link Reparti/Qualifiche
    log('--- Creazione Attivita ---')

    // attivita' bar
    await prisma.attivita.create({ data: { nome: 'Addetto macchina', idReparto: bar.idReparto } })
    await prisma.attivita.create({ data: { nome: 'Servizio al banco', idReparto: bar.idReparto } })
    const actCassiere = await prisma.attivita.create({ data: { nome: 'Cassiere', idReparto: bar.idReparto } })
    // aggiungo la relazione tra l'attività cassiere e la qualifica cassiere
    await prisma.attivitaQualificaRichiesta.create({
      data: { idAttivita: actCassiere.idAttivita, idQualifica: qCassiere.idQualifica }
    })

    // attivita' ristorante
    // servizio in linea e' transversale(sia risto che bistrot), quindi non ha reparto
    const actServizioLinea = await prisma.attivita.create({
      data: { nome: 'Servizio in linea', idReparto: null }
    })

    const actAiutoChef = await prisma.attivita.create({ data: { nome: 'Aiuto chef', idReparto: ristorante.idReparto } })
    const actChef = await prisma.attivita.create({ data: { nome: 'Chef', idReparto: ristorante.idReparto } })

    await prisma.attivitaQualificaRichiesta.create({
      data: { idAttivita: actChef.idAttivita, idQualifica: qChef.idQualifica }
    })

    // attivita' bistrot
    // le attività come scongelo dolci o cambio olio non verranno create come attività ma come note all'interno del sottoturno
    // 6. UTENTI
    log('--- Creazione Utenti ---')
    const passwordHash = await bcrypt.hash('password123', 10)//password hashata

    // 6a. RESPONSABILE
    await prisma.utente.create({
      data: {
        username: 'admin',
        password: passwordHash,
        nome: 'Mario',
        cognome: 'Rossi',
        oreContratto: 40,
        ruolo: 'RESPONSABILE'
      }
    })

    // 6b. DIPENDENTI - Helper function
    const createDipendente = async (nome, cognome, qualificheIds = [], livelliIds = []) => {
      const username = `${nome.toLowerCase()}.${cognome.toLowerCase()}`

      // Merge provided levels with default levels for missing departments
      // Create a map of provided levels for easy lookup
      const providedLevelsMap = new Map(livelliIds.map(l => [l.id, l.lvl]))

      // Generate full list of levels to create
      const levelsToCreate = allReparti.map(reparto => {
        return {
          idReparto: reparto.idReparto,
          livello: providedLevelsMap.has(reparto.idReparto) ? providedLevelsMap.get(reparto.idReparto) : 1
        }
      })

      return prisma.utente.create({
        data: {
          username,
          password: passwordHash,
          nome,
          cognome,
          oreContratto: 30, // Default avg
          oreContratto: 30, // Default avg
          ruolo: 'DIPENDENTE',
          stato: 'ATTIVO',
          qualifiche: {
            create: qualificheIds.map(qid => ({ idQualifica: qid }))
          },
          livelliReparto: {
            create: levelsToCreate.map(l => ({ idReparto: l.idReparto, livello: l.livello }))
          }
        }
      })
    }


    const staffList = [
      // BAR STAFF (Cassieri)
      { n: 'Luigi', c: 'Manfredi', q: [qCassiere.idQualifica], l: [{ id: bar.idReparto, lvl: 5 }, { id: bistrot.idReparto, lvl: 3 }] },
      { n: 'Anna', c: 'Esposito', q: [qCassiere.idQualifica], l: [{ id: bar.idReparto, lvl: 4 }] },
      { n: 'Marco', c: 'Ricci', q: [qCassiere.idQualifica], l: [{ id: bar.idReparto, lvl: 4 }] },
      { n: 'Elisa', c: 'Romano', q: [qCassiere.idQualifica], l: [{ id: bar.idReparto, lvl: 3 }] },
      { n: 'Sara', c: 'Gallo', q: [qCassiere.idQualifica], l: [{ id: bar.idReparto, lvl: 2 }] },
      { n: 'Sofia', c: 'Bianchi', q: [qCassiere.idQualifica], l: [{ id: bar.idReparto, lvl: 3 }] },
      { n: 'Luca', c: 'Moretti', q: [qCassiere.idQualifica], l: [{ id: bar.idReparto, lvl: 2 }] },
      { n: 'Giulia', c: 'Neri', q: [qCassiere.idQualifica], l: [{ id: bar.idReparto, lvl: 4 }] },
      { n: 'Fabio', c: 'Rizzi', q: [qCassiere.idQualifica], l: [{ id: bar.idReparto, lvl: 3 }] },
      { n: 'Monica', c: 'Galli', q: [qCassiere.idQualifica], l: [{ id: bar.idReparto, lvl: 5 }] },

      // RISTORANTE STAFF (Chefs)
      { n: 'Giacomo', c: 'Ferrari', q: [qChef.idQualifica], l: [{ id: ristorante.idReparto, lvl: 5 }] },
      { n: 'Martina', c: 'Greco', q: [qChef.idQualifica], l: [{ id: ristorante.idReparto, lvl: 4 }] },
      { n: 'Paolo', c: 'Bruno', q: [qChef.idQualifica], l: [{ id: ristorante.idReparto, lvl: 4 }] }, // Maybe Sous-chef
      { n: 'Antonio', c: 'Russo', q: [qChef.idQualifica], l: [{ id: ristorante.idReparto, lvl: 3 }] },
      { n: 'Elena', c: 'Marchetti', q: [qChef.idQualifica], l: [{ id: ristorante.idReparto, lvl: 3 }] },
      { n: 'Roberto', c: 'Barbieri', q: [qChef.idQualifica], l: [{ id: ristorante.idReparto, lvl: 2 }] },
      { n: 'Stefano', c: 'Longo', q: [qChef.idQualifica], l: [{ id: ristorante.idReparto, lvl: 3 }] },
      { n: 'Laura', c: 'Pellegrini', q: [qChef.idQualifica], l: [{ id: ristorante.idReparto, lvl: 4 }] },

      // GENERIC STAFF (Jolly / Multi-reparto)
      { n: 'Chiara', c: 'Conti', q: [], l: [{ id: bar.idReparto, lvl: 3 }, { id: bistrot.idReparto, lvl: 4 }] },
      { n: 'Federico', c: 'Marino', q: [], l: [{ id: ristorante.idReparto, lvl: 2 }, { id: bistrot.idReparto, lvl: 3 }] },
      { n: 'Jessica', c: 'DeLuca', q: [], l: [{ id: bar.idReparto, lvl: 4 }] },
      { n: 'Davide', c: 'Costa', q: [], l: [{ id: bistrot.idReparto, lvl: 5 }] },
      { n: 'Lorenzo', c: 'Fontana', q: [], l: [{ id: ristorante.idReparto, lvl: 2 }] },
      { n: 'Francesca', c: 'Rizzo', q: [], l: [{ id: bar.idReparto, lvl: 1 }] },
      { n: 'Giovanni', c: 'Sartori', q: [], l: [{ id: bistrot.idReparto, lvl: 3 }] },
      { n: 'Silvia', c: 'Caruso', q: [], l: [{ id: ristorante.idReparto, lvl: 1 }] },
      { n: 'Matteo', c: 'Lombardi', q: [], l: [{ id: bar.idReparto, lvl: 2 }] },
      { n: 'Valentina', c: 'Giordano', q: [], l: [{ id: bistrot.idReparto, lvl: 2 }] },
      { n: 'Daniele', c: 'Villa', q: [], l: [{ id: ristorante.idReparto, lvl: 3 }] },
      { n: 'Alessia', c: 'Ferri', q: [], l: [{ id: bar.idReparto, lvl: 3 }] },
      { n: 'Simone', c: 'Piras', q: [], l: [{ id: bistrot.idReparto, lvl: 4 }] },
      { n: 'Marta', c: 'Vitale', q: [], l: [{ id: ristorante.idReparto, lvl: 2 }] },
      { n: 'Riccardo', c: 'Serra', q: [], l: [{ id: bistrot.idReparto, lvl: 3 }] },
      { n: 'Giorgia', c: 'Farina', q: [], l: [{ id: ristorante.idReparto, lvl: 2 }] },
      { n: 'Andrea', c: 'Battaglia', q: [], l: [{ id: bar.idReparto, lvl: 3 }] },
      { n: 'Nicola', c: 'Riva', q: [], l: [{ id: bistrot.idReparto, lvl: 2 }] },
      { n: 'Alice', c: 'Monti', q: [], l: [{ id: ristorante.idReparto, lvl: 3 }] },
      { n: 'Beatrice', c: 'Gatti', q: [], l: [{ id: bar.idReparto, lvl: 2 }] },
      { n: 'Tommaso', c: 'Sala', q: [], l: [{ id: bistrot.idReparto, lvl: 3 }] },
      { n: 'Pietro', c: 'Pugliese', q: [], l: [{ id: ristorante.idReparto, lvl: 2 }] },
    ]

    for (const staff of staffList) {
      await createDipendente(staff.n, staff.c, staff.q, staff.l)
    }

    log(`Creati ${staffList.length + 1} utenti totali.`)


    // 7. Schedulazione Settimana Specifica (2 Febbraio - 8 Febbraio 2026)
    log('--- Creazione Turni Settimana 2 Feb - 8 Feb 2026 ---')

    // Start specifically on Monday Feb 2 2026
    const specificMonday = new Date('2026-02-02'); // Lunedì  (UTC Midnight)

    // Recupera dipendenti dal DB
    const dbDipendenti = await prisma.utente.findMany({
      where: { ruolo: 'DIPENDENTE' },
      include: { livelliReparto: true } // Include pref departments
    });

    // Configurazione Turni per rispettare vincoli:
    // Vincolo 1: Max 40h (Useremo 5 giorni * 7 ore = 35 ore)
    // Vincolo 2: Riposo 11h (Useremo turni fissi Mattina o Sera per la settimana -> riposo garantito ~17h)
    // Vincolo 3: 1 Giorno Riposo (Useremo 2 giorni di riposo a settimana)

    // Definiamo patterns di giorni OFF (0=Lun, 1=Mar, ... 6=Dom)
    // Pattern bilanciati per garantire copertura nel weekend
    const offPatterns = [
      [0, 1], // Off Lun, Mar (Lavora Mer-Dom)
      [2, 3], // Off Mer, Gio (Lavora Lun, Mar, Ven-Dom)
      [5, 6]  // Off Sab, Dom (Lavora Lun-Ven)
    ];

    // Definiamo orari fissi (7 ore di lavoro)
    // Morning: 07:30 - 14:30
    // Evening: 14:30 - 21:30
    // Coprono l'arco 07:30 - 21:30 (14 ore totali di apertura)

    const shifts = []; // Accumulatore per creare tutti i turni alla fine o nel loop

    // Helper per determinare il reparto migliore per il dipendente
    // Se ha livelli, prende il primo. Altrimenti Random tra i 3 reparti.
    const getRepartoId = (dip, allReparti) => {
      if (dip.livelliReparto && dip.livelliReparto.length > 0) {
        return dip.livelliReparto[0].idReparto;
      }
      return allReparti[Math.floor(Math.random() * allReparti.length)].idReparto;
    };

    // Creiamo le schedule (i "contenitori" dei giorni)
    const scheduleMap = {}; // dataString -> idSchedule
    for (let i = 0; i < 7; i++) {
      const d = new Date(specificMonday);
      d.setDate(d.getDate() + i);
      // d.setHours(0, 0, 0, 0); // REMOVED to keep UTC Midnight alignment with App logic

      const sched = await prisma.scheduleGiornaliera.create({
        data: {
          data: d,
          stato: 'BOZZA'
        }
      });
      scheduleMap[i] = sched.idSchedule; // mappa indice giorno (0-6) -> id
    }

    // Assegnazione turni ai dipendenti
    for (let i = 0; i < dbDipendenti.length; i++) {
      const dip = dbDipendenti[i];

      // Assegna Pattern Riposo (Round Robin)
      const myOffPattern = offPatterns[i % offPatterns.length];

      // Assegna Tipo Turno (Mattina o Sera)
      // Split 50/50
      const isMorning = i % 2 === 0;

      // Assegna Reparto Principale
      const idReparto = getRepartoId(dip, allReparti);

      // Genera turni per la settimana
      for (let dayIdx = 0; dayIdx < 7; dayIdx++) {
        // Se è giorno di riposo, salta
        if (myOffPattern.includes(dayIdx)) continue;

        const currentDay = new Date(specificMonday);
        currentDay.setDate(currentDay.getDate() + dayIdx);

        // Calcola Start/End
        const start = new Date(currentDay);
        const end = new Date(currentDay);

        if (isMorning) {
          start.setHours(7, 30, 0, 0);
          end.setHours(14, 30, 0, 0);
        } else {
          start.setHours(14, 30, 0, 0);
          end.setHours(21, 30, 0, 0);
        }

        await prisma.turno.create({
          data: {
            idSchedule: scheduleMap[dayIdx],
            idUtente: dip.idUtente,
            oraInizio: start,
            oraFine: end,
            sottoturni: {
              create: [
                {
                  tipo: 'LAVORO',
                  oraInizio: start,
                  oraFine: end,
                  idReparto: idReparto
                }
              ]
            }
          }
        });
      }
    }

    // 8. Richieste Assenza (Past & Future)
    log('--- Creazione Richieste Assenza ---')

    // Recuperiamo alcuni dipendenti per assegnare le richieste
    const employeesForAbsence = dbDipendenti.slice(0, 5);

    if (employeesForAbsence.length >= 5) {
      // 1. Passata (Approvata) - Luigi
      await prisma.richiestaAssenza.create({
        data: {
          idUtente: employeesForAbsence[0].idUtente, // Luigi
          dataInizio: new Date('2026-01-15T00:00:00.000Z'),
          dataFine: new Date('2026-01-20T00:00:00.000Z'), // < 2 Feb
          stato: 'APPROVATA',
          note: 'Ferie invernali post-capodanno'
        }
      });

      // 2. Passata (Rifiutata) - Anna
      await prisma.richiestaAssenza.create({
        data: {
          idUtente: employeesForAbsence[1].idUtente, // Anna
          dataInizio: new Date('2026-01-25T00:00:00.000Z'),
          dataFine: new Date('2026-01-28T00:00:00.000Z'), // < 2 Feb
          stato: 'RIFIUTATA',
          note: 'mi fanno male le mani'
        }
      });

      // 3. Futura (In Attesa) - Marco (Inizia durante la settimana corrente)
      await prisma.richiestaAssenza.create({
        data: {
          idUtente: employeesForAbsence[2].idUtente, // Marco
          dataInizio: new Date('2026-02-02T00:00:00.000Z'), // Today
          dataFine: new Date('2026-02-04T00:00:00.000Z'),
          stato: 'IN_ATTESA',
          note: 'Permesso studio'
        }
      });

      // 4. Futura (In Attesa) - Elisa (Settimana successiva)
      await prisma.richiestaAssenza.create({
        data: {
          idUtente: employeesForAbsence[3].idUtente, // Elisa
          dataInizio: new Date('2026-02-10T00:00:00.000Z'),
          dataFine: new Date('2026-02-15T00:00:00.000Z'),
          stato: 'IN_ATTESA',
          note: 'Matrimonio sorella'
        }
      });

      // 5. Futura (Approvata) - Sara (Fine mese)
      await prisma.richiestaAssenza.create({
        data: {
          idUtente: employeesForAbsence[4].idUtente, // Sara
          dataInizio: new Date('2026-02-20T00:00:00.000Z'),
          dataFine: new Date('2026-02-22T00:00:00.000Z'),
          stato: 'APPROVATA',
          note: 'Weekend lungo'
        }
      });

      log('Create 5 richieste di assenza (2 passate, 3 future/correnti)');
    }

    log('Seeding completato con successo!')
  } catch (err) {
    log('ERRORE NEL SEEDING:');
    log(err.toString());
    process.exit(1);
  }
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (e) => {
    log(e.toString())
    await prisma.$disconnect()
    process.exit(1)
  })
