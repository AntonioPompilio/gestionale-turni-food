// Pagina Profilo Dipendente
import { getEmployeeProfile } from '@/app/lib/data';
import { verifySession } from '@/app/lib/session';
import { redirect } from 'next/navigation';
// Icone per il profilo
import { UserCircleIcon, BriefcaseIcon, StarIcon } from '@heroicons/react/24/outline';

// Pagina Profilo Dipendente
export default async function ProfilePage({ params }) {
    // Verifica che l'utente sia loggato
    const session = await verifySession();
    // Estrae l'ID del dipendente dalla sessione
    const { id } = await params;

    // CONTROLLO DI SICUREZZA CRITICO:
    // Se l'ID nella sessione è diverso dall'ID nella URL (es. utente A prova a vedere profilo B),
    // lo reindirizziamo forzatamente al SUO profilo corretto.
    if (Number(session.userId) !== Number(id)) {
        redirect(`/dashboard/dipendente/${session.userId}/profilo`);
    }

    // Recupero dati completi dal backend (motore della pagina)
    const user = await getEmployeeProfile(id);

    if (!user) {
        return <div className="p-10 text-center text-red-500">Utente non trovato</div>;
    }

    return (
        <main className="min-h-screen bg-gray-50 p-6 md:p-12">
            <div className="max-w-4xl mx-auto space-y-6">


                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    {/* INTESTAZIONE BLU: Banner visivo "ufficiale" con Nome e Ruolo */}
                    <div className="bg-blue-600 p-6 md:p-10 text-white">
                        <div className="flex items-center space-x-6">
                            {/* Icona con opacità per effetto grafico */}
                            <UserCircleIcon className="w-20 h-20 md:w-24 md:h-24 opacity-80" />
                            <div>
                                {/* Nome e cognome del dipendente */}
                                <h1 className="text-3xl md:text-4xl font-bold">{user.nome} {user.cognome}</h1>
                                {/* Username in azzurro chiaro per gerarchia visiva */}
                                <p className="text-blue-100 text-lg">@{user.username}</p>
                            </div>
                        </div>
                    </div>

                    {/* GRID LAYOUT: Una colonna su mobile, due su desktop (md:grid-cols-2) */}
                    <div className="p-6 md:p-10 grid grid-cols-1 md:grid-cols-2 gap-10">
                        {/* Dettagli Generali */}
                        <div className="space-y-6">
                            <h2 className="text-xl font-semibold text-gray-900 flex items-center">
                                <BriefcaseIcon className="w-6 h-6 mr-2 text-blue-500" />
                                Informazioni Contratto
                            </h2>
                            <div className="bg-gray-50 rounded-xl p-6 space-y-4">
                                <div>
                                    <p className="text-sm text-gray-500">Ruolo</p>
                                    {/* Ruolo del dipendente */}
                                    <p className="font-medium text-gray-900">{user.ruolo}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-gray-500">Ore Contrattuali Settimanali</p>
                                    {/* Ore contrattuali settimanali del dipendente */}
                                    <p className="font-medium text-gray-900">{user.oreContratto} ore</p>
                                </div>
                            </div>
                        </div>

                        {/* Competenze e Livelli */}
                        <div className="space-y-8">
                            <div>
                                <h2 className="text-xl font-semibold text-gray-900 flex items-center mb-4">
                                    <StarIcon className="w-6 h-6 mr-2 text-yellow-500" />
                                    Qualifiche
                                </h2>
                                {user.qualifiche.length > 0 ? (
                                    <div className="flex flex-wrap gap-2">
                                        {/* ITERAZIONE QUALIFICHE: Crea un badge per ogni competenza */}
                                        {user.qualifiche.map((q) => (
                                            <span key={q.idQualifica} className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-sm font-medium border border-blue-100">
                                                {q.qualifica.nome}
                                            </span>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-gray-400 italic">Nessuna qualifica registrata</p>
                                )}
                            </div>

                            <div>
                                <h2 className="text-xl font-semibold text-gray-900 flex items-center mb-4">
                                    <span className="text-2xl mr-2 text-green-500">📊</span>
                                    Livelli Reparto
                                </h2>
                                <div className="space-y-3">
                                    {/* Se il dipendente ha livelli reparto */}
                                    {user.livelliReparto.length > 0 ? (
                                        // Iterazione livelli reparto
                                        user.livelliReparto.map((liv) => (
                                            <div key={liv.idReparto} className="flex items-center justify-between p-3 bg-white border border-gray-200 rounded-lg">
                                                <span className="font-medium text-gray-700">{liv.reparto.nome}</span>
                                                <div className="flex items-center">
                                                    {/* BARRA DI PROGRESSO: Calcolo dinamico larghezza */}
                                                    {/* Es: 3/5 -> (3/5)*100 = 60% */}
                                                    <div className="w-24 h-2 bg-gray-200 rounded-full mr-3 overflow-hidden">
                                                        <div className="h-full bg-green-500" style={{ width: `${(liv.livello / 5) * 100}%` }}></div>
                                                    </div>
                                                    {/* Livello del dipendente */}
                                                    <span className="text-sm font-bold text-gray-900">{liv.livello}/5</span>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <p className="text-gray-400 italic">Nessun livello di reparto assegnato</p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </main>
    );
}
