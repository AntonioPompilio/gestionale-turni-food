'use client'; // È una Client Component perché usa useState (stato nel browser)

import { useState } from 'react';

// Componente che mostra un popup (modal) con i dettagli del dipendente
export default function EmployeeDetailPopup({ employee }) {
    // Stato locale che controlla se il modal è aperto o chiuso
    // false = chiuso, true = aperto
    const [isOpen, setIsOpen] = useState(false); // setta a false quando il popup non è aperto

    return (
        <>
            {/* Bottone con il nome del dipendente: apre il popup al click */}
            <button
                onClick={() => setIsOpen(true)} // apre il modal
                className="text-left font-medium text-blue-600 hover:underline focus:outline-none"
            >
                {employee.nome} {employee.cognome}
            </button>

            {/* Render condizionale del modal: esiste solo se isOpen === true */}
            {isOpen && (
                // Overlay che copre tutta la schermata (sfondo scuro trasparente)
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overflow-x-hidden bg-gray-900/50 backdrop-blur-sm p-4 md:inset-0">
                    {/* Contenitore principale del modal */}
                    <div className="relative w-full max-w-md max-h-full rounded-lg bg-white shadow-xl">

                        {/* ---------- MODAL HEADER ---------- */}
                        <div className="flex items-center justify-between rounded-t border-b p-4 md:p-5">
                            <h3 className="text-xl font-semibold text-gray-900">
                                Profilo Dipendente
                            </h3>

                            {/* Bottone "X" per chiudere il modal */}
                            <button
                                type="button"
                                onClick={() => setIsOpen(false)} // chiude il modal
                                className="end-2.5 ms-auto inline-flex h-8 w-8 items-center justify-center rounded-lg bg-transparent text-sm text-gray-400 hover:bg-gray-200 hover:text-gray-900"
                            >
                                {/* Icona X in SVG */}
                                <svg className="h-3 w-3" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 14 14">
                                    <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="m1 1 6 6m0 0 6 6M7 7l6-6M7 7l-6 6" />
                                </svg>
                            </button>
                        </div>

                        {/* ---------- MODAL BODY ---------- */}
                        <div className="p-4 md:p-5 space-y-4">

                            {/* Sezione con avatar e dati principali */}
                            <div className="text-center mb-4">
                                {/* Avatar circolare con iniziali */}
                                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-2 text-blue-600 text-2xl font-bold">
                                    {employee.nome?.charAt(0)}{employee.cognome?.charAt(0)} {/**charAt(0) prende la prima lettera del nome e del cognome */}
                                </div>

                                {/* Nome e cognome */}
                                <h4 className="text-lg font-bold text-gray-900">
                                    {employee.nome} {employee.cognome}
                                </h4>

                                {/* Username */}
                                <p className="text-sm text-gray-500">@{employee.username}</p>
                            </div>

                            {/* Griglia con due colonne: Ore Contratto e Qualifiche */}
                            <div className="grid grid-cols-2 gap-4 text-sm">

                                {/* Box: Ore Contratto */}
                                <div className="bg-gray-50 p-3 rounded-lg">
                                    <p className="font-semibold text-gray-700">Ore Contratto</p>
                                    <p>{employee.oreContratto} ore/sett</p>
                                </div>

                                {/* Box: Qualifiche */}
                                <div className="bg-gray-50 p-3 rounded-lg">
                                    <p className="font-semibold text-gray-700">Qualifiche</p>
                                    <div className="flex flex-wrap gap-1 mt-1">
                                        {employee.qualifiche?.length > 0 ? (
                                            // Se ci sono qualifiche, le mappa in "badge"
                                            employee.qualifiche.map((rel, idx) => (
                                                <span key={idx} className="bg-indigo-100 text-indigo-800 text-xs font-medium px-2 py-0.5 rounded">
                                                    {rel.qualifica.nome}
                                                </span>
                                            ))
                                        ) : (
                                            // Se non ha qualifiche, mostra messaggio
                                            <span className="text-gray-400 italic">Nessuna</span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Sezione: Livelli di competenza per reparto */}
                            <div className="border-t pt-2">
                                <h5 className="font-semibold text-gray-900 mb-2">Livelli Competenza</h5>

                                <div className="space-y-2">
                                    {/* Cicla su tre reparti predefiniti */}
                                    {['Bar', 'Ristorante', 'Bistrot'].map((deptName) => {
                                        // Cerca il livello dell'utente per questo reparto
                                        const userLevel =
                                            employee.livelliReparto?.find(l => l.reparto.nome === deptName)?.livello || 1;

                                        return (
                                            <div key={deptName} className="flex items-center justify-between text-sm">
                                                {/* Nome del reparto */}
                                                <span>{deptName}</span>

                                                {/* Barra di livello (5 pallini) */}
                                                <div className="flex gap-1">
                                                    {[...Array(5)].map((_, i) => (
                                                        <div
                                                            key={i}
                                                            // Colore verde se i < userLevel, grigio altrimenti
                                                            className={`h-2 w-4 rounded-full ${i < userLevel ? 'bg-green-500' : 'bg-gray-200'}`}
                                                        />
                                                    ))}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
