'use client';

import { useActionState, useState } from 'react';
import { createEmployee } from '@/app/lib/action';
import Link from 'next/link';
//nel form gli passo come props le qualifiche disponibili, per scegliere fra quelle
export default function CreateForm({ availableQualifications }) {
    const [errorMessage, formAction, isPending] = useActionState(createEmployee, undefined);

    // per ricavare le qualifiche
    const [qualifiche, setQualifiche] = useState([]);

    // per gestire le qualifiche, quando selezionate e confermo vengono settate
    const handleSelectQualifica = (e) => {
        const value = e.target.value;
        if (value && !qualifiche.includes(value)) {
            setQualifiche([...qualifiche, value]);
        }
        // se non ne seleziono alcuna non vengono settate
        e.target.value = "";
    };
    //per rimuovere le qualifiche mentre creo il dipendente(magari ne ho inserita una per sbaglio)
    const removeQualifica = (qToRemove) => {
        setQualifiche(qualifiche.filter(q => q !== qToRemove));
    };

    return (
        <div className="w-full max-w-4xl mx-auto bg-white p-8 rounded-lg shadow-md border border-gray-100">
            <h2 className="text-2xl font-bold mb-6 text-gray-800">Crea Nuovo Dipendente</h2>

            <form action={formAction} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Nome */}
                    <div>
                        <label htmlFor="nome" className="block text-sm font-medium text-gray-700 mb-2">
                            Nome
                        </label>
                        <div>
                            <input
                                id="nome"
                                name="nome"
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
                                name="cognome"
                                type="text"
                                required
                                className="block w-full rounded-md border border-gray-200 py-[9px] px-3 text-sm outline-2 placeholder:text-gray-500 text-gray-900"
                                placeholder="Cognome"
                            />
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Username */}
                    <div>
                        <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-2">
                            Username
                        </label>
                        <div>
                            <input
                                id="username"
                                name="username"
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
                                name="password"
                                type="password"
                                required
                                minLength={6}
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
                            name="oreContratto"
                            type="number"
                            defaultValue={30}
                            min={12}
                            max={40}
                            required
                            className="block w-full rounded-md border border-gray-900 py-[9px] px-3 text-sm outline-2 placeholder:text-gray-900"
                        />
                    </div>
                </div>

                {/* Reparto Skills Levels */}
                <div className="border-t border-gray-200 pt-4">
                    <h3 className="text-lg font-medium text-gray-900 mb-4">Livelli Competenza Reparti (1-5)</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {['Bar', 'Ristorante', 'Bistrot'].map(dept => (
                            <div key={dept}>
                                <label className="block text-sm font-medium text-gray-700 mb-1">{dept}</label>
                                <input
                                    type="number"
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
                    <div className="mb-3">
                        <select
                            onChange={handleSelectQualifica}
                            defaultValue=""
                            className="block w-full rounded-md border border-gray-200 py-[9px] px-3 text-sm outline-2 text-gray-900"
                        >
                            <option value="" disabled>Seleziona una qualifica</option>
                            {availableQualifications.map((q) => (
                                <option key={q.idQualifica} value={q.nome}>{q.nome}</option>
                            ))}
                        </select>
                    </div>
                    {/* Visualizzazione Qualifiche */}
                    <div className="flex flex-wrap gap-2 min-h-[40px] p-2 bg-gray-50 rounded-md border border-dashed border-gray-300">
                        {qualifiche.length === 0 && <span className="text-sm text-gray-400 italic">Nessuna qualifica selezionata</span>}
                        {qualifiche.map((q, idx) => (
                            <span key={idx} className="inline-flex items-center rounded-full bg-indigo-100 px-3 py-1 text-xs font-medium text-indigo-700">
                                {q}
                                <button type="button" onClick={() => removeQualifica(q)} className="ml-2 text-indigo-400 hover:text-indigo-600 font-bold px-1">
                                    x
                                </button>
                            </span>
                        ))}
                    </div>
                    {/* Hidden input to pass data to server action */}
                    <input type="hidden" name="qualifiche_json" value={JSON.stringify(qualifiche)} />
                </div>

                <div className="pt-6 flex items-center justify-end gap-4">
                    <Link
                        href="../dipendenti"//se annullo mi rimanda sulla schermata dei dipendenti
                        className="flex h-10 items-center rounded-lg bg-gray-100 px-4 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-200"
                    >
                        Annulla
                    </Link>
                    <button
                        type="submit"
                        aria-disabled={isPending}
                        className="flex h-10 items-center rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-500 disabled:opacity-50"
                    >
                        {isPending ? 'Creazione in corso...' : 'Crea Dipendente'}
                    </button>
                </div>

                {errorMessage && (
                    <div className="mt-4 rounded-md bg-red-50 p-3">
                        <p className="text-sm text-red-500">{errorMessage}</p>
                    </div>
                )}
            </form>
        </div>
    );
}
