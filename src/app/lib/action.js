'use server';

import prisma from './prisma';
import { createSession, deleteSession } from './session';
import bcrypt from 'bcrypt';
import { redirect } from 'next/navigation';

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
        // If it's a redirect error (which might happen if we redirected inside try), rethrow.
        // But we are redirecting OUTSIDE try now.
        // However, database errors should be caught.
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
