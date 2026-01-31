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


    // 7. Schedulazione Base (Opzionale: 1 giorno di esempio)
    log('--- Creazione Schedule Esempio ---')
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const schedule = await prisma.scheduleGiornaliera.create({
      data: {
        data: today,
        stato: 'BOZZA'
      }
    })

    // Esempio Turno: Luigi (Cassiere) al Bar dalle 09:00 alle 15:00
    // Recupero utente Luigi
    const luigi = await prisma.utente.findUnique({ where: { username: 'luigi.manfredi' } })
    if (luigi) {
      const start = new Date(today); start.setHours(9, 0, 0)
      const end = new Date(today); end.setHours(15, 0, 0)

      await prisma.turno.create({
        data: {
          idSchedule: schedule.idSchedule,
          idUtente: luigi.idUtente,
          oraInizio: start,
          oraFine: end,
          sottoturni: {
            create: [
              { tipo: 'LAVORO', oraInizio: start, oraFine: end, idReparto: bar.idReparto, idAttivita: actCassiere.idAttivita }
            ]
          }
        }
      })
    } else {
      console.warn("User luigi.manfredi not found for shift creation")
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
