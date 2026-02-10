'use client'; // indica che questo è un Client Component (usa React hooks nel browser)

import { useActionState, useState } from 'react'; // importiamo gli hook di React
import { updateEmployee } from '@/app/lib/action'; // funzione server action per aggiornare il dipendente
import Link from 'next/link'; // componente Next.js per la navigazione

// Il componente riceve:
// - employee: i dati del dipendente da modificare
// - availableQualifications: tutte le qualifiche disponibili nel sistema
export default function EditForm({ employee, availableQualifications }) {

    // Stato iniziale della form action: nessun messaggio e nessun errore
    const initialState = { message: null, errors: {} };

    // Creiamo una versione di updateEmployee "pre-configurata"
    // passando già l'idUtente del dipendente (binding del primo argomento)
    const updateEmployeeWithId = updateEmployee.bind(null, employee.idUtente);//null indica che non sto passando il this, perchè updateEmployee non è un metodo di una classe

    // useActionState gestisce lo stato della server action:
    // - state = risultato attuale dell'azione
    // - formAction = funzione da usare nel form
    const [state, formAction] = useActionState(updateEmployeeWithId, initialState);

    // Prepariamo lo stato iniziale delle qualifiche:
    // trasformiamo employee.qualifiche in un semplice array di nomi(originalmente erano array di oggetti “relazione” (tabella ponte), non un semplice array di stringhe)
    const initialQuals = employee.qualifiche
        ? employee.qualifiche.map(dq => dq.qualifica.nome)
        : [];

    // Stato React che terrà traccia delle qualifiche selezionate (modificabili dall'utente)
    const [qualifiche, setQualifiche] = useState(initialQuals);

    // Prepariamo l'oggetto iniziale per i livelli dei reparti
    // Struttura finale: { "Bar": 3, "Ristorante": 2, ... }(una sorta di dizionario)
    const initialLevels = {};
    if (employee.livelliReparto) {
        employee.livelliReparto.forEach(lrd => {
            initialLevels[lrd.reparto.nome] = lrd.livello;
        });
    }

    // Funzione che aggiunge una qualifica quando l'utente la seleziona dal <select>
    const handleSelectQualifica = (e) => {
        const value = e.target.value;//prendiamo il valore selezionato(la qualifica selezionata dalla lista)

        // Aggiungiamo solo se esiste e non è già presente
        if (value && !qualifiche.includes(value)) {
            setQualifiche([...qualifiche, value]);//aggiungiamo la qualifica selezionata all'array delle qualifiche
        }

        // Reset del select (torna a vuoto dopo la selezione)
        e.target.value = "";
    };

    // Funzione per rimuovere una qualifica cliccando sulla "x"
    const removeQualifica = (qToRemove) => {
        setQualifiche(qualifiche.filter(q => q !== qToRemove));//rimuove la qualifica cliccata dall'array delle qualifiche
    };

    return (
        <div className="w-full max-w-4xl mx-auto bg-white p-8 rounded-lg shadow-md border border-gray-100">
            <h2 className="text-2xl font-bold mb-6 text-gray-800">Modifica Dipendente</h2>

            {/* Form collegato alla server action tramite formAction */}
            <form action={formAction} className="space-y-6">

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Campi read-only: non modificabili */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Nome</label>
                        <input
                            type="text"
                            defaultValue={employee.nome}
                            readOnly
                            className="block w-full rounded-md border border-gray-200 bg-gray-100 py-[9px] px-3 text-sm text-gray-900 cursor-not-allowed"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Cognome</label>
                        <input
                            type="text"
                            defaultValue={employee.cognome}
                            readOnly
                            className="block w-full rounded-md border border-gray-200 bg-gray-100 py-[9px] px-3 text-sm text-gray-900 cursor-not-allowed"
                        />
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Username</label>
                    <input
                        type="text"
                        defaultValue={employee.username}
                        readOnly
                        className="block w-full rounded-md border border-gray-200 bg-gray-100 py-[9px] px-3 text-sm text-gray-900 cursor-not-allowed"
                    />
                </div>

                {/* Campo modificabile: ore di contratto settimanali */}
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        Ore Contratto Settimanali
                    </label>
                    <input
                        type="number"
                        name="oreContratto"
                        defaultValue={employee.oreContratto}
                        min="12"
                        max="40"
                        className="block w-full rounded-md border border-gray-200 py-[9px] px-3 text-sm text-gray-900 outline-2"
                    />
                </div>

                {/* Sezione livelli competenza per reparto */}
                <div className="border-t border-gray-200 pt-4">
                    <h3 className="text-lg font-medium text-gray-900 mb-4">
                        Livelli Competenza Reparti (1-5)
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {['Bar', 'Ristorante', 'Bistrot'].map(dept => (
                            <div key={dept}>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    {dept}
                                </label>
                                <input
                                    type="number"
                                    name={`livello_${dept}`}
                                    min="1"
                                    max="5"
                                    defaultValue={initialLevels[dept] || 1}
                                    className="block w-full rounded-md border border-gray-200 py-[9px] text-sm text-gray-900 outline-2 text-center"
                                />
                            </div>
                        ))}
                    </div>
                </div>

                {/* Sezione Qualifiche */}
                <div className="border-t border-gray-200 pt-4">
                    <h3 className="text-lg font-medium text-gray-900 mb-4">Qualifiche</h3>

                    {/* Dropdown per selezionare una nuova qualifica */}
                    <div className="mb-3">
                        <select
                            onChange={handleSelectQualifica}
                            defaultValue=""
                            className="block w-full rounded-md border border-gray-200 py-[9px] px-3 text-sm text-gray-900 outline-2"
                        >
                            <option value="" disabled>
                                Seleziona una qualifica
                            </option>
                            {availableQualifications.map((q) => (
                                <option key={q.idQualifica} value={q.nome}>
                                    {q.nome}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Area che mostra le qualifiche selezionate come "pillole" */}
                    <div className="flex flex-wrap gap-2 min-h-[40px] p-2 bg-gray-50 rounded-md border border-dashed border-gray-300">
                        {qualifiche.length === 0 && (
                            <span className="text-sm text-gray-400 italic">
                                Nessuna qualifica selezionata
                            </span>
                        )}

                        {qualifiche.map((q, idx) => (
                            <span
                                key={idx}
                                className="inline-flex items-center rounded-full bg-indigo-100 px-3 py-1 text-xs font-medium text-indigo-700"
                            >
                                {q}
                                {/* Bottone per rimuovere la qualifica */}
                                <button
                                    type="button"
                                    onClick={() => removeQualifica(q)}
                                    className="ml-2 text-indigo-400 hover:text-indigo-600 font-bold px-1"
                                >
                                    x
                                </button>
                            </span>
                        ))}
                    </div>

                    {/* Campo nascosto: inviamo le qualifiche al server come JSON */}
                    <input
                        type="hidden"
                        name="qualifiche_json"
                        value={JSON.stringify(qualifiche)}
                    />
                </div>

                {/* Pulsanti finali */}
                <div className="pt-6 flex items-center justify-end gap-4">
                    <Link
                        href="../../dipendenti" // torna alla lista dei dipendenti
                        className="flex h-10 items-center rounded-lg bg-gray-100 px-4 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-200"
                    >
                        Annulla
                    </Link>

                    <button
                        type="submit"
                        className="flex h-10 items-center rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-500"
                    >
                        Salva Modifiche
                    </button>
                </div>

                {/* Messaggio di errore/feedback della server action */}
                {state?.message && (
                    <div className="mt-4 rounded-md bg-red-50 p-3">
                        <p className="text-sm text-red-500">{state.message}</p>
                    </div>
                )}
            </form>
        </div>
    );
}
