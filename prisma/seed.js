// prisma/seed.js
const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcrypt')

const prisma = new PrismaClient()

async function main() {
  console.log('Inizio del seeding...')

  // 1. CLEANUP
  console.log('--- Pulizia Database ---')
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
  console.log('--- Creazione Reparti ---')
  const bar = await prisma.reparto.create({ data: { nome: 'Bar' } })
  const ristorante = await prisma.reparto.create({ data: { nome: 'Ristorante' } })
  const bistrot = await prisma.reparto.create({ data: { nome: 'Bistrot' } })

  // 3. FASCIA_REPARTO (Specifiche Operative)
  console.log('--- Creazione Fasce Reparto ---')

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
  console.log('--- Creazione Qualifiche ---')
  const qCassiere = await prisma.qualifica.create({ data: { nome: 'Cassiere' } })
  const qChef = await prisma.qualifica.create({ data: { nome: 'Chef' } })


  // 5. ATTIVITA & Link Reparti/Qualifiche
  console.log('--- Creazione Attivita ---')

  // Bar Activities
  await prisma.attivita.create({ data: { nome: 'Addetto macchina', idReparto: bar.idReparto } })
  await prisma.attivita.create({ data: { nome: 'Servizio al banco', idReparto: bar.idReparto } })
  const actCassiere = await prisma.attivita.create({ data: { nome: 'Cassiere', idReparto: bar.idReparto } })
  // Link Cassiere Activity to Cassiere Qualifica
  await prisma.attivitaQualificaRichiesta.create({
    data: { idAttivita: actCassiere.idAttivita, idQualifica: qCassiere.idQualifica }
  })

  // Ristorante Activities
  // "Servizio in linea" is shared between Ristorante and Bistrot, so we create it as transversal (idReparto: null)
  // or we could specificy distinct names. Here we use transversal to avoid unique name collision.
  const actServizioLinea = await prisma.attivita.create({
    data: { nome: 'Servizio in linea', idReparto: null }
  })

  const actAiutoChef = await prisma.attivita.create({ data: { nome: 'Aiuto chef', idReparto: ristorante.idReparto } })
  const actChef = await prisma.attivita.create({ data: { nome: 'Chef', idReparto: ristorante.idReparto } })

  await prisma.attivitaQualificaRichiesta.create({
    data: { idAttivita: actChef.idAttivita, idQualifica: qChef.idQualifica }
  })

  // Bistrot Activities
  // 'Servizio in linea' already created.
  // Side activities (Scongelo, Cambio olio) are notes, not Attivita entities.


  // 6. UTENTI
  console.log('--- Creazione Utenti ---')
  const passwordHash = await bcrypt.hash('password123', 10)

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
    // Basic uniqueness check loop could be added, but manual list ensures unique.

    return prisma.utente.create({
      data: {
        username,
        password: passwordHash,
        nome,
        cognome,
        oreContratto: 30, // Default avg
        ruolo: 'DIPENDENTE',
        qualifiche: {
          create: qualificheIds.map(qid => ({ idQualifica: qid }))
        },
        livelliReparto: {
          create: livelliIds.map(l => ({ idReparto: l.id, livello: l.lvl }))
        }
      }
    })
  }

  // Generate some realistic staff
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

  console.log(`Creati ${staffList.length + 1} utenti totali.`)


  // 7. Schedulazione Base (Opzionale: 1 giorno di esempio)
  console.log('--- Creazione Schedule Esempio ---')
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

  console.log('Seeding completato con successo!')
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (e) => {
    console.error(e)
    await prisma.$disconnect()
    process.exit(1)
  })
