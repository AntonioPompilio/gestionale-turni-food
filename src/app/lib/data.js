//importo il client di prisma
import prisma from './prisma';

//funzione per ottenere il profilo di un dipendente
export async function getEmployeeProfile(id) {
    try {
        const user = await prisma.utente.findUnique({
            where: { idUtente: Number(id) },
            include: {
                qualifiche: {
                    include: {
                        qualifica: true
                    }
                },
                livelliReparto: {
                    include: {
                        reparto: true
                    }
                }
            }
        });
        return user;
    } catch (error) {
        console.error('Database Error:', error);
        throw new Error('Failed to fetch employee profile.');
    }
}
