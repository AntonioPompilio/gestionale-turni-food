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

// US1: Create Employee
export async function createEmployee(prevState, formData) {
    // 1. Validate Session (Must be RESPONSABILE)
    const session = await verifySession();
    if (!session || session.role !== 'RESPONSABILE') {
        return 'Accesso negato: Solo i responsabili possono creare dipendenti.';
    }

    // 2. Extract Data
    const username = formData.get('username');
    const password = formData.get('password');
    const nome = formData.get('nome');
    const cognome = formData.get('cognome');
    const oreContratto = parseInt(formData.get('oreContratto'));
    const qualificheJson = formData.get('qualifiche_json'); // JSON string from hidden input

    // Departments Levels
    const livBar = parseInt(formData.get('livello_Bar')) || 1;
    const livRist = parseInt(formData.get('livello_Ristorante')) || 1;
    const livBist = parseInt(formData.get('livello_Bistrot')) || 1;

    try {
        // 3. Check Username Uniqueness
        const existingUser = await prisma.utente.findUnique({
            where: { username }
        });

        if (existingUser) {
            return `L'username "${username}" è già in uso. Scegline un altro.`;
        }

        // 4. Hash Password
        const passwordHash = await bcrypt.hash(password, 10);

        // 5. Parse Qualifications
        let qualificheList = [];
        try {
            qualificheList = JSON.parse(qualificheJson);
        } catch (e) {
            qualificheList = [];
        }

        // 6. DB Transaction to create user and related records
        // First we need to ensure Qualifiche exist in DB or find their IDs.
        // Usually, Qualifica table has fixed entries or dynamic.
        // Prompt says "poter aggiungere le qualifiche". 
        // If they are specific strings, maybe we create them if missing? 
        // Or we assume they are text. The schema has 'Qualifica' model.
        // Let's find or create the Qualifica entities first.

        await prisma.$transaction(async (tx) => {
            // Create user
            const newUser = await tx.utente.create({
                data: {
                    username,
                    password: passwordHash,
                    nome,
                    cognome,
                    oreContratto,
                    ruolo: 'DIPENDENTE'
                }
            });

            // Handle Qualifications
            for (const qName of qualificheList) {
                // Upsert qualifica (find ID if exists, create if not?)
                // Schema has nome @unique.
                // Using upsert might fail parallelly but here is fine.
                let q = await tx.qualifica.findUnique({ where: { nome: qName } });
                if (!q) {
                    q = await tx.qualifica.create({ data: { nome: qName } });
                }

                // Link to user
                await tx.dipendenteQualifica.create({
                    data: {
                        idUtente: newUser.idUtente,
                        idQualifica: q.idQualifica
                    }
                });
            }

            // Handle Department Levels
            // We need Reparto IDs. 
            // We assume names "Bar", "Ristorante", "Bistrot" exist from Seed.
            const departments = ['Bar', 'Ristorante', 'Bistrot'];
            const levels = { 'Bar': livBar, 'Ristorante': livRist, 'Bistrot': livBist };

            for (const deptName of departments) {
                const dept = await tx.reparto.findUnique({ where: { nome: deptName } });
                if (dept) {
                    await tx.livelloRepartoDipendente.create({
                        data: {
                            idUtente: newUser.idUtente,
                            idReparto: dept.idReparto,
                            livello: levels[deptName]
                        }
                    });
                }
            }
        });

    } catch (error) {
        console.error('Database Error:', error);
        return 'Errore durante la creazione del dipendente.';
    }

    // 7. Revalidate and Redirect
    revalidatePath(`/dashboard/responsabile/${session.userId}/dipendenti`);
    redirect(`/dashboard/responsabile/${session.userId}/dipendenti`);
}
