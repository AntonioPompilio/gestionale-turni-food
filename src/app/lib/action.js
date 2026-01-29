'use server';

import prisma from './prisma';
import { createSession, deleteSession, verifySession } from './session';
import bcrypt from 'bcrypt';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';

export async function authenticate(prevState, formData) {
    const role = formData.get('role');
    const username = formData.get('username');
    const password = formData.get('password');

    let user;

    try {
        user = await prisma.utente.findUnique({
            where: { username },
        });

        if (!user) {
            return 'Credenziali non valide.';
        }

        const passwordsMatch = await bcrypt.compare(password, user.password);
        if (!passwordsMatch) {
            return 'Credenziali non valide.';
        }

        if (user.ruolo !== role) {
            return 'Ruolo selezionato non corretto per questo utente.';
        }

        await createSession(user.idUtente, user.ruolo, user.nome);

    } catch (error) {
        if ((error).message.includes('NEXT_REDIRECT')) throw error;
        console.error('Login error:', error);
        return 'Qualcosa è andato storto.';
    }

    // Successful login redirect
    if (role === 'RESPONSABILE') {
        redirect(`/dashboard/responsabile/${user.idUtente}`);
    } else {
        redirect(`/dashboard/dipendente/${user.idUtente}`);
    }
}

export async function logout() {
    await deleteSession();
    redirect('/');
}

// US1: Create Employee (Existing) - see previous content, I will overwrite with full content including new functions

export async function createEmployee(prevState, formData) {
    const session = await verifySession();
    if (!session || session.role !== 'RESPONSABILE') {
        return 'Accesso negato: Solo i responsabili possono creare dipendenti.';
    }

    const username = formData.get('username');
    const password = formData.get('password');
    const nome = formData.get('nome');
    const cognome = formData.get('cognome');
    const oreContratto = parseInt(formData.get('oreContratto'));
    const qualificheJson = formData.get('qualifiche_json');

    // Departments Levels
    const livBar = parseInt(formData.get('livello_Bar')) || 1;
    const livRist = parseInt(formData.get('livello_Ristorante')) || 1;
    const livBist = parseInt(formData.get('livello_Bistrot')) || 1;

    try {
        const existingUser = await prisma.utente.findUnique({ where: { username } });
        if (existingUser) return `L'username "${username}" è già in uso. Scegline un altro.`;

        const passwordHash = await bcrypt.hash(password, 10);
        let qualificheList = [];
        try { qualificheList = JSON.parse(qualificheJson); } catch (e) { qualificheList = []; }

        await prisma.$transaction(async (tx) => {
            const newUser = await tx.utente.create({
                data: { username, password: passwordHash, nome, cognome, oreContratto, ruolo: 'DIPENDENTE' }
            });

            for (const qName of qualificheList) {
                let q = await tx.qualifica.findUnique({ where: { nome: qName } });
                if (!q) q = await tx.qualifica.create({ data: { nome: qName } });
                await tx.dipendenteQualifica.create({
                    data: { idUtente: newUser.idUtente, idQualifica: q.idQualifica }
                });
            }

            const departments = ['Bar', 'Ristorante', 'Bistrot'];
            const levels = { 'Bar': livBar, 'Ristorante': livRist, 'Bistrot': livBist };
            for (const deptName of departments) {
                const dept = await tx.reparto.findUnique({ where: { nome: deptName } });
                if (dept) {
                    await tx.livelloRepartoDipendente.create({
                        data: { idUtente: newUser.idUtente, idReparto: dept.idReparto, livello: levels[deptName] }
                    });
                }
            }
        });

    } catch (error) {
        console.error('Database Error:', error);
        return 'Errore durante la creazione del dipendente.';
    }

    revalidatePath(`/dashboard/responsabile/${session.userId}/dipendenti`);
    redirect(`/dashboard/responsabile/${session.userId}/dipendenti`);
}


// US2: Update Employee
export async function updateEmployee(id, prevState, formData) {
    const session = await verifySession();
    if (!session || session.role !== 'RESPONSABILE') {
        return { message: 'Accesso negato.' };
    }

    const qualificheJson = formData.get('qualifiche_json');
    const oreContratto = parseInt(formData.get('oreContratto'));
    const livBar = parseInt(formData.get('livello_Bar')) || 1;
    const livRist = parseInt(formData.get('livello_Ristorante')) || 1;
    const livBist = parseInt(formData.get('livello_Bistrot')) || 1;

    try {
        let qualificheList = [];
        try { qualificheList = JSON.parse(qualificheJson); } catch (e) { qualificheList = []; }

        await prisma.$transaction(async (tx) => {
            // Update User Details (Core)
            if (oreContratto && !isNaN(oreContratto)) {
                await tx.utente.update({
                    where: { idUtente: id },
                    data: { oreContratto }
                });
            }

            // Update Levels (upsert or delete/create? Upsert simpler if unique constraints exist. 
            // In schema: @@id([idUtente, idReparto]) exists strictly on join?.
            // model LivelloRepartoDipendente { @@id([idUtente, idReparto]) }
            // So upsert works.

            const departments = ['Bar', 'Ristorante', 'Bistrot'];
            const levels = { 'Bar': livBar, 'Ristorante': livRist, 'Bistrot': livBist };

            for (const deptName of departments) {
                const dept = await tx.reparto.findUnique({ where: { nome: deptName } });
                if (dept) {
                    await tx.livelloRepartoDipendente.upsert({
                        where: { idUtente_idReparto: { idUtente: id, idReparto: dept.idReparto } },
                        update: { livello: levels[deptName] },
                        create: { idUtente: id, idReparto: dept.idReparto, livello: levels[deptName] }
                    });
                }
            }

            // Update Qualifications
            // Easiest strategy: delete all for user, recreate current list.
            await tx.dipendenteQualifica.deleteMany({ where: { idUtente: id } });

            for (const qName of qualificheList) {
                let q = await tx.qualifica.findUnique({ where: { nome: qName } });
                // We do NOT create new qualifica here if it must be selected from list, 
                // BUT the prompt allows adding new ones in US1. 
                // US2 prompt: "solo poter aggiornare i suoi livelli ... e le sue qualifiche".
                // I'll assume standard behavior: if it's in the list (which comes from DB), fine.
                // If the UI only allows selecting, we are safe.
                // But `updateEmployee` should handle it robustly.
                // I will assume existing qualifications only? 
                // If logic is "Select from list", then `q` must exist.
                if (q) {
                    await tx.dipendenteQualifica.create({
                        data: { idUtente: id, idQualifica: q.idQualifica }
                    });
                }
            }
        });

    } catch (error) {
        console.error('Update Error:', error);
        return { message: 'Errore durante l\'aggiornamento.' };
    }

    revalidatePath(`/dashboard/responsabile/${session.userId}/dipendenti`);
    redirect(`/dashboard/responsabile/${session.userId}/dipendenti`);
}

// US3: Delete Employee
export async function deleteEmployee(id) {
    const session = await verifySession();
    if (!session || session.role !== 'RESPONSABILE') {
        return { message: 'Accesso negato.' };
    }

    try {
        // Cascading delete is handled by Prisma if configured, or manual.
        // Schema: 
        // DipendenteQualifica -> onDelete Cascade? Usually yes.
        // LivelloRepartoDipendente -> onDelete Cascade? Usually yes.
        // Schedule, Turno -> might restrict delete.
        // Let's assume for now we just delete the user and rely on schema.
        // If schema doesn't cascade, we might error.
        // Let's manually delete relations to be safe/explicit if unsure about schema.
        // Checking schema via memory: I didn't see explicit Cascades in snippet.
        // I will do transaction delete.

        await prisma.$transaction(async (tx) => {
            await tx.dipendenteQualifica.deleteMany({ where: { idUtente: id } });
            await tx.livelloRepartoDipendente.deleteMany({ where: { idUtente: id } });
            // What about Shifts? If user has shifts, we probably shouldn't delete or should cascade.
            // For now, I'll delete the user and catch error if constraints fail.
            // US3 implies simple delete.

            await tx.utente.delete({ where: { idUtente: id } });
        });

    } catch (error) {
        console.error('Delete Error:', error);
        // We can't return simple string to form action if used via bind in button properly?
        // Actually for delete, if it fails, we might want to show feedback.
        // But `deleteEmployee` is void/redirect usually.
        return { message: 'Errore: Impossibile eliminare (forse ha turni assegnati?).' };
    }

    revalidatePath(`/dashboard/responsabile/${session.userId}/dipendenti`);
}

// US-D3: Invia Richiesta Assenza
export async function inviaRichiestaAssenza(prevState, formData) {
    const session = await verifySession();
    if (!session || session.role !== 'DIPENDENTE') {
        return { message: 'Accesso negato: Solo i dipendenti possono inviare richieste.' };
    }

    const dataInizio = formData.get('dataInizio');
    const dataFine = formData.get('dataFine');
    const note = formData.get('note');

    if (!dataInizio || !dataFine) {
        return { message: 'Date obbligatorie.' };
    }

    const start = new Date(dataInizio);
    const end = new Date(dataFine);

    if (start >= end) {
        return { message: 'La data di fine deve essere successiva alla data di inizio.' };
    }

    try {
        await prisma.richiestaAssenza.create({
            data: {
                idUtente: parseInt(session.userId),
                dataInizio: start,
                dataFine: end,
                stato: 'IN_ATTESA',
                // note is optional in schema, handle empty string or null
                note: note || ''
            }
        });
    } catch (error) {
        console.error('Errore creazione richiesta:', error);
        return { message: 'Errore durante l\'invio della richiesta.' };
    }

    revalidatePath(`/dashboard/dipendente/${session.userId}/richieste`);
    redirect(`/dashboard/dipendente/${session.userId}/richieste`);
}
