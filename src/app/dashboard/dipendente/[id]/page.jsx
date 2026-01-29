import { verifySession } from '@/app/lib/session';
import { logout } from '@/app/lib/action';
import { redirect } from 'next/navigation';
import Link from 'next/link';

export default async function Page({ params }) {
    const session = await verifySession();
    const { id } = await params; // Await params in newer Next.js versions if needed, or direct access depending on version. safe to await.

    // Security check: Ensure the logged-in user matches the requested ID or has permission (e.g. admin)
    // Converting id to number since likely stored as number in DB/Session, but URL params are strings.
    // Session userId is likely Number based on seed.js.

    if (Number(session.userId) !== Number(id)) {
        // If user tries to access another user's dashboard, redirect to their own
        redirect(`/dashboard/dipendente/${session.userId}`);
    }

    const userName = session?.nome || 'Dipendente';

    return (
        <main className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
            <div className="bg-white p-10 rounded-2xl shadow-xl text-center space-y-6 max-w-2xl w-full border border-gray-100">
                <h1 className="text-3xl md:text-4xl font-bold text-gray-900 leading-tight">
                    Benvenuto nella tua area dipendente <span className="text-blue-600">{userName}</span>
                </h1>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                    <Link
                        href={`/dashboard/dipendente/${session.userId}/richieste`}
                        className="w-full text-center py-4 px-6 border border-blue-600 rounded-xl text-blue-600 font-bold hover:bg-blue-50 transition-all shadow-sm hover:shadow-md"
                    >
                        📅 Gestisci Assenze
                    </Link>
                    <Link
                        href={`/dashboard/dipendente/${session.userId}/profilo`}
                        className="w-full text-center py-4 px-6 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition-all shadow-sm hover:shadow-md"
                    >
                        👤 Il mio Profilo
                    </Link>
                </div>

                <form action={logout}>
                    <button className="text-sm font-medium text-gray-500 hover:text-red-600 underline transition-colors">
                        Disconnetti
                    </button>
                </form>
            </div>
        </main>
    );
}
