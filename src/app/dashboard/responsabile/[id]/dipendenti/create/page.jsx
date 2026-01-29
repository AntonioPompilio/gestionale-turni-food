import prisma from '@/app/lib/prisma';
import CreateForm from '@/app/ui/dashboard/dipendenti/create-form';

export default async function Page({ params }) {
    // In server component, we can fetch data directly.
    const qualifications = await prisma.qualifica.findMany({
        orderBy: { nome: 'asc' }
    });

    return (
        <CreateForm availableQualifications={qualifications} />
    );
}
