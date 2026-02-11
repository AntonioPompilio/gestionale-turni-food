import prisma from '@/app/lib/prisma'; // Client Prisma per interrogare il database
import Link from 'next/link'; // Componente Next.js per la navigazione tra pagine
import { DeleteEmployeeButton, UpdateEmployeeButton } from '@/app/ui/dashboard/dipendenti/buttons'; // Bottoni per modificare/eliminare dipendenti
import EmployeeDetailPopup from '@/app/ui/dashboard/dipendenti/detail-popup'; // Componente che mostra i dettagli del dipendente in un popup

export default async function Page({ params }) {
    // Estrae l'id del responsabile dai parametri dell'URL
    const { id } = await params;

    // Recupera tutti gli utenti con ruolo 'DIPENDENTE'
    // includendo anche:
    // - qualifiche (e per ciascuna, la qualifica collegata)
    // - livelliReparto (e per ciascuno, il reparto collegato)
    const dipendenti = await prisma.utente.findMany({
        where: { ruolo: 'DIPENDENTE' },
        include: {
            qualifiche: {
                include: { qualifica: true }
            },
            livelliReparto: {
                include: { reparto: true }
            }
        }
    });

    return (
        <div className="w-full">
            {/* Header della pagina */}
            <div className="flex w-full items-center justify-between">
                <h1 className="text-2xl font-semibold text-gray-900">Gestione Dipendenti</h1>
            </div>

            {/* Contenitore principale della lista */}
            <div className="mt-4 flow-root">
                <div className="inline-block min-w-full align-middle">
                    <div className="rounded-lg bg-gray-50 p-2 md:pt-0">

                        {/** VERSIONE MOBILE: lista a card (visibile solo sotto md) */}
                        <div className="md:hidden">
                            {dipendenti?.map((dipendente) => (
                                <div
                                    key={dipendente.idUtente}
                                    className="mb-2 w-full rounded-md bg-white p-4"
                                >
                                    {/* Prima riga: nome e username */}
                                    <div className="flex items-center justify-between border-b pb-4">
                                        <div>
                                            <div className="mb-2 flex items-center">
                                                {/* Popup con i dettagli del dipendente */}
                                                <EmployeeDetailPopup employee={dipendente} />
                                            </div>
                                            {/* Username del dipendente */}
                                            <p className="text-sm text-gray-500">{dipendente.username}</p>
                                        </div>
                                    </div>

                                    {/* Seconda riga: bottoni azione */}
                                    <div className="flex w-full items-center justify-between pt-4">
                                        <div className="flex justify-end gap-3">
                                            {/* Bottone per modificare il dipendente */}
                                            <UpdateEmployeeButton id={dipendente.idUtente} managerId={id} />
                                            {/* Bottone per eliminare/disattivare il dipendente */}
                                            <DeleteEmployeeButton id={dipendente.idUtente} status={dipendente.stato} />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* VERSIONE DESKTOP: tabella (visibile da md in su) */}
                        <table className="hidden min-w-full text-gray-900 md:table">
                            <thead className="rounded-lg text-left text-sm font-normal">
                                <tr>
                                    <th scope="col" className="px-4 py-5 font-medium sm:pl-6">
                                        Dipendente
                                    </th>

                                    <th scope="col" className="px-3 py-5 font-medium">
                                        Username
                                    </th>

                                    {/* Colonna azioni (senza titolo visibile, solo per screen reader) , sr-only è una classe di tailwind che nasconde l'elemento ma lo rende accessibile agli screen reader*/}
                                    <th scope="col" className="relative py-3 pl-6 pr-3">
                                        <span className="sr-only">Azioni</span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="bg-white">
                                {/**lo stile dentro tr serve per dare alla lista dei dipendenti i bordi arrotondati */}
                                {dipendenti?.map((dipendente) => (
                                    <tr
                                        key={dipendente.idUtente}
                                        className="w-full border-b py-3 text-sm last-of-type:border-none 
                                        [&:first-child>td:first-child]:rounded-tl-lg 
                                        [&:first-child>td:last-child]:rounded-tr-lg 
                                        [&:last-child>td:first-child]:rounded-bl-lg 
                                        [&:last-child>td:last-child]:rounded-br-lg"
                                    >
                                        {/* Colonna nome + popup dettagli */}
                                        <td className="whitespace-nowrap py-3 pl-6 pr-3">
                                            <div className="flex items-center gap-3">
                                                <EmployeeDetailPopup employee={dipendente} />
                                            </div>
                                        </td>

                                        {/* Colonna username */}
                                        <td className="whitespace-nowrap px-3 py-3">
                                            {dipendente.username}
                                        </td>

                                        {/* Colonna bottoni azione */}
                                        <td className="whitespace-nowrap py-3 pl-6 pr-3">
                                            <div className="flex justify-end gap-3">
                                                <UpdateEmployeeButton id={dipendente.idUtente} managerId={id} />
                                                <DeleteEmployeeButton id={dipendente.idUtente} status={dipendente.stato} />
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Pulsante per creare un nuovo dipendente */}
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
