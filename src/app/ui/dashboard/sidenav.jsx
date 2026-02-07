import Link from 'next/link';
// Componente di Next.js per la navigazione tra pagine senza ricaricare il browser

import NavLinks from '@/app/ui/dashboard/nav-links';

import { logout } from '@/app/lib/action';
// Server Action che gestisce il logout dell’utente (es. cancellazione sessione/cookie)

export default function SideNav({ userId }) {
    // SideNav è la barra laterale di navigazione.
    // Riceve userId come prop, che viene passato a NavLinks (probabilmente per mostrare link personalizzati).

    return (
        // Contenitore principale della sidebar:
        // - flex column (in colonna)
        // - altezza piena (h-full)
        // - padding laterale e verticale
        <div className="flex h-full flex-col px-3 py-4 md:px-2">

            {/* LOGO / LINK ALLA HOME */}
            <Link
                className="mb-2 flex h-20 items-end justify-start rounded-md bg-blue-600 p-4 md:h-40"
                href="/"
            >
                {/* Link che porta alla home ("/") con lo stile del logo */}
                <div className="w-32 text-white md:w-40">
                    <span className="font-bold text-xl">ShiftFlow</span>
                </div>
            </Link>

            {/* CONTENITORE PRINCIPALE DEI LINK */}
            <div className="flex grow flex-row justify-between space-x-2 
                            md:flex-col md:space-x-0 md:space-y-2">
                {/* 
                   - Su mobile: layout in riga (flex-row) con spazio orizzontale tra gli elementi
                   - Da md in su: layout in colonna (flex-col) con spazio verticale
                   - grow: questo div occupa tutto lo spazio disponibile
                */}

                {/* LINK DI NAVIGAZIONE DINAMICI */}
                <NavLinks userId={userId} />
                {/* Passi userId al componente NavLinks,
                    così può mostrare voci di menu personalizzate in base all’utente */}

                {/* SPAZIO VUOTO PER PUSHARE IL LOGOUT IN BASSO (SOLO DESKTOP) */}
                <div className="hidden h-auto w-full grow rounded-md bg-gray-50 md:block"></div>
                {/*
                  - hidden su mobile (non visibile)
                  - md:block: visibile solo da schermi medi in su
                  - grow: prende tutto lo spazio restante, spingendo il bottone Logout in basso
                */}

                {/* FORM DI LOGOUT */}
                <form action={logout}>
                    {/*
                      Il bottone è dentro un form che usa la Server Action "logout".
                      Quando premi il bottone, viene eseguita la funzione logout sul server.
                    */}

                    <button
                        className="flex h-[48px] w-full grow items-center justify-center gap-2 
                                   rounded-md bg-gray-50 p-3 text-sm font-medium 
                                   hover:bg-sky-100 hover:text-blue-600 
                                   md:flex-none md:justify-start md:p-2 md:px-3"
                    >
                        {/* 
                          - Su mobile: bottone centrato e largo (w-full, justify-center)
                          - Da md in su: larghezza naturale (flex-none) e testo allineato a sinistra
                          - Hover: cambia colore di sfondo e testo
                        */}

                        <div className="block">Sign Out</div>
                        {/* Testo del bottone di logout */}
                    </button>
                </form>
            </div>
        </div>
    );
}
