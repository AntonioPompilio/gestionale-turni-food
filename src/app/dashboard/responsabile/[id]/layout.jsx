import SideNav from '@/app/ui/dashboard/sidenav';
// Importo la barra laterale di navigazione del dashboard

import { verifySession } from '@/app/lib/session';
// Importo la funzione che verifica se l'utente è autenticato e recupera la sessione

// Definisce la struttura del layout per le pagine del responsabile
export default async function Layout({ children }) {
    // Verifico la sessione dell'utente sul server
    const session = await verifySession();

    // Estraggo il nome dell'utente dalla sessione, se non esiste uso "Responsabile"
    const userName = session?.nome || 'Responsabile';

    // Estraggo l'ID dell'utente dalla sessione
    const userId = session?.userId;

    return (
        // Contenitore principale del layout:
        // - flex: layout flessibile
        // - h-screen: altezza pari all'intero schermo
        // - flex-col su mobile, flex-row da md in su
        // - sfondo grigio chiaro
        //md:overflow-hidden per non mostrare la scrollbar 
        <div className="flex h-screen flex-col md:flex-row md:overflow-hidden bg-gray-50">

            {/* SIDEBAR */}
            <div className="w-full flex-none md:w-64">
                {/* Passo userId alla SideNav così può personalizzare i link */}
                <SideNav userId={userId} />
            </div>

            {/* AREA PRINCIPALE DEL CONTENUTO */}
            <div className="flex-grow p-6 md:overflow-y-auto md:p-12">
                {/* Header con il messaggio di benvenuto */}
                <div className="flex items-center justify-between mb-8">
                    <h1 className="text-2xl font-bold text-gray-800">
                        Benvenuto <span className="text-blue-600">{userName}</span>
                    </h1>
                </div>

                {/* Qui vengono renderizzate le pagine figlie che usano questo layout, quindi praticamente tutte le pagine della dashboard del responsabile */}
                {children}
            </div>
        </div>
    );
}
