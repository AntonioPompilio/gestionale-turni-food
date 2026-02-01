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

      // RISTORANTE STAFF (Chefs)
      { n: 'Giacomo', c: 'Ferrari', q: [qChef.idQualifica], l: [{ id: ristorante.idReparto, lvl: 5 }] },
      { n: 'Martina', c: 'Greco', q: [qChef.idQualifica], l: [{ id: ristorante.idReparto, lvl: 4 }] },
      { n: 'Paolo', c: 'Bruno', q: [qChef.idQualifica], l: [{ id: ristorante.idReparto, lvl: 4 }] }, // Maybe Sous-chef

      // GENERIC STAFF (Jolly / Multi-reparto)
      { n: 'Chiara', c: 'Conti', q: [], l: [{ id: bar.idReparto, lvl: 3 }, { id: bistrot.idReparto, lvl: 4 }] },
      { n: 'Federico', c: 'Marino', q: [], l: [{ id: ristorante.idReparto, lvl: 2 }, { id: bistrot.idReparto, lvl: 3 }] },
      { n: 'Jessica', c: 'DeLuca', q: [], l: [{ id: bar.idReparto, lvl: 4 }] },
      { n: 'Davide', c: 'Costa', q: [], l: [{ id: bistrot.idReparto, lvl: 5 }] },
      { n: 'Lorenzo', c: 'Fontana', q: [], l: [{ id: ristorante.idReparto, lvl: 2 }] },
      { n: 'Francesca', c: 'Rizzo', q: [], l: [{ id: bar.idReparto, lvl: 1 }] },
      { n: 'Giovanni', c: 'Sartori', q: [], l: [{ id: bistrot.idReparto, lvl: 3 }] },
      { n: 'Silvia', c: 'Caruso', q: [], l: [{ id: ristorante.idReparto, lvl: 1 }] },
    ]

    for (const staff of staffList) {
      await createDipendente(staff.n, staff.c, staff.q, staff.l)
    }

    log(`Creati ${staffList.length + 1} utenti totali.`)


    // 7. Schedulazione Settimana Corrente
    log('--- Creazione Turni Settimana Corrente ---')

    // Helper per trovare il lunedì della settimana corrente
    const getMonday = (d) => {
      const date = new Date(d);
      const day = date.getDay();
      const diff = date.getDate() - day + (day === 0 ? -6 : 1); // adjust when day is sunday
      return new Date(date.setDate(diff));
    }

    const today = new Date();
    const currentMonday = getMonday(today);

    // Recupera dipendenti dal DB per avere gli ID corretti
    // Ho bisogno di mapparli per username o ruolo per assegnare turni sensati, 
    // ma per ora assegno turni casuali o a rotazione per la demo.
    const dbDipendenti = await prisma.utente.findMany({
      where: { ruolo: 'DIPENDENTE' }
    });

    // Loop per i 7 giorni della settimana
    for (let i = 0; i < 7; i++) {
      const currentDate = new Date(currentMonday);
      currentDate.setDate(currentMonday.getDate() + i);
      currentDate.setHours(0, 0, 0, 0);

      log(`Generating schedule for ${currentDate.toDateString()}...`);

      // Crea schedula giornaliera
      const schedule = await prisma.scheduleGiornaliera.create({
        data: {
          data: currentDate,
          stato: 'PUBBLICATA'
        }
      });

      // Assegna turni a un sottoinsieme di dipendenti (es. 70% dello staff lavora ogni giorno)
      for (const dipendente of dbDipendenti) {
        // Simuliamo giorni di riposo casuali (es. se id + giorno è pari/dispari, logica semplice)
        // Se (id + i) % 3 === 0 -> riposo
        if ((dipendente.idUtente + i) % 7 === 0) continue;

        // Definisci orari (Mattina o Pomeriggio)
        const isMorning = (dipendente.idUtente + i) % 2 === 0;

        const start = new Date(currentDate);
        const end = new Date(currentDate);

        if (isMorning) {
          // 09:00 - 15:00
          start.setHours(9, 0, 0);
          end.setHours(15, 0, 0);
        } else {
          // 15:00 - 21:00
          start.setHours(15, 0, 0);
          end.setHours(21, 0, 0);
        }

        // Sottoturno (semplificato: tutto lavoro generico o legato al primo reparto dell'utente)
        // Recuperiamo info reparto utente se servisse, ma per ora usiamo un default o null
        // Per il seed usiamo un'attività casuale o 'Servizio'

        await prisma.turno.create({
          data: {
            idSchedule: schedule.idSchedule,
            idUtente: dipendente.idUtente,
            oraInizio: start,
            oraFine: end,
            sottoturni: {
              create: [
                {
                  tipo: 'LAVORO',
                  oraInizio: start,
                  oraFine: end,
                  // Assegna un reparto a caso tra i 3 creati
                  idReparto: allReparti[dipendente.idUtente % 3].idReparto
                }
              ]
            }
          }
        });
      }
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
