'use client';

// Link di Next.js per la navigazione client-side (senza refresh)
import Link from 'next/link';

// Hook di Next.js per ottenere il pathname corrente (URL attuale)
import { usePathname } from 'next/navigation';

export default function NavLinks({ userId }) {
    // Recupera il percorso attuale, es:
    // /dashboard/responsabile/5/turni
    const pathname = usePathname();

    // Definizione dei link della sidebar/navbar
    // Gli href sono dinamici e dipendono dallo userId del responsabile
    // Determina se siamo nella sezione dipendente o responsabile
    const isDipendente = pathname.includes('/dashboard/dipendente/');

    let links = [];

    if (isDipendente) {
        links = [

            { name: 'Il mio Profilo', href: `/dashboard/dipendente/${userId}/profilo` },
            { name: 'Gestisci Assenze', href: `/dashboard/dipendente/${userId}/richieste` },
            { name: 'Visualizza Turni', href: `/dashboard/dipendente/${userId}/turni` },
        ];
    } else {
        // Default: Links per il responsabile
        links = [
            { name: 'Turni', href: `/dashboard/responsabile/${userId}/turni` },
            { name: 'Reparti', href: `/dashboard/responsabile/${userId}/reparti` },
            { name: 'Dipendenti', href: `/dashboard/responsabile/${userId}/dipendenti` },
            { name: 'Assenze', href: `/dashboard/responsabile/${userId}/assenze` },
        ];
    }

    //md = medium, p-2 = padding di 0.5rem ,px-3 ≈ 0.75rem(padding orizzontale)
    return (
        <>
            {links.map((link) => {
                return (
                    <Link
                        key={link.name} // Chiave unica per React
                        href={link.href} // Destinazione del link
                        className={`
                            flex h-[48px] grow items-center justify-center gap-2 
                            rounded-md bg-gray-50 p-3 text-sm font-medium 
                            hover:bg-sky-100 hover:text-blue-600 
                            md:flex-none md:justify-start md:p-2 md:px-3 
                            text-gray-700
                            ${
                            // Evidenzia il link attivo:
                            // se il pathname corrente inizia con l'href del link
                            pathname.startsWith(link.href)
                                ? 'bg-sky-100 text-blue-600'
                                : ''
                            }
                        `}
                    >
                        {/* Testo del link */}
                        <p className="block">{link.name}</p>
                    </Link>
                );
            })}
        </>
    );
}
