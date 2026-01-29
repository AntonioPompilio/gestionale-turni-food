import prisma from '@/app/lib/prisma';
import Link from 'next/link';

export default async function Page({ params }) {
    const { id } = await params;

    const dipendenti = await prisma.utente.findMany({
        where: { ruolo: 'DIPENDENTE' },
        select: { idUtente: true, nome: true, cognome: true, username: true }
    });

    return (
        <div className="w-full">
            <div className="flex w-full items-center justify-between">
                <h1 className="text-2xl font-semibold text-gray-900">Dipendenti</h1>
            </div>
            <div className="mt-4 flow-root">
                <div className="inline-block min-w-full align-middle">
                    <div className="rounded-lg bg-gray-50 p-2 md:pt-0">
                        <div className="md:hidden">
                            {dipendenti?.map((dipendente) => (
                                <div
                                    key={dipendente.idUtente}
                                    className="mb-2 w-full rounded-md bg-white p-4"
                                >
                                    <div className="flex items-center justify-between border-b pb-4">
                                        <div>
                                            <div className="mb-2 flex items-center">
                                                <p>{dipendente.nome} {dipendente.cognome}</p>
                                            </div>
                                            <p className="text-sm text-gray-500">{dipendente.username}</p>
                                        </div>
                                    </div>
                                    <div className="flex w-full items-center justify-between pt-4">
                                        <div className="flex justify-end gap-3">
                                            <button className="rounded-md border p-2 hover:bg-gray-100 text-sm">
                                                Modifica
                                            </button>
                                            <button className="rounded-md border p-2 hover:bg-gray-100 text-red-600 text-sm">
                                                Elimina
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <table className="hidden min-w-full text-gray-900 md:table">
                            <thead className="rounded-lg text-left text-sm font-normal">
                                <tr>
                                    <th scope="col" className="px-4 py-5 font-medium sm:pl-6">
                                        Nome
                                    </th>
                                    <th scope="col" className="px-3 py-5 font-medium">
                                        Cognome
                                    </th>
                                    <th scope="col" className="px-3 py-5 font-medium">
                                        Username
                                    </th>
                                    <th scope="col" className="relative py-3 pl-6 pr-3">
                                        <span className="sr-only">Edit</span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="bg-white">
                                {dipendenti?.map((dipendente) => (
                                    <tr
                                        key={dipendente.idUtente}
                                        className="w-full border-b py-3 text-sm last-of-type:border-none [&:first-child>td:first-child]:rounded-tl-lg [&:first-child>td:last-child]:rounded-tr-lg [&:last-child>td:first-child]:rounded-bl-lg [&:last-child>td:last-child]:rounded-br-lg"
                                    >
                                        <td className="whitespace-nowrap py-3 pl-6 pr-3">
                                            <div className="flex items-center gap-3">
                                                <p>{dipendente.nome}</p>
                                            </div>
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-3">
                                            {dipendente.cognome}
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-3">
                                            {dipendente.username}
                                        </td>
                                        <td className="whitespace-nowrap py-3 pl-6 pr-3">
                                            <div className="flex justify-end gap-3">
                                                <button className="rounded-md border px-3 py-1 hover:bg-gray-100 text-sm">
                                                    Modifica
                                                </button>
                                                <button className="rounded-md border px-3 py-1 hover:bg-gray-100 text-red-600 text-sm">
                                                    Elimina
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
            <div className="mt-5 flex w-full justify-center">
                <Link
                    href={`/dashboard/responsabile/${id}/dipendenti/create`}
                    className="flex h-10 items-center rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                    Aggiungi nuovo dipendente
                </Link>
            </div>
        </div>
    );
}
