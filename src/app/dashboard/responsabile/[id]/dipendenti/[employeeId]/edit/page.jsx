import prisma from '@/app/lib/prisma';//client Prisma per interrogare il database
import EditForm from '@/app/ui/dashboard/dipendenti/edit-form';//componente React che renderizza il form di modifica
import { notFound } from 'next/navigation';//funzione notFound di Next.js, che mostra la pagina 404

export default async function Page({ params }) {
    const { id, employeeId } = await params;//estrae id e employeeId dai parametri dell'URL
    const empIdInt = parseInt(employeeId);//converte employeeId (che arriva come stringa dall'URL) in un numero intero, perché nel database l'id è numerico

    if (isNaN(empIdInt)) {//se la conversione NON produce un numero valido (NaN), mostra la pagina 404 (Not Found)
        notFound();
    }

    const [employee, qualifications] = await Promise.all([//usiamo Promise.all per fare DUE query al database IN PARALLELO
        prisma.utente.findUnique({
            where: { idUtente: empIdInt },//cerchiamo l'utente con questo ID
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
        }),
        prisma.qualifica.findMany({//recuperiamo tutte le qualifiche disponibili, perchè dovranno essere mostrate nel form di modifica
            orderBy: { nome: 'asc' }
        })
    ]);

    if (!employee) {//se non troviamo nessun dipendente con questo ID, mostriamo la pagina 404
        notFound();
    }

    return (
        <EditForm employee={employee} availableQualifications={qualifications} />//ritorniamo il componente EditForm, passandogli i dati del dipendente e le qualifiche disponibili
    );
}
