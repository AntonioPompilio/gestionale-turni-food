// prisma/seed.js
const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcrypt')

const prisma = new PrismaClient()

async function main() {
  console.log('Inizio del seeding...')

  // 1. Pulizia del database (opzionale, per evitare duplicati se ri-lanciate lo script)
  // L'ordine è importante per via delle foreign keys
  await prisma.sottoturno.deleteMany()
  await prisma.turno.deleteMany()
  await prisma.scheduleGiornaliera.deleteMany()
  await prisma.livelloRepartoDipendente.deleteMany()
  await prisma.dipendenteQualifica.deleteMany()
  await prisma.utente.deleteMany()
  await prisma.attivita.deleteMany()
  await prisma.reparto.deleteMany()
  await prisma.qualifica.deleteMany()
  
  console.log('Database pulito.')

  // 2. Creazione Reparti 
  // Uso i reparti menzionati nel tuo prompt: Bistrot, Ristorante, e assumo "Bar" come terzo o "Food"
  const bar = await prisma.reparto.create({ data: { nome: 'Bar' } })
  const ristorante = await prisma.reparto.create({ data: { nome: 'Ristorante' } })
  const bistrot = await prisma.reparto.create({ data: { nome: 'Bistrot' } })

  console.log('Reparti creati.')

  // 3. Creazione Qualifiche 
  const qCassiere = await prisma.qualifica.create({ data: { nome: 'Cassiere' } })
  const qChef = await prisma.qualifica.create({ data: { nome: 'Chef' } })
  

  console.log('Qualifiche create.')

  // 4. Creazione Utenti (Password hashata)
  const passwordHash = await bcrypt.hash('password123', 10) // Password uguale per tutti per test

  // --- RESPONSABILE --- 
  const responsabile = await prisma.utente.create({
    data: {
      username: 'responsabile1',
      password: passwordHash,
      nome: 'Mario',
      cognome: 'Rossi',
      oreContratto: 40,
      ruolo: 'RESPONSABILE',
    },
  })

  // --- DIPENDENTE 1 (Esperto Bar) --- 
  const dipendente1 = await prisma.utente.create({
    data: {
      username: 'luca.bianchi',
      password: passwordHash,
      nome: 'Luca',
      cognome: 'Bianchi',
      oreContratto: 30,
      ruolo: 'DIPENDENTE',
      // Assegno qualifiche
      qualifiche: {
        create: [
          { idQualifica: qCassiere.idQualifica },
          { idQualifica: qChef.idQualifica },
        ]
      },
      // Assegno livelli nei reparti (1-5) [cite: 2]
      livelliReparto: {
        create: [
          { idReparto: bar.idReparto, livello: 5 },
          { idReparto: bistrot.idReparto, livello: 3 }
        ]
      }
    },
  })

  // --- DIPENDENTE 2 (Cucina) ---
  const dipendente2 = await prisma.utente.create({
    data: {
      username: 'giulia.verdi',
      password: passwordHash,
      nome: 'Giulia',
      cognome: 'Verdi',
      oreContratto: 24,
      ruolo: 'DIPENDENTE',
      qualifiche: {
        create: [
          { idQualifica: qCassiere.idQualifica }
        ]
      },
      livelliReparto: {
        create: [
          { idReparto: ristorante.idReparto, livello: 4 }
        ]
      }
    },
  })

  console.log(`Creati utenti: ${responsabile.username}, ${dipendente1.username}, ${dipendente2.username}`)
  console.log('Seeding completato!')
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