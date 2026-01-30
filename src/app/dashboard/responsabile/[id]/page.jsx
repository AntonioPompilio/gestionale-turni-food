import { verifySession } from '@/app/lib/session';
import { logout } from '@/app/lib/action';
import { redirect } from 'next/navigation';

export default async function Page({ params }) {
    const session = await verifySession();
    const { id } = await params;

    if (Number(session.userId) !== Number(id)) {
        redirect(`/dashboard/responsabile/${session.userId}`);
    }

    const userName = session?.nome || 'Responsabile';
    //il logout funziona sempre come se fosse una POST
    return (
        <main className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
            <div className="bg-white p-10 rounded-2xl shadow-xl text-center space-y-6 max-w-2xl w-full border border-gray-100">
                <h1 className="text-3xl md:text-4xl font-bold text-gray-900 leading-tight">
                    Benvenuto nella tua area responsabile <span className="text-indigo-600">{userName}</span>
                </h1>

                <form action={logout}>
                    <button className="text-sm font-medium text-gray-500 hover:text-red-600 underline transition-colors">
                        Disconnetti
                    </button>
                </form>
            </div>
        </main>
    );
}
