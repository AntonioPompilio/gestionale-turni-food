'use client';//è un client component perchè c'è interazione con lo user 

import { useActionState } from 'react';
import { authenticate } from '../lib/action';//importo la server action del login

export default function LoginForm() {
    //attraverso useActionState su authenticate gestisco lo stato del form ricavo il messaggio di errore chedeve mandare,
    //la funzione formAction(POST) e isPending indica se la richiesta è in corso
    const [errorMessage, formAction, isPending] = useActionState(authenticate, undefined);

    return (
        <form action={formAction} className="bg-white p-8 rounded-xl shadow-lg w-full max-w-md border border-gray-100">
            <div className="space-y-6">
                <div>
                    <label htmlFor="role" className="block text-sm font-medium text-gray-700 mb-2">
                        Seleziona il tuo ruolo
                    </label>
                    <div className="grid grid-cols-2 gap-4">
                        <label className="cursor-pointer">
                            <input
                                type="radio"
                                name="role"
                                value="DIPENDENTE"
                                className="peer sr-only"
                                defaultChecked
                            />
                            <div className="text-center py-3 px-4 rounded-lg border-2 border-gray-200 peer-checked:border-blue-500 peer-checked:bg-blue-50 hover:bg-gray-50 transition-all">
                                <span className="block text-sm font-semibold text-gray-900">Dipendente</span>
                            </div>
                        </label>
                        <label className="cursor-pointer">
                            <input
                                type="radio"
                                name="role"
                                value="RESPONSABILE"
                                className="peer sr-only"
                            />
                            <div className="text-center py-3 px-4 rounded-lg border-2 border-gray-200 peer-checked:border-indigo-500 peer-checked:bg-indigo-50 hover:bg-gray-50 transition-all">
                                <span className="block text-sm font-semibold text-gray-900">Responsabile</span>
                            </div>
                        </label>
                    </div>
                </div>

                <div>
                    <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-1">
                        Username
                    </label>
                    <div className="relative">
                        <input
                            id="username"
                            type="text"
                            name="username"
                            placeholder="Inserisci il tuo username"
                            required
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder-gray-400 text-gray-900"
                        />
                    </div>
                </div>

                <div>
                    <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                        Password
                    </label>
                    <div className="relative">
                        <input
                            id="password"
                            type="password"
                            name="password"
                            placeholder="••••••••"
                            required
                            minLength={6}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder-gray-400 text-gray-900"
                        />
                    </div>
                </div>

                <div className="mt-6">
                    <button
                        aria-disabled={isPending}
                        className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        {isPending ? 'Accesso in corso...' : 'Accedi a ShiftFlow'}
                    </button>
                </div>

                {errorMessage && (
                    <div className="flex h-8 items-end space-x-1" aria-live="polite" aria-atomic="true">
                        <p className="text-sm text-red-500 w-full text-center font-medium">
                            {errorMessage}
                        </p>
                    </div>
                )}
            </div>
        </form>
    );
}
