'use client';

import { toggleDepartmentStatus } from '@/app/lib/action';//server action per attivare/disattivare un reparto
import { useActionState, useState, useEffect } from 'react';//useActionState per gestire lo stato dell'azione, useState per gestire lo stato del componente, useEffect per gestire gli effetti collaterali
import { PowerIcon } from '@heroicons/react/24/outline';//icona per attivare/disattivare un reparto

export function ToggleDepartmentButton({ id, responsabileId, status }) {
    const [showConfirm, setShowConfirm] = useState(false);//state per gestire la visualizzazione del popup di conferma

    // Bindiamo sia l'ID del reparto che l'ID del responsabile (per il redirect)[USO BIND PERCHE' NON POSSO PASSARE ID COME PARAMETRI]
    const [errorMessage, formAction] = useActionState(toggleDepartmentStatus.bind(null, id, responsabileId), null);//useActionState per abbinare la server action al click del pulsante

    const isAttivo = status === 'ATTIVO';//controllo se il reparto è attivo
    const actionLabel = isAttivo ? 'Disattiva Reparto' : 'Riattiva Reparto';//etichetta del bottone
    const title = isAttivo ? 'Disattiva' : 'Riattiva';//titolo del bottone

    // Stile bottone: Rosso per disattivare (ban/power off), Verde per riattivare
    const buttonStyle = isAttivo
        ? "p-2 rounded-md hover:bg-red-50 text-gray-500 hover:text-red-600 transition-colors"//stile bottone se il reparto è attivo
        : "p-2 rounded-md hover:bg-green-50 text-gray-500 hover:text-green-600 transition-colors"; //stile bottone se il reparto è disattivo
    //use effect per chiudere il popup di conferma quando lo stato del reparto cambia(in questo modo finchè non è completata l'azione resta il popup aperto)
    useEffect(() => {
        setShowConfirm(false);
    }, [status]);

    const handleToggle = (e) => {
        setShowConfirm(true);//mostra il popup di conferma
    };

    return (
        <>
            <button
                onClick={handleToggle}
                className={buttonStyle}
                title={title}
            >
                <PowerIcon className="w-5 h-5" />
            </button>
            {/* popup di conferma , in base allo stato del reparto cambia il messaggio e il colore del bottone della modale */}
            {showConfirm && (
                <div className="fixed inset-0 bg-gray-600/50 backdrop-blur-sm overflow-y-auto h-full w-full flex items-center justify-center z-50">
                    <div className="bg-white p-5 rounded-lg shadow-xl max-w-sm mx-auto">
                        <h3 className="text-lg font-bold text-gray-900 mb-4">
                            {isAttivo ? 'Sospendi Reparto' : 'Riattiva Reparto'}
                        </h3>
                        <p className="text-gray-600 mb-6">
                            {isAttivo
                                ? 'Sei sicuro di voler sospendere questo reparto? Sarà visibile come disattivato.'
                                : 'Sei sicuro di voler riattivare questo reparto?'}
                        </p>
                        <div className="flex justify-end gap-4">
                            <button
                                onClick={() => setShowConfirm(false)}
                                className="px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300"
                            >
                                Annulla
                            </button>
                            <form action={formAction}>
                                <button
                                    type="submit"
                                    className={`px-4 py-2 rounded text-white ${isAttivo ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'}`}
                                >
                                    {isAttivo ? 'Sospendi' : 'Riattiva'}
                                </button>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
