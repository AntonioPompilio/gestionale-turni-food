import prisma from '@/app/lib/prisma';
import CreateForm from '@/app/ui/dashboard/dipendenti/create-form';

export default async function Page({ params }) {
    // per mostrare le qualifiche in create-form(posso fare tranquillamente la query, tanto è un server component)
    const qualifications = await prisma.qualifica.findMany({
        orderBy: { nome: 'asc' }
    });

    return (
        <CreateForm availableQualifications={qualifications} />
    );
}
