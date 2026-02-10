'use client';

// Componente client-side (Next.js App Router).
// Serve perché usi useState e gestisci eventi lato browser.

import { useState } from 'react';
import { updateDepartment } from '@/app/lib/action';

export default function EditForm({ reparto, responsabileId }) {
    // state: contiene eventuale messaggio (es. errore o successo) e un oggetto errors (al momento non viene usato)
    const [state, setState] = useState({ message: null, errors: {} });

    // fasce: array di "fasce orarie" del reparto.
    // Se reparto.fasce non esiste, parte con array vuoto.
    const [fasce, setFasce] = useState(reparto.fasce || []);//per gestire l'aggiornamento delle fasce orarie

    /**
     * Aggiorna il valore di personaleMinimo di una specifica fascia.
     * - index: posizione della fascia dentro l'array "fasce"
     * - value: valore inserito nell'input (stringa), convertito a numero
     */
    const handleMinStaffChange = (index, value) => {
        const newValue = parseInt(value);

        // Blocca valori non numerici o < 1
        if (isNaN(newValue) || newValue < 1) return;

        // Clona l'array(non modifico l'array originale direttamente, ma una sua copia)
        const newFasce = [...fasce];

        // Clona l'oggetto fascia e aggiorna solo personaleMinimo
        newFasce[index] = { ...newFasce[index], personaleMinimo: newValue };

        // Aggiorna lo stato
        setFasce(newFasce);
    };

    /**
     * Submit del form:
     * 1) blocca il comportamento standard (refresh pagina)
     * 2) valida che personaleMinimo sia >= 1 per ogni fascia
     * 3) crea FormData e salva le fasce come JSON
     * 4) chiama la server action updateDepartment passando:
     *    - id reparto
     *    - id responsabile
     *    - state (attuale)
     *    - formData (con fasce_json)
     * 5) se la action ritorna un message, lo mostra
     */
    const handleSubmit = async (e) => {
        e.preventDefault();//blocca il refresh della pagina

        // Validazione: ogni fascia deve avere personaleMinimo >= 1
        for (const fascia of fasce) {
            if (fascia.personaleMinimo < 1) {
                setState({ message: 'Il personale minimo deve essere almeno 1 per ogni fascia.' });
                return;
            }
        }

        // Crei un FormData per inviare i dati alla server action
        const formData = new FormData();

        // Inserisci le fasce come stringa JSON dentro formData 
        formData.append('fasce_json', JSON.stringify(fasce));

        // Chiami la server action: aggiornamento reparto e fasce(state indica il precedente stato del form)
        const result = await updateDepartment(reparto.idReparto, responsabileId, state, formData);

        // Se la action ritorna un messaggio (errore/successo), lo mostri nell'alert
        if (result?.message) {
            setState(result);
        }
    };

    // Filtri per mostrare due colonne:
    // fasce LUN-GIO e fasce VEN-DOM
    const fasceLungio = fasce.filter(f => f.periodo === 'LUN_GIO');
    const fasceVendom = fasce.filter(f => f.periodo === 'VEN_DOM');

    return (
        // Form con submit gestito da handleSubmit
        <form onSubmit={handleSubmit} className="space-y-8 bg-white p-8 rounded-xl shadow-lg border border-gray-100">

            {/* Alert: appare solo se state.message esiste */}
            {state.message && (
                <div role="alert" className="p-4 mb-4 text-sm text-red-800 rounded-lg bg-red-50 border border-red-200">
                    {state.message}
                </div>
            )}

            {/* Sezione info READ-ONLY: mostra dati del reparto non modificabili */}
            <div className="grid gap-6 md:grid-cols-3 bg-gray-50 p-6 rounded-lg border border-gray-200">
                <div>
                    <label className="block text-sm font-semibold text-gray-500 mb-1">Reparto</label>
                    <p className="text-xl font-bold text-gray-900">{reparto.nome}</p>
                </div>
                <div>
                    <label className="block text-sm font-semibold text-gray-500 mb-1">Apertura</label>
                    <p className="text-lg font-medium text-gray-800">{reparto.oraApertura}</p>
                </div>
                <div>
                    <label className="block text-sm font-semibold text-gray-500 mb-1">Chiusura</label>
                    <p className="text-lg font-medium text-gray-800">{reparto.oraChiusura}</p>
                </div>
            </div>

            <hr className="border-gray-100" />

            {/* Due colonne: LUN-GIO a sinistra, VEN-DOM a destra */}
            <div className="grid md:grid-cols-2 gap-12">

                {/* COLONNA LUN - GIO */}
                <div className="space-y-4">
                    <h3 className="font-bold text-gray-800 text-lg border-b border-gray-100 pb-2">
                        Lunedì - Giovedì
                    </h3>

                    {/* Se non ci sono fasce di quel periodo */}
                    {fasceLungio.length === 0 && (
                        <p className="text-gray-400 text-sm italic">Nessuna fascia configurata</p>
                    )}

                    <div className="space-y-3">
                        {fasceLungio.map((f) => {
                            //per trovare l'indice della fascia selezionata di cui vogliamo modificare il personale minimo
                            const mainIndex = fasce.findIndex(x => x.idFascia === f.idFascia);

                            return (
                                <div
                                    key={f.idFascia}
                                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-gray-50 rounded-lg border border-gray-200"
                                >
                                    {/* Visualizzi l'orario della fascia */}
                                    <div className="text-sm font-medium text-gray-700">
                                        {f.oraInizio} - {f.oraFine}
                                    </div>

                                    {/* Input per personale minimo */}
                                    <div className="flex items-center gap-3">
                                        <label className="text-xs text-gray-500 font-medium uppercase tracking-wide whitespace-nowrap">
                                            Pers. Minimo
                                        </label>
                                        <input
                                            type="number"
                                            min="1"
                                            value={f.personaleMinimo}
                                            // Quando cambia, aggiorna la fascia nell'array "fasce" usando mainIndex
                                            onChange={(e) => handleMinStaffChange(mainIndex, e.target.value)}
                                            className="block w-20 text-sm rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* COLONNA VEN - DOM */}
                <div className="space-y-4">
                    <h3 className="font-bold text-gray-800 text-lg border-b border-gray-100 pb-2">
                        Venerdì - Domenica
                    </h3>

                    {/* Se non ci sono fasce di quel periodo */}
                    {fasceVendom.length === 0 && (
                        <p className="text-gray-400 text-sm italic">Nessuna fascia configurata</p>
                    )}

                    <div className="space-y-3">
                        {fasceVendom.map((f) => {
                            // Stesso discorso: trovi l'indice nell'array originale "fasce"
                            const mainIndex = fasce.findIndex(x => x.idFascia === f.idFascia);

                            return (
                                <div
                                    key={f.idFascia}
                                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-gray-50 rounded-lg border border-gray-200"
                                >
                                    {/* Orario fascia */}
                                    <div className="text-sm font-medium text-gray-700">
                                        {f.oraInizio} - {f.oraFine}
                                    </div>

                                    {/* Input personale minimo(tracking-wide crea uno spazio tra le lettere,whitespace-nowrap impedisce che vada a capo) */}
                                    <div className="flex items-center gap-3">
                                        <label className="text-xs text-gray-500 font-medium uppercase tracking-wide whitespace-nowrap">
                                            Pers. Minimo
                                        </label>
                                        <input
                                            type="number"
                                            min="1"
                                            value={f.personaleMinimo}
                                            onChange={(e) => handleMinStaffChange(mainIndex, e.target.value)}
                                            className="block w-20 text-sm rounded-md border-gray-300 shadow-sm focus:border-purple-500 focus:ring-purple-500"
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Pulsante submit */}
            <div className="pt-6 border-t border-gray-100 flex justify-end">
                <button
                    type="submit"
                    className="px-8 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold rounded-lg shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 transition-all duration-200"
                >
                    Salva Modifiche
                </button>
            </div>
        </form>
    );
}
