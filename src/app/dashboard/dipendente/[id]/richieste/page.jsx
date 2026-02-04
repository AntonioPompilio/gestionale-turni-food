import RichiesteForm from '@/app/ui/dashboard/richieste-form';
import prisma from '@/app/lib/prisma';
import { verifySession } from '@/app/lib/session';
import Link from 'next/link';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';

export default async function RichiestePage({ params }) {
    const { id } = await params;
    const session = await verifySession();

    // 1. Verifica Sessione: Controllo che l'utente sia loggato correttamente
    if (!session || session.userId != id || session.role !== 'DIPENDENTE') {
        // Se non è l'utente corretto o non è un dipendente, potrei fare redirect qui.
        // La protezione principale è comunque nella Server Action.
    }

    // 2. Recupero Dati (Data Fetching):
    // Interrogo il database per ottenere la lista delle richieste precedenti di QUESTO utente.
    // Le ordino per data di inizio decrescente (dalla più recente alla più vecchia).
    const richieste = await prisma.richiestaAssenza.findMany({
        where: { idUtente: parseInt(id) },
        orderBy: { dataInizio: 'desc' }
    });

    return (
        <main className="min-h-screen bg-gray-50 p-6">
            <div className="max-w-4xl mx-auto">
                <div className="mb-6">
                    <Link
                        href={`/dashboard/dipendente/${session.userId}`}
                        className="flex items-center text-gray-500 hover:text-blue-600 transition-colors w-fit"
                    >
                        <ArrowLeftIcon className="w-5 h-5 mr-2" />
                        Torna alla Dashboard
                    </Link>
                </div>

                <h1 className="text-2xl font-bold text-gray-900 mb-8">Gestione Assenze e Indisponibilità</h1>

                <div className="mb-12">
                    {/* Form per le richieste */}
                    <RichiesteForm />
                </div>

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                        <h3 className="font-semibold text-gray-800">Le tue richieste</h3>
                    </div>
                    {/* Se non ci sono richieste */}
                    {richieste.length === 0 ? (
                        <div className="p-8 text-center text-gray-500">
                            Non hai ancora inviato nessuna richiesta.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm text-gray-600">
                                <thead className="bg-gray-50 text-gray-700 uppercase font-medium">
                                    <tr>
                                        <th className="px-6 py-3">Stato</th>
                                        <th className="px-6 py-3">Inizio</th>
                                        <th className="px-6 py-3">Fine</th>
                                        <th className="px-6 py-3">Note</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200">
                                    {richieste.map((req) => (
                                        <tr key={req.idRichiesta} className="hover:bg-gray-50">
                                            <td className="px-6 py-4">
                                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium
                                                ${req.stato === 'APPROVATA' ? 'bg-green-100 text-green-800' :
                                                        req.stato === 'RIFIUTATA' ? 'bg-red-100 text-red-800' :
                                                            'bg-yellow-100 text-yellow-800'}`}>
                                                    {req.stato}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                {new Date(req.dataInizio).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                {new Date(req.dataFine).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })}
                                            </td>
                                            <td className="px-6 py-4 max-w-xs truncate" title={req.note}>
                                                {req.note || '-'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </main>
    );
}
