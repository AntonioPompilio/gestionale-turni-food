'use client';
// Indica a Next.js che questo è un Client Component (cioè gira nel browser),
// necessario perché usi interazioni con l’utente e hook di React.

import { useActionState } from 'react';
// Hook sperimentale di React/Next che permette di gestire lo stato
// legato all’esecuzione di una Server Action (es. pending, errori, ecc.).

import { authenticate } from '../lib/action';
// Importi la tua Server Action che gestisce la logica di autenticazione (login).

export default function LoginForm() {
    // useActionState collega il form alla Server Action "authenticate".
    // Restituisce:
    // - errorMessage: eventuale messaggio di errore dal server
    // - formAction: funzione che il form userà come action (POST)
    // - isPending: booleano che indica se la richiesta è in corso(quando clicco su login , durante l'azione di autenticazione viene impostato su true)
    const [errorMessage, formAction, isPending] = useActionState(authenticate, undefined);
    //useActionState(azione da eseguire, stato iniziale dell'azione)

    return (
        // Il form usa formAction come action: quando premi submit,
        // invia i dati alla Server Action "authenticate"
        <form
            action={formAction}//in questo caso POST
            className="bg-white p-8 rounded-xl shadow-lg w-full max-w-md border border-gray-100"
        >
            <div className="space-y-6">

                {/* SEZIONE RUOLO , text-sm = font size piccolo, mb = margin bottom di 0.5rem*/}
                <div>
                    <label htmlFor="role" className="block text-sm font-medium text-gray-700 mb-2">
                        Seleziona il tuo ruolo
                    </label>

                    {/* Griglia con due opzioni: Dipendente e Responsabile , grid-cols-2 = 2 colonne, gap-4 = gap di 1rem*/}
                    <div className="grid grid-cols-2 gap-4">

                        {/* OPZIONE DIPENDENTE */}
                        <label className="cursor-pointer">
                            <input
                                type="radio"
                                name="role"          // stesso name → solo una scelta possibile
                                value="DIPENDENTE"   // valore inviato al server
                                className="peer sr-only" // input nascosto, lo stile è sul div
                                defaultChecked       // pre-selezionato di default
                            />
                            <div className="text-center py-3 px-4 rounded-lg border-2 border-gray-200 
                                            peer-checked:border-blue-500 
                                            peer-checked:bg-blue-50 
                                            hover:bg-gray-50 transition-all">
                                <span className="block text-sm font-semibold text-gray-900">
                                    Dipendente
                                </span>
                            </div>
                        </label>

                        {/* OPZIONE RESPONSABILE */}
                        <label className="cursor-pointer">
                            <input
                                type="radio"
                                name="role"
                                value="RESPONSABILE"
                                className="peer sr-only"
                            />
                            {/* peer-checked = se è selezionato */}
                            <div className="text-center py-3 px-4 rounded-lg border-2 border-gray-200 
                                            peer-checked:border-indigo-500 
                                            peer-checked:bg-indigo-50 
                                            hover:bg-gray-50 transition-all">
                                <span className="block text-sm font-semibold text-gray-900">
                                    Responsabile
                                </span>
                            </div>
                        </label>

                    </div>
                </div>

                {/* CAMPO USERNAME, focus:ring = per dare stile quando il campo è in focus, outline-none = per rimuovere lo stile di default, transition-all = per fare una transizione su tutti gli elementi */}
                <div>
                    <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-1">
                        Username
                    </label>
                    <div className="relative">
                        <input
                            id="username"
                            type="text"
                            name="username"   // questo è il nome che arriverà al server
                            placeholder="Inserisci il tuo username"
                            required          // campo obbligatorio
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg 
                                       focus:ring-2 focus:ring-blue-500 focus:border-blue-500 
                                       outline-none transition-all placeholder-gray-400 text-gray-900"
                        />
                    </div>
                </div>

                {/* CAMPO PASSWORD */}
                <div>
                    <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                        Password
                    </label>
                    <div className="relative">
                        <input
                            id="password"
                            type="password"
                            name="password"   // nome del campo per il server
                            placeholder="••••••••"
                            required
                            minLength={6}     // minimo 6 caratteri
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg 
                                       focus:ring-2 focus:ring-blue-500 focus:border-blue-500 
                                       outline-none transition-all placeholder-gray-400 text-gray-900"
                        />
                    </div>
                </div>

                {/* BOTTONE DI LOGIN , disabled:cursor not allowed = quando è disabilitato il cursore diventa non consentito, transition-colors = per fare una transizione su tutti gli elementi*/}
                <div className="mt-6">
                    <button
                        className="w-full flex justify-center py-3 px-4 border border-transparent 
                                   rounded-lg shadow-sm text-sm font-medium text-white 
                                   bg-blue-600 hover:bg-blue-700 
                                   focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 
                                   disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        {/* Testo dinamico in base allo stato della richiesta */}
                        {isPending ? 'Accesso in corso...' : 'Accedi a ShiftFlow'}
                    </button>
                </div>

                {/* MESSAGGIO DI ERRORE (se presente), flex h-8 = altezza di 2rem, items-end = allinea gli elementi all'ultimo elemento, space-x-1 = spazio tra gli elementi */}
                {errorMessage && (
                    <div
                        className="flex h-8 items-end space-x-1"

                    >
                        <p className="text-sm text-red-500 w-full text-center font-medium">
                            {errorMessage}
                        </p>
                    </div>
                )}

            </div>
        </form>
    );
}
