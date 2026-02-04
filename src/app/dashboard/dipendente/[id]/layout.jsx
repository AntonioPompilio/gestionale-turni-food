import SideNav from '@/app/ui/dashboard/sidenav';
// Funzione per controllare se l'utente è loggato e chi è
import { verifySession } from '@/app/lib/session';

export default async function Layout({ children }) {
    // 1. Verifica sessione e permessi
    const session = await verifySession();
    // Estrae il nome e l'ID del dipendente dalla sessione
    const userName = session?.nome || 'Dipendente';
    // Estrae l'ID del dipendente dalla sessione
    const userId = session?.userId;

    return (
        <div className="flex h-screen flex-col md:flex-row md:overflow-hidden bg-gray-50">
            <div className="w-full flex-none md:w-64">
                {/* Sidebar con il nome del dipendente e l'ID */}
                <SideNav userId={userId} />
            </div>
            <div className="flex-grow p-6 md:overflow-y-auto md:p-12">
                <div className="flex items-center justify-between mb-8">
                    <h1 className="text-2xl font-bold text-gray-800">Benvenuto nella tua area Dipendente <span className="text-blue-600">{userName}</span></h1>
                </div>
                {/* children è il contenuto della pagina */}
                {children}
            </div>
        </div>
    );
}
