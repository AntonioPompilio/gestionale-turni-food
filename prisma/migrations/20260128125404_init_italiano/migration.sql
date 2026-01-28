-- CreateTable
CREATE TABLE "Utente" (
    "idUtente" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "cognome" TEXT NOT NULL,
    "oreContratto" INTEGER NOT NULL,
    "ruolo" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "Reparto" (
    "idReparto" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "nome" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "FasciaReparto" (
    "idFascia" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "periodo" TEXT NOT NULL,
    "oraInizio" TEXT NOT NULL,
    "oraFine" TEXT NOT NULL,
    "personaleMinimo" INTEGER NOT NULL,
    "idReparto" INTEGER NOT NULL,
    CONSTRAINT "FasciaReparto_idReparto_fkey" FOREIGN KEY ("idReparto") REFERENCES "Reparto" ("idReparto") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Qualifica" (
    "idQualifica" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "nome" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "DipendenteQualifica" (
    "idUtente" INTEGER NOT NULL,
    "idQualifica" INTEGER NOT NULL,

    PRIMARY KEY ("idUtente", "idQualifica"),
    CONSTRAINT "DipendenteQualifica_idUtente_fkey" FOREIGN KEY ("idUtente") REFERENCES "Utente" ("idUtente") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DipendenteQualifica_idQualifica_fkey" FOREIGN KEY ("idQualifica") REFERENCES "Qualifica" ("idQualifica") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LivelloRepartoDipendente" (
    "idUtente" INTEGER NOT NULL,
    "idReparto" INTEGER NOT NULL,
    "livello" INTEGER NOT NULL,

    PRIMARY KEY ("idUtente", "idReparto"),
    CONSTRAINT "LivelloRepartoDipendente_idUtente_fkey" FOREIGN KEY ("idUtente") REFERENCES "Utente" ("idUtente") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "LivelloRepartoDipendente_idReparto_fkey" FOREIGN KEY ("idReparto") REFERENCES "Reparto" ("idReparto") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Attivita" (
    "idAttivita" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "nome" TEXT NOT NULL,
    "idReparto" INTEGER,
    CONSTRAINT "Attivita_idReparto_fkey" FOREIGN KEY ("idReparto") REFERENCES "Reparto" ("idReparto") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AttivitaQualificaRichiesta" (
    "idAttivita" INTEGER NOT NULL,
    "idQualifica" INTEGER NOT NULL,

    PRIMARY KEY ("idAttivita", "idQualifica"),
    CONSTRAINT "AttivitaQualificaRichiesta_idAttivita_fkey" FOREIGN KEY ("idAttivita") REFERENCES "Attivita" ("idAttivita") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "AttivitaQualificaRichiesta_idQualifica_fkey" FOREIGN KEY ("idQualifica") REFERENCES "Qualifica" ("idQualifica") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ScheduleGiornaliera" (
    "idSchedule" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "data" DATETIME NOT NULL,
    "stato" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "Turno" (
    "idTurno" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "oraInizio" DATETIME NOT NULL,
    "oraFine" DATETIME NOT NULL,
    "idSchedule" INTEGER NOT NULL,
    "idUtente" INTEGER NOT NULL,
    CONSTRAINT "Turno_idSchedule_fkey" FOREIGN KEY ("idSchedule") REFERENCES "ScheduleGiornaliera" ("idSchedule") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Turno_idUtente_fkey" FOREIGN KEY ("idUtente") REFERENCES "Utente" ("idUtente") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Sottoturno" (
    "idSottoturno" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "tipo" TEXT NOT NULL,
    "oraInizio" DATETIME NOT NULL,
    "oraFine" DATETIME NOT NULL,
    "note" TEXT,
    "idTurno" INTEGER NOT NULL,
    "idReparto" INTEGER,
    "idAttivita" INTEGER,
    CONSTRAINT "Sottoturno_idTurno_fkey" FOREIGN KEY ("idTurno") REFERENCES "Turno" ("idTurno") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Sottoturno_idReparto_fkey" FOREIGN KEY ("idReparto") REFERENCES "Reparto" ("idReparto") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Sottoturno_idAttivita_fkey" FOREIGN KEY ("idAttivita") REFERENCES "Attivita" ("idAttivita") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RichiestaAssenza" (
    "idRichiesta" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "dataInizio" DATETIME NOT NULL,
    "dataFine" DATETIME NOT NULL,
    "stato" TEXT NOT NULL,
    "idUtente" INTEGER NOT NULL,
    CONSTRAINT "RichiestaAssenza_idUtente_fkey" FOREIGN KEY ("idUtente") REFERENCES "Utente" ("idUtente") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Utente_username_key" ON "Utente"("username");

-- CreateIndex
CREATE UNIQUE INDEX "Reparto_nome_key" ON "Reparto"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "Qualifica_nome_key" ON "Qualifica"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "Attivita_nome_key" ON "Attivita"("nome");
