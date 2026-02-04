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
          oreContratto: 40, // Default max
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
      // --- BAR STAFF (Need ~8-9 people for 225h load) ---
      // Cassieri
      { n: 'Luigi', c: 'Manfredi', q: [qCassiere.idQualifica], l: [{ id: bar.idReparto, lvl: 5 }, { id: bistrot.idReparto, lvl: 3 }] },
      { n: 'Anna', c: 'Esposito', q: [qCassiere.idQualifica], l: [{ id: bar.idReparto, lvl: 4 }] },
      { n: 'Marco', c: 'Ricci', q: [qCassiere.idQualifica], l: [{ id: bar.idReparto, lvl: 4 }] },
      { n: 'Monica', c: 'Galli', q: [qCassiere.idQualifica], l: [{ id: bar.idReparto, lvl: 5 }] },
      { n: 'Alessandro', c: 'Zanoli', q: [qCassiere.idQualifica], l: [{ id: bar.idReparto, lvl: 5 }] },
      // Generic Bar
      { n: 'Jessica', c: 'DeLuca', q: [], l: [{ id: bar.idReparto, lvl: 4 }] },
      { n: 'Francesca', c: 'Rizzo', q: [], l: [{ id: bar.idReparto, lvl: 3 }] },
      { n: 'Matteo', c: 'Lombardi', q: [], l: [{ id: bar.idReparto, lvl: 3 }] },
      { n: 'Alessia', c: 'Ferri', q: [], l: [{ id: bar.idReparto, lvl: 3 }] },

      // --- RISTORANTE STAFF (Need ~10 people for 300h load) ---
      // Chefs
      { n: 'Giacomo', c: 'Ferrari', q: [qChef.idQualifica], l: [{ id: ristorante.idReparto, lvl: 5 }] },
      { n: 'Martina', c: 'Greco', q: [qChef.idQualifica], l: [{ id: ristorante.idReparto, lvl: 4 }] },
      { n: 'Paolo', c: 'Bruno', q: [qChef.idQualifica], l: [{ id: ristorante.idReparto, lvl: 4 }] },
      { n: 'Antonio', c: 'Russo', q: [qChef.idQualifica], l: [{ id: ristorante.idReparto, lvl: 3 }] },
      { n: 'Elena', c: 'Marchetti', q: [qChef.idQualifica], l: [{ id: ristorante.idReparto, lvl: 3 }] },
      // Generic Ristorante
      { n: 'Federico', c: 'Marino', q: [], l: [{ id: ristorante.idReparto, lvl: 3 }, { id: bistrot.idReparto, lvl: 3 }] },
      { n: 'Lorenzo', c: 'Fontana', q: [], l: [{ id: ristorante.idReparto, lvl: 3 }] },
      { n: 'Silvia', c: 'Caruso', q: [], l: [{ id: ristorante.idReparto, lvl: 3 }] },
      { n: 'Marta', c: 'Vitale', q: [], l: [{ id: ristorante.idReparto, lvl: 3 }] },
      { n: 'Pietro', c: 'Pugliese', q: [], l: [{ id: ristorante.idReparto, lvl: 3 }] },

      // --- BISTROT STAFF (Need ~10 people for 260h load) ---
      // Davide Costa was Overloaded (Lvl 5). Reducing to 3 to share load.
      { n: 'Davide', c: 'Costa', q: [], l: [{ id: bistrot.idReparto, lvl: 3 }] },
      { n: 'Simone', c: 'Piras', q: [], l: [{ id: bistrot.idReparto, lvl: 5 }] }, // Promoted to help balance
      { n: 'Giovanni', c: 'Sartori', q: [], l: [{ id: bistrot.idReparto, lvl: 3 }] },
      { n: 'Valentina', c: 'Giordano', q: [], l: [{ id: bistrot.idReparto, lvl: 3 }] },
      { n: 'Riccardo', c: 'Serra', q: [], l: [{ id: bistrot.idReparto, lvl: 3 }] },
      { n: 'Nicola', c: 'Riva', q: [], l: [{ id: bistrot.idReparto, lvl: 3 }] },
      { n: 'Tommaso', c: 'Sala', q: [], l: [{ id: bistrot.idReparto, lvl: 3 }] },
      // Jolly/Shared
      { n: 'Chiara', c: 'Conti', q: [], l: [{ id: bar.idReparto, lvl: 3 }, { id: bistrot.idReparto, lvl: 4 }] },

      // --- SUPER JOLLY (High Availability & Skills) ---
      {
        n: 'Gabriele', c: 'Moretti',
        q: [qCassiere.idQualifica, qChef.idQualifica],
        l: [{ id: bar.idReparto, lvl: 4 }, { id: ristorante.idReparto, lvl: 4 }, { id: bistrot.idReparto, lvl: 4 }]
      },
      {
        n: 'Vittoria', c: 'Santi',
        q: [qCassiere.idQualifica, qChef.idQualifica],
        l: [{ id: bar.idReparto, lvl: 3 }, { id: ristorante.idReparto, lvl: 3 }, { id: bistrot.idReparto, lvl: 3 }]
      },
      {
        n: 'Edoardo', c: 'Rinaldi',
        q: [qCassiere.idQualifica, qChef.idQualifica],
        l: [{ id: bar.idReparto, lvl: 5 }, { id: ristorante.idReparto, lvl: 3 }, { id: bistrot.idReparto, lvl: 4 }]
      },
      {
        n: 'Camilla', c: 'Pellegrini',
        q: [qCassiere.idQualifica, qChef.idQualifica],
        l: [{ id: bar.idReparto, lvl: 3 }, { id: ristorante.idReparto, lvl: 5 }, { id: bistrot.idReparto, lvl: 3 }]
      },
      // Backup Specialists (Level 5) to prevent holes when main staff rests
      {
        n: 'Claudio', c: 'Moretti',
        q: [qCassiere.idQualifica],
        l: [{ id: bar.idReparto, lvl: 5 }]
      },
      {
        n: 'Giorgio', c: 'Valli',
        q: [qChef.idQualifica],
        l: [{ id: ristorante.idReparto, lvl: 5 }]
      },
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
    // Se ha livelli, prende uno random tra quelli disponibili per variare. Altrimenti Random tra i 3 reparti.
    const getRepartoId = (dip, allReparti) => {
      if (dip.livelliReparto && dip.livelliReparto.length > 0) {
        const randomIndex = Math.floor(Math.random() * dip.livelliReparto.length);
        return dip.livelliReparto[randomIndex].idReparto;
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
      const isMorning = i % 2 === 0;

      // Assegna Reparto Principale
      const idReparto = getRepartoId(dip, allReparti);
      // Trova nome reparto per logica custom
      const nomeReparto = allReparti.find(r => r.idReparto === idReparto)?.nome || '';

      // Offset stagger per le pause (0, 30, 60 minuti) per evitare che tutti vadano in pausa insieme
      // Usiamo modulo 3 per variare
      const pauseOffsetMinutes = (i % 3) * 30;

      // Genera turni per la settimana
      for (let dayIdx = 0; dayIdx < 7; dayIdx++) {
        // Se è giorno di riposo, salta
        if (myOffPattern.includes(dayIdx)) continue;

        const currentDay = new Date(specificMonday);
        currentDay.setDate(currentDay.getDate() + dayIdx);

        // Calcola Start/End Turno generale
        const start = new Date(currentDay);
        const end = new Date(currentDay);

        let subshifts = [];

        // --- LOGICA SPECIALE PER LUNEDÌ (Oggi) ---
        if (dayIdx === 0) {
          // Generiamo sottoturni dettagliati
          if (nomeReparto === 'Bar') {
            if (isMorning) {
              // 07:30 - 14:30
              start.setHours(7, 30, 0, 0);
              end.setHours(14, 30, 0, 0);

              // Sub 1: Apertura/Colazioni
              let t1 = new Date(start); let t2 = new Date(start); t2.setHours(11, 0);
              // Staggered end? No, keep logic simple but stagger pause start

              subshifts.push({ tipo: 'LAVORO', oraInizio: t1, oraFine: t2, idReparto, note: 'Colazioni' });

              // Sub 2: Pausa (STAGGERED)
              // Base pause start: 11:00. Add offset.
              t1 = new Date(t2);
              t1.setMinutes(t1.getMinutes() + pauseOffsetMinutes);
              // Adjusted: se l'offset spinge troppo in là, accorcia il primo lavoro o sposta tutto?
              // Per semplicità, cambiamo solo l'orario della pausa e adattiamo i blocchi lavoro attorno.
              // Ricalcoliamo blocchi dinamici:

              // Blocco 1 finisce dove inizia la pausa
              subshifts[0].oraFine = t1;

              // Pausa di 30 min
              t2 = new Date(t1); t2.setMinutes(t2.getMinutes() + 30);
              subshifts.push({ tipo: 'PAUSA', oraInizio: t1, oraFine: t2 });

              // Sub 3: Servizio fino alla fine
              t1 = new Date(t2); t2 = new Date(end);
              // Se la pausa finisce dopo la fine del turno (boundary check), fix
              if (t1 < t2) {
                subshifts.push({ tipo: 'LAVORO', oraInizio: t1, oraFine: t2, idReparto, note: 'Servizio' });
              } else {
                // Pausa troppo tardi? Clamp?
                // Ignoriamo edge cases estremi per il seed demo, assumiamo offset max 60 min su turno di 7 ore ok.
              }

            } else {
              // 14:30 - 21:30
              start.setHours(14, 30, 0, 0);
              end.setHours(21, 30, 0, 0);

              // Sub 1: Pomeriggio
              // Base pause start around 18:00
              let basePause = new Date(start); basePause.setHours(18, 0);
              basePause.setMinutes(basePause.getMinutes() + pauseOffsetMinutes);

              let t1 = new Date(start); let t2 = new Date(basePause);
              subshifts.push({ tipo: 'LAVORO', oraInizio: t1, oraFine: t2, idReparto });

              // Sub 2: Pausa
              t1 = new Date(t2); t2 = new Date(t1); t2.setMinutes(t2.getMinutes() + 30);
              subshifts.push({ tipo: 'PAUSA', oraInizio: t1, oraFine: t2 });

              // Sub 3: Sera/Chiusura
              t1 = new Date(t2); t2 = new Date(end);
              if (t1 < t2) {
                subshifts.push({ tipo: 'LAVORO', oraInizio: t1, oraFine: t2, idReparto, note: 'Aperitivi e Chiusura' });
              }
            }
          } else if (nomeReparto === 'Ristorante') {
            if (isMorning) {
              // 07:30 - 14:30 
              start.setHours(7, 30, 0, 0);
              end.setHours(14, 30, 0, 0);

              // Base pause: 13:00 (più tardi per ristorante)
              let basePause = new Date(start); basePause.setHours(13, 0);
              // Less staggering during peak service? Or different staggering.
              basePause.setMinutes(basePause.getMinutes() + (pauseOffsetMinutes % 30)); // Max 30 min offset

              let t1 = new Date(start); let t2 = new Date(basePause);
              subshifts.push({ tipo: 'LAVORO', oraInizio: t1, oraFine: t2, idReparto, note: 'Prep & Service' });

              // Pausa
              t1 = new Date(t2); t2 = new Date(t1); t2.setMinutes(t2.getMinutes() + 30);
              subshifts.push({ tipo: 'PAUSA', oraInizio: t1, oraFine: t2 });

              // Fine
              t1 = new Date(t2); t2 = new Date(end);
              if (t1 < t2) { subshifts.push({ tipo: 'LAVORO', oraInizio: t1, oraFine: t2, idReparto }); }

            } else {
              // 16:00 - 23:00 (Spostiamo un po' per coprire la cena, anche se vincolo turno era diverso, adattiamo per realismo)
              // Ma rimaniamo nel "Turno Sera" standard definito sopra 14:30-21:30 per coerenza, adattiamo attività.
              start.setHours(14, 30, 0, 0);
              end.setHours(21, 30, 0, 0);

              // Pause around 17:30 before dinner peak
              let basePause = new Date(start); basePause.setHours(17, 30);
              basePause.setMinutes(basePause.getMinutes() + pauseOffsetMinutes);

              let t1 = new Date(start); let t2 = new Date(basePause);
              subshifts.push({ tipo: 'LAVORO', oraInizio: t1, oraFine: t2, idReparto, note: 'Prep Cena' });

              // Pausa
              t1 = new Date(t2); t2 = new Date(t1); t2.setMinutes(t2.getMinutes() + 30);
              subshifts.push({ tipo: 'PAUSA', oraInizio: t1, oraFine: t2 });

              // Servizio Cena
              t1 = new Date(t2); t2 = new Date(end);
              if (t1 < t2) { subshifts.push({ tipo: 'LAVORO', oraInizio: t1, oraFine: t2, idReparto, note: 'Servizio Cena' }); }
            }
          } else {
            // BISTROT - similar staggers
            if (isMorning) {
              // 07:30 - 14:30
              start.setHours(7, 30, 0, 0);
              end.setHours(14, 30, 0, 0);

              // Pause 11:30
              let basePause = new Date(start); basePause.setHours(11, 30);
              basePause.setMinutes(basePause.getMinutes() + pauseOffsetMinutes);

              let t1 = new Date(start); let t2 = new Date(basePause);
              subshifts.push({ tipo: 'LAVORO', oraInizio: t1, oraFine: t2, idReparto, note: 'Prep & Service' });

              t1 = new Date(t2); t2 = new Date(t1); t2.setMinutes(t2.getMinutes() + 30);
              subshifts.push({ tipo: 'PAUSA', oraInizio: t1, oraFine: t2 });

              t1 = new Date(t2); t2 = new Date(end);
              if (t1 < t2) subshifts.push({ tipo: 'LAVORO', oraInizio: t1, oraFine: t2, idReparto });

            } else {
              // 14:30 - 21:30
              start.setHours(14, 30, 0, 0);
              end.setHours(21, 30, 0, 0);

              // Pause soon
              let basePause = new Date(start); basePause.setMinutes(basePause.getMinutes() + 30 + pauseOffsetMinutes); // 15:00+

              let t1 = new Date(start); let t2 = new Date(basePause);
              subshifts.push({ tipo: 'LAVORO', oraInizio: t1, oraFine: t2, idReparto });

              t1 = new Date(t2); t2 = new Date(t1); t2.setMinutes(t2.getMinutes() + 30);
              subshifts.push({ tipo: 'PAUSA', oraInizio: t1, oraFine: t2 });

              t1 = new Date(t2); t2 = new Date(end);
              if (t1 < t2) subshifts.push({ tipo: 'LAVORO', oraInizio: t1, oraFine: t2, idReparto });
            }
          }

        } else {
          // --- ALTRI GIORNI (Standard) ---
          if (isMorning) {
            start.setHours(7, 30, 0, 0);
            end.setHours(14, 30, 0, 0);
          } else {
            start.setHours(14, 30, 0, 0);
            end.setHours(21, 30, 0, 0);
          }
          subshifts.push({
            tipo: 'LAVORO',
            oraInizio: start,
            oraFine: end,
            idReparto: idReparto
          });
        }

        await prisma.turno.create({
          data: {
            idSchedule: scheduleMap[dayIdx],
            idUtente: dip.idUtente,
            oraInizio: start,
            oraFine: end,
            sottoturni: {
              create: subshifts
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
