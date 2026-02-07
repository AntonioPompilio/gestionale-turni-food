import { verifySession } from '@/app/lib/session';
import { redirect } from 'next/navigation';

export default async function Page({ params }) {//la pagina prende come parametro params che contiene l'id del responsabile contenuto nell'url
    // Verifica la sessione dell'utente autenticato
    // Recupera informazioni come userId, ruolo, ecc.
    const session = await verifySession();

    // In Next.js (App Router) params può essere una Promise
    // quindi va "awaitato" prima di usarne le proprietà
    const { id } = await params;

    // Controllo di sicurezza:
    // assicura che l'utente stia accedendo SOLO alla propria dashboard
    // Se l'id nell'URL è diverso dall'userId in sessione,
    // viene reindirizzato alla propria dashboard corretta
    if (Number(session.userId) !== Number(id)) {
        redirect(`/dashboard/responsabile/${session.userId}`);
    }

    // Se l'utente è autorizzato,
    // viene reindirizzato automaticamente alla pagina dei turni
    // evitando di mostrare una pagina "vuota" intermedia
    redirect(`/dashboard/responsabile/${id}/turni`);
}
