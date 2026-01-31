import prisma from '@/app/lib/prisma';
import RepartoCard from '@/app/ui/dashboard/reparti/reparto-card';
import { PlusIcon } from '@heroicons/react/24/outline';

export default async function Page({ params }) {
    const { id } = await params;
    const reparti = await prisma.reparto.findMany({
        include: {
            fasce: true,
        },
    });

    return (
        <main>
            <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl md:text-2xl font-bold text-gray-800">
                    Gestione Reparti
                </h2>
            </div>

            <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {reparti.map((reparto) => (
                    <RepartoCard key={reparto.idReparto} reparto={reparto} responsabileId={id} />
                ))}
            </div>


        </main>
    );
}
