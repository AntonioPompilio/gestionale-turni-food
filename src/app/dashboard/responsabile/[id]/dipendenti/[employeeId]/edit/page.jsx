import prisma from '@/app/lib/prisma';
import EditForm from '@/app/ui/dashboard/dipendenti/edit-form';
import { notFound } from 'next/navigation';

export default async function Page({ params }) {
    const { id, employeeId } = await params;
    const empIdInt = parseInt(employeeId);

    if (isNaN(empIdInt)) {
        notFound();
    }

    const [employee, qualifications] = await Promise.all([
        prisma.utente.findUnique({
            where: { idUtente: empIdInt },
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
        prisma.qualifica.findMany({
            orderBy: { nome: 'asc' }
        })
    ]);

    if (!employee) {
        notFound();
    }

    return (
        <EditForm employee={employee} availableQualifications={qualifications} />
    );
}
