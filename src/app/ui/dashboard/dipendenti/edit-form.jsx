'use client';

import { useActionState, useState } from 'react';
import { updateEmployee } from '@/app/lib/action';
import Link from 'next/link';

export default function EditForm({ employee, availableQualifications }) {
    const initialState = { message: null, errors: {} };
    // Bind the ID to the update action
    const updateEmployeeWithId = updateEmployee.bind(null, employee.idUtente);
    const [state, formAction] = useActionState(updateEmployeeWithId, initialState);

    // Initial state for qualifications from employee data
    // qualifiche: [{ qualifica: { nome: '...' } }]
    const initialQuals = employee.qualifiche.map(dq => dq.qualifica.nome);
    const [qualifiche, setQualifiche] = useState(initialQuals);

    // Initial state for levels
    // livelliReparto: [{ reparto: { nome: '...' }, livello: num }]
    const initialLevels = {};
    if (employee.livelliReparto) {
        employee.livelliReparto.forEach(lrd => {
            initialLevels[lrd.reparto.nome] = lrd.livello;
        });
    }

    const handleSelectQualifica = (e) => {
        const value = e.target.value;
        if (value && !qualifiche.includes(value)) {
            setQualifiche([...qualifiche, value]);
        }
        e.target.value = "";
    };

    const removeQualifica = (qToRemove) => {
        setQualifiche(qualifiche.filter(q => q !== qToRemove));
    };

    return (
        <div className="w-full max-w-4xl mx-auto bg-white p-8 rounded-lg shadow-md border border-gray-100">
            <h2 className="text-2xl font-bold mb-6 text-gray-800">Modifica Dipendente</h2>

            <form action={formAction} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* READ ONLY FIELDS */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Nome</label>
                        <input
                            type="text"
                            defaultValue={employee.nome}
                            readOnly
                            className="block w-full rounded-md border border-gray-200 bg-gray-100 py-[9px] px-3 text-sm text-gray-500 cursor-not-allowed"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Cognome</label>
                        <input
                            type="text"
                            defaultValue={employee.cognome}
                            readOnly
                            className="block w-full rounded-md border border-gray-200 bg-gray-100 py-[9px] px-3 text-sm text-gray-500 cursor-not-allowed"
                        />
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Username</label>
                    <input
                        type="text"
                        defaultValue={employee.username}
                        readOnly
                        className="block w-full rounded-md border border-gray-200 bg-gray-100 py-[9px] px-3 text-sm text-gray-500 cursor-not-allowed"
                    />
                </div>

                {/* Contract Hours - Keeping it editable or read-only? 
                     User said: "solo poter aggiornare i suoi livelli di competenza nei reparti e le sue qualifiche"
                     So I will make this read-only as well. 
                  */}
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Ore Contratto Settimanali</label>
                    <input
                        type="number"
                        defaultValue={employee.oreContratto}
                        readOnly
                        className="block w-full rounded-md border border-gray-200 bg-gray-100 py-[9px] px-3 text-sm text-gray-500 cursor-not-allowed"
                    />
                </div>

                {/* EDITABLE FIELDS */}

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
                                    defaultValue={initialLevels[dept] || 1}
                                    className="block w-full rounded-md border border-gray-200 py-[9px] text-sm outline-2 text-center"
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
                            className="block w-full rounded-md border border-gray-200 py-[9px] px-3 text-sm outline-2"
                        >
                            <option value="" disabled>Seleziona una qualifica</option>
                            {availableQualifications.map((q) => (
                                <option key={q.idUtente /* wait idQualifica */} value={q.nome}>{q.nome}</option>
                            ))}
                        </select>
                    </div>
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
                    <input type="hidden" name="qualifiche_json" value={JSON.stringify(qualifiche)} />
                </div>

                <div className="pt-6 flex items-center justify-end gap-4">
                    <Link
                        href="../../" // Go up to list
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
                {state?.message && (
                    <div className="mt-4 rounded-md bg-red-50 p-3">
                        <p className="text-sm text-red-500">{state.message}</p>
                    </div>
                )}
            </form>
        </div>
    );
}
