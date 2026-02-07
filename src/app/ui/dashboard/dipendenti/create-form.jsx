'use client'; // Client Component: serve perché usiamo useState e useActionState (stato + form action nel browser)

import { useActionState, useState } from 'react'; // Hook React: gestione stato locale e gestione Server Action col form
import { createEmployee } from '@/app/lib/action'; // Server Action che crea un dipendente nel backend
import Link from 'next/link'; // Link Next.js per navigare senza refresh pagina

// Form di creazione dipendente.
// Riceve come props le qualifiche disponibili (per popolare la select)
export default function CreateForm({ availableQualifications }) {
    // useActionState collega il form alla Server Action createEmployee:
    // - errorMessage: messaggio di errore ritornato dalla action (se presente)
    // - formAction: funzione da mettere in <form action={...}> per inviare i dati al server
    // - isPending: true mentre la richiesta è in corso
    const [errorMessage, formAction, isPending] = useActionState(createEmployee, undefined);

    // Stato locale: array di qualifiche selezionate (quelle che seleziono mentre creo il nuovo dipendente)
    const [qualifiche, setQualifiche] = useState([]);

    // Quando selezioni una qualifica dalla <select>, la aggiunge alla lista se non è già presente
    const handleSelectQualifica = (e) => {
        const value = e.target.value; // valore selezionato (nome qualifica)
        if (value && !qualifiche.includes(value)) {
            // aggiunge la nuova qualifica all'array
            setQualifiche([...qualifiche, value]);
        }
        // resetta la select sul placeholder (così puoi scegliere di nuovo)
        e.target.value = "";
    };

    // Rimuove una qualifica dalla lista (se l'utente ha scelto per sbaglio)
    const removeQualifica = (qToRemove) => {
        setQualifiche(qualifiche.filter(q => q !== qToRemove));
    };

    return (
        // Contenitore del form: centrato, con bordi/ombra
        <div className="w-full max-w-4xl mx-auto bg-white p-8 rounded-lg shadow-md border border-gray-100">
            <h2 className="text-2xl font-bold mb-6 text-gray-800">Crea Nuovo Dipendente</h2>

            {/* Il form usa formAction: quando fai submit, Next invia automaticamente i campi alla Server Action */}
            <form action={formAction} className="space-y-6">

                {/* Sezione Nome + Cognome (griglia responsive) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Nome */}
                    <div>
                        <label htmlFor="nome" className="block text-sm font-medium text-gray-700 mb-2">
                            Nome
                        </label>
                        <div>
                            <input
                                id="nome"
                                name="nome" // nome del campo che arriverà alla Server Action
                                type="text"
                                required
                                className="block w-full rounded-md border border-gray-200 py-[9px] px-3 text-sm outline-2 placeholder:text-gray-500 text-gray-900"
                                placeholder="Nome"
                            />
                        </div>
                    </div>

                    {/* Cognome */}
                    <div>
                        <label htmlFor="cognome" className="block text-sm font-medium text-gray-700 mb-2">
                            Cognome
                        </label>
                        <div>
                            <input
                                id="cognome"
                                name="cognome" // campo inviato al server
                                type="text"
                                required
                                className="block w-full rounded-md border border-gray-200 py-[9px] px-3 text-sm outline-2 placeholder:text-gray-500 text-gray-900"
                                placeholder="Cognome"
                            />
                        </div>
                    </div>
                </div>

                {/* Sezione Username + Password */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Username */}
                    <div>
                        <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-2">
                            Username
                        </label>
                        <div>
                            <input
                                id="username"
                                name="username" // campo inviato al server
                                type="text"
                                required
                                className="block w-full rounded-md border border-gray-200 py-[9px] px-3 text-sm outline-2 placeholder:text-gray-500 text-gray-900"
                                placeholder="Username univoco"
                            />
                        </div>
                    </div>

                    {/* Password */}
                    <div>
                        <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                            Password
                        </label>
                        <div>
                            <input
                                id="password"
                                name="password" // campo inviato al server
                                type="password"
                                required
                                minLength={6} // vincolo minimo lato client
                                className="block w-full rounded-md border border-gray-200 py-[9px] px-3 text-sm outline-2 placeholder:text-gray-500 text-gray-900"
                                placeholder="Password iniziale"
                            />
                        </div>
                    </div>
                </div>

                {/* Ore Contratto */}
                <div>
                    <label htmlFor="oreContratto" className="block text-sm font-medium text-gray-700 mb-2">
                        Ore Contratto Settimanali
                    </label>
                    <div>
                        <input
                            id="oreContratto"
                            name="oreContratto" // campo inviato al server
                            type="number"
                            defaultValue={30} // valore predefinito nel form
                            min={12} // vincoli lato client
                            max={40}
                            required
                            className="block w-full rounded-md border border-gray-900 py-[9px] px-3 text-sm outline-2 placeholder:text-gray-900"
                        />
                    </div>
                </div>

                {/* Livelli competenza per reparto */}
                <div className="border-t border-gray-200 pt-4">
                    <h3 className="text-lg font-medium text-gray-900 mb-4">Livelli Competenza Reparti (1-5)</h3>

                    {/* 3 campi numerici (Bar / Ristorante / Bistrot) */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {['Bar', 'Ristorante', 'Bistrot'].map(dept => (
                            <div key={dept}>
                                <label className="block text-sm font-medium text-gray-700 mb-1">{dept}</label>
                                <input
                                    type="number"
                                    // name dinamico: arriverà al server come livello_Bar, livello_Ristorante, livello_Bistrot
                                    name={`livello_${dept}`}
                                    min="1"
                                    max="5"
                                    defaultValue="1"
                                    className="block w-full rounded-md border border-gray-200 py-[9px] text-sm outline-2 text-center text-gray-900"
                                />
                            </div>
                        ))}
                    </div>
                </div>

                {/* Qualifiche */}
                <div className="border-t border-gray-200 pt-4">
                    <h3 className="text-lg font-medium text-gray-900 mb-4">Qualifiche</h3>

                    {/* Select per scegliere una qualifica tra quelle disponibili */}
                    <div className="mb-3">
                        <select
                            onChange={handleSelectQualifica} // quando cambia, aggiunge la qualifica allo stato
                            defaultValue=""
                            className="block w-full rounded-md border border-gray-200 py-[9px] px-3 text-sm outline-2 text-gray-900"
                        >
                            <option value="" disabled>Seleziona una qualifica</option>
                            {/* Opzioni costruite dalla prop availableQualifications */}
                            {availableQualifications.map((q) => (
                                <option key={q.idQualifica} value={q.nome}>{q.nome}</option>
                            ))}
                        </select>
                    </div>

                    {/* Visualizzazione qualifiche selezionate (badge) */}
                    <div className="flex flex-wrap gap-2 min-h-[40px] p-2 bg-gray-50 rounded-md border border-dashed border-gray-300">
                        {/* Se non ci sono qualifiche selezionate, mostra testo placeholder */}
                        {qualifiche.length === 0 && <span className="text-sm text-gray-400 italic">Nessuna qualifica selezionata</span>}

                        {/* Per ogni qualifica selezionata mostra un badge con X per rimuovere */}
                        {qualifiche.map((q, idx) => (
                            <span key={idx} className="inline-flex items-center rounded-full bg-indigo-100 px-3 py-1 text-xs font-medium text-indigo-700">
                                {q}
                                <button
                                    type="button" // importante: evita che il click faccia submit del form
                                    onClick={() => removeQualifica(q)} // rimuove la qualifica selezionata
                                    className="ml-2 text-indigo-400 hover:text-indigo-600 font-bold px-1"
                                >
                                    x
                                </button>
                            </span>
                        ))}
                    </div>

                    {/* Campo hidden che passa al server l'array delle qualifiche selezionate,
                        serializzato in JSON (stringa) */}
                    <input type="hidden" name="qualifiche_json" value={JSON.stringify(qualifiche)} />
                </div>

                {/* Footer del form: bottoni Annulla / Submit */}
                <div className="pt-6 flex items-center justify-end gap-4">
                    <Link
                        href="../dipendenti" // se annullo, torno alla pagina lista dipendenti
                        className="flex h-10 items-center rounded-lg bg-gray-100 px-4 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-200"
                    >
                        Annulla
                    </Link>

                    {/* Bottone submit: disabilitato "logicamente" quando isPending è true */}
                    <button
                        type="submit"
                        className="flex h-10 items-center rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-500 disabled:opacity-50"
                    >
                        {/* Testo dinamico mentre invia */}
                        {isPending ? 'Creazione in corso...' : 'Crea Dipendente'}
                    </button>
                </div>

                {/* Se la Server Action ritorna un errore, lo mostriamo qui */}
                {errorMessage && (
                    <div className="mt-4 rounded-md bg-red-50 p-3">
                        <p className="text-sm text-red-500">{errorMessage}</p>
                    </div>
                )}
            </form>
        </div>
    );
}
