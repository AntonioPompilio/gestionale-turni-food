'use client';

// importa l'hook useActionState di React
// aiuta a gestire lo stato legato ad una action (in questo caso inviaRichiestaAssenza)
import { useActionState } from 'react';
// importa la funzione inviaRichiestaAssenza dal file action.js
import { inviaRichiestaAssenza } from '../../lib/action';

export default function RichiesteForm() {
    // useActionState è un hook di React che collega il form a una Server Action (inviaRichiestaAssenza).
    // Serve per gestire lo stato del form e i messaggi di errore o successo.
    // - state: contiene il valore di ritorno della funzione (es. messaggi di errore o successo).
    // - formAction: la funzione da passare all'attributo 'action' del tag <form>.
    // - isPending: diventa true mentre la Server Action è in esecuzione (utile per mostrare caricamenti).
    // undefined è il valore iniziale dello stato.
    const [state, formAction, isPending] = useActionState(inviaRichiestaAssenza, undefined);

    return (
        // il tag <form> ha l'attributo 'action' impostato su formAction.
        // quando il form viene inviato, viene eseguita la funzione formAction.
        // className è una classe di Tailwind CSS che definisce lo stile del form.
        <form action={formAction} className="bg-white p-6 rounded-xl shadow-md border border-gray-100 max-w-2xl mx-auto">
            <h2 className="text-xl font-semibold mb-6 text-gray-800">Nuova Richiesta Assenza</h2>

            <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* div che contiene il campo data e ora di inizio */}
                    <div>
                        <label htmlFor="dataInizio" className="block text-sm font-medium text-gray-700 mb-2">
                            Data e Ora Inizio
                        </label>
                        <input
                            type="datetime-local"
                            name="dataInizio"
                            id="dataInizio"
                            required
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all text-gray-900"
                        />
                    </div>
                    {/* div che contiene il campo data e ora di fine */}
                    <div>
                        <label htmlFor="dataFine" className="block text-sm font-medium text-gray-700 mb-2">
                            Data e Ora Fine
                        </label>
                        <input
                            type="datetime-local"
                            name="dataFine"
                            id="dataFine"
                            required
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all text-gray-900"
                        />
                    </div>
                </div>

                {/* div che contiene il campo note */}
                <div>
                    <label htmlFor="note" className="block text-sm font-medium text-gray-700 mb-2">
                        Note (Opzionale)
                    </label>
                    <textarea
                        name="note"
                        id="note"
                        rows="3"
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all resize-none text-gray-900"
                        placeholder="Inserisci eventuali dettagli..."
                    ></textarea>
                </div>

                {/* div che contiene il pulsante di invio */}
                <div>
                    <button
                        type="submit"
                        disabled={isPending}
                        className="w-full bg-blue-600 text-white font-medium py-3 px-4 rounded-lg hover:bg-blue-700 focus:ring-4 focus:ring-blue-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center"
                    >
                        {/* se isPending è true, mostra un'icona di caricamento e il testo "Invio in corso..." */}
                        {isPending ? (
                            <span className="flex items-center">
                                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                                Invio in corso...
                            </span>
                        ) : (
                            'Invia Richiesta'
                        )}
                    </button>
                </div>

                {/* se state?.message esiste, mostra un messaggio di errore o successo */}
                {state?.message && (
                    // se state?.message include 'Successo', mostra un messaggio di successo, altrimenti un messaggio di errore
                    <div className={`p-4 rounded-lg ${state.message.includes('Successo') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                        <p className="text-center font-medium">{state.message}</p>
                    </div>
                )}
            </div>
        </form>
    );
}
