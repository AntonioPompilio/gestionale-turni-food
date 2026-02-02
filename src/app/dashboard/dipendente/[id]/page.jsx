import { verifySession } from '@/app/lib/session';
// importa il { logout } da '@/app/lib/action';
import { redirect } from 'next/navigation';


export default async function Page({ params }) {
    // Recupera le informazioni dell'utente autenticato
    const session = await verifySession();
    // Recupera l'ID passato come parametro URL
    const { id } = await params;

    // Controllo di sicurezza: assicurarsi che l'utente connesso corrisponda all'ID richiesto o abbia l'autorizzazione.
    // Conversione dell'ID in numero, poiché probabilmente è memorizzato come numero nel DB/Sessione, ma i parametri URL sono stringhe.
    // L'ID utente della sessione è probabilmente un numero, in base a seed.js.
    if (Number(session.userId) !== Number(id)) {
        // Se l'utente tenta di accedere alla dashboard di un altro utente, reindirizza alla propria
        redirect(`/dashboard/dipendente/${session.userId}`);
    }

    // se l'utente è un dipendente,viene reindirizzato alla pagina del profilo
    redirect(`/dashboard/dipendente/${session.userId}/profilo`);
}
