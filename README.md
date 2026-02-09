# Gestionale Turni Food

Un sistema completo per la gestione dei turni del personale nel settore della ristorazione (Bar, Ristorante, Bistrot). Sviluppato con **Next.js**, **Prisma** e **TailwindCSS**.

## 📋 Panoramica

Questo progetto offre una soluzione per ottimizzare la pianificazione dei turni, garantendo la copertura necessaria per ogni fascia oraria e rispettando i vincoli contrattuali e le competenze dei dipendenti. Include funzionalità per la gestione automatica e manuale dei turni, dei sottoturni (attività specifiche e pause) e delle assenze.

## ✨ Funzionalità Principali

### 👥 Gestione Personale
- **Profili Dipendenti**: Gestione anagrafica, ruoli (Responsabile, Dipendente), ore contrattuali.
- **Qualifiche e Competenze**: Assegnazione di qualifiche (es. Chef, Cassiere) e livelli di competenza (1-5) per reparto.
- **Gestione Assenze**: Richieste di ferie/permessi con workflow di approvazione.
- **Soft Delete**: Sospensione/riattivazione dei dipendenti senza perdita di dati storici.

### 🏢 Gestione Reparti
- **Configurazione Reparti**: Definizione di orari di apertura e chiusura differenziati per giorni feriali (LUN-GIO) e weekend (VEN-DOM).
- **Fabbisogno**: Impostazione del personale minimo richiesto per fascia oraria.
- **Attività Specifiche**: Gestione di attività ricorrenti (es. "Scongelo dolci", "Cambio olio") o mansioni specifiche.

### 📅 Pianificazione Turni
- **Generazione Automatica**: Algoritmo per la creazione di bozze di turni basato su vincoli, disponibilità e competenze.
- **Gestione Manuale**: Editor visuale (Grid & Timeline) per creare, modificare e spostare turni.
- **Sottoturni**: Dettaglio delle attività all'interno del turno (es. 2 ore cassa, 30 min pausa, 4 ore servizio).
- **Pubblicazione**: Flusso di lavoro con stati "Bozza" e "Pubblicato".
- **Controlli**: Alert per turni scoperti, sovrapposizioni o violazioni di ore contrattuali.

## 🛠️ Tech Stack

- **Frontend**: Next.js 16 (App Router)
- **Database**: SQLite (tramite Prisma ORM)
- **Styling**: TailwindCSS 4
- **Date Handling**: date-fns
- **Authentication**: JWT & Bcrypt (Implementazione custom)
- **Icons**: Heroicons

## 🚀 Installazione e Setup

### Prerequisiti
- Node.js (versione 18 o superiore raccomandata)
- npm

### Passaggi

1.  **Clona il repository:**
    ```bash
    git clone [url-del-tuo-repo]
    cd gestionale-turni-food
    ```

2.  **Installa le dipendenze:**
    ```bash
    npm install
    ```

3.  **Configura il Database:**
    Crea il file del database SQLite e applica le migrazioni:
    ```bash
    npx prisma migrate dev --name init
    ```

4.  **Popola il Database (Opzionale):**
    Il progetto include uno script di seed per inserire dati iniziali (utenti, reparti, configurazioni):
    ```bash
    npx prisma db seed
    ```

5.  **Avvia l'ambiente di sviluppo:**
    ```bash
    npm run dev
    ```
    L'applicazione sarà accessibile su `http://localhost:3000`.

## 📂 Struttura del Progetto

- `/src/app`: Pagine e routing (App Router).
- `/src/components`: Componenti UI riutilizzabili.
- `/src/lib`: Logica di business, utility e configurazioni.
- `/prisma`: Schema del database e script di seed.
- `/public`: Assets statici.

## 🔐 Credenziali di Default (Seed)

Se hai eseguito il seed, potresti avere utenti predefiniti (controlla `prisma/seed.js` per i dettagli esatti):
- **Username**: `responsabile1` (Responsabile) o `nome.cognome(es:mario.rossi)` (dipendente)
- **Password**: `password123`

## 🤝 Contribuire

Sentiti libero di aprire Issues o un Pull Request per migliorare il progetto.


