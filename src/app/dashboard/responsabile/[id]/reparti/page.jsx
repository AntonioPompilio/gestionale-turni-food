import prisma from '@/app/lib/prisma';
import RepartoCard from '@/app/ui/dashboard/reparti/reparto-card';
import { PlusIcon } from '@heroicons/react/24/outline';

export default async function Page() {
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
                    <RepartoCard key={reparto.idReparto} reparto={reparto} />
                ))}
            </div>

            <div className="mt-10 flex justify-center">
                <button className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 duration-200">
                    <PlusIcon className="w-5 h-5" />
                    Aggiungi nuovo reparto
                </button>
            </div>
        </main>
    );
}
