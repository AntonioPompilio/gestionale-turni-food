'use client';//è una client component perchè viene usato useState, che gestisce lo stato del popup

import { useState } from 'react';

export default function EmployeeDetailPopup({ employee }) {
    const [isOpen, setIsOpen] = useState(false);//setta a false quando il popup non è aperto

    return (
        <>
            <button
                onClick={() => setIsOpen(true)}
                className="text-left font-medium text-blue-600 hover:underline focus:outline-none"
            >
                {employee.nome} {employee.cognome}
            </button>

            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overflow-x-hidden bg-gray-900/50 backdrop-blur-sm p-4 md:inset-0">
                    <div className="relative w-full max-w-md max-h-full rounded-lg bg-white shadow-xl">
                        {/* Modal Header */}
                        <div className="flex items-center justify-between rounded-t border-b p-4 md:p-5">
                            <h3 className="text-xl font-semibold text-gray-900">
                                Profilo Dipendente
                            </h3>
                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                className="end-2.5 ms-auto inline-flex h-8 w-8 items-center justify-center rounded-lg bg-transparent text-sm text-gray-400 hover:bg-gray-200 hover:text-gray-900"
                            >
                                <span className="sr-only">Chiudi</span>
                                <svg className="h-3 w-3" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 14 14">
                                    <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="m1 1 6 6m0 0 6 6M7 7l6-6M7 7l-6 6" />
                                </svg>
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="p-4 md:p-5 space-y-4">
                            <div className="text-center mb-4">
                                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-2 text-blue-600 text-2xl font-bold">
                                    {employee.nome?.charAt(0)}{employee.cognome?.charAt(0)}
                                </div>
                                <h4 className="text-lg font-bold text-gray-900">{employee.nome} {employee.cognome}</h4>
                                <p className="text-sm text-gray-500">@{employee.username}</p>
                            </div>

                            <div className="grid grid-cols-2 gap-4 text-sm">
                                <div className="bg-gray-50 p-3 rounded-lg">
                                    <p className="font-semibold text-gray-700">Ore Contratto</p>
                                    <p>{employee.oreContratto} ore/sett</p>
                                </div>
                                <div className="bg-gray-50 p-3 rounded-lg">
                                    <p className="font-semibold text-gray-700">Qualifiche</p>
                                    <div className="flex flex-wrap gap-1 mt-1">
                                        {employee.qualifiche?.length > 0 ? (
                                            employee.qualifiche.map((rel, idx) => (
                                                <span key={idx} className="bg-indigo-100 text-indigo-800 text-xs font-medium px-2 py-0.5 rounded">
                                                    {rel.qualifica.nome}
                                                </span>
                                            ))
                                        ) : (
                                            <span className="text-gray-400 italic">Nessuna</span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="border-t pt-2">
                                <h5 className="font-semibold text-gray-900 mb-2">Livelli Competenza</h5>
                                <div className="space-y-2">
                                    {['Bar', 'Ristorante', 'Bistrot'].map((deptName) => {
                                        // Find user's level for this department
                                        const userLevel = employee.livelliReparto?.find(l => l.reparto.nome === deptName)?.livello || 0;

                                        return (
                                            <div key={deptName} className="flex items-center justify-between text-sm">
                                                <span>{deptName}</span>
                                                <div className="flex gap-1">
                                                    {[...Array(5)].map((_, i) => (
                                                        <div
                                                            key={i}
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
