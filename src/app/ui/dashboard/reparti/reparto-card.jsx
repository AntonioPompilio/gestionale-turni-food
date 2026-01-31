// Import delle icone Heroicons (outline) usate nella card
import { ClockIcon, PencilIcon, TrashIcon } from '@heroicons/react/24/outline';

// Link di Next.js per navigazione client-side (senza refresh pagina)
import Link from 'next/link';

/**
 * Componente card che mostra info di un reparto e azioni (modifica/elimina).
 * Props:
 * - reparto: oggetto con dati del reparto (nome, oraApertura, oraChiusura, idReparto, ecc.)
 * - responsabileId: id del responsabile (serve per costruire la rotta di edit)
 */
export default function RepartoCard({ reparto, responsabileId }) {
    return (
        // Contenitore principale della card con stile Tailwind:
        // - rounded-xl: bordi arrotondati
        // - shadow-sm: ombra leggera
        // - hover:shadow-md: ombra più marcata al passaggio del mouse
        <div className="rounded-xl bg-white p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">

            {/* Header: titolo reparto + bottoni azione */}
            <div className="flex items-center justify-between mb-4">
                {/* Nome reparto */}
                <h3 className="text-xl font-bold text-gray-900">{reparto.nome}</h3>

                {/* Azioni: Modifica (Link) + Elimina (button) */}
                <div className="flex gap-2">

                    {/* LINK "Modifica": porta alla pagina di edit del reparto.
                        URL costruito con:
                        - responsabileId (id responsabile)
                        - reparto.idReparto (id del reparto)
                        rotta: /dashboard/responsabile/:responsabileId/reparti/:idReparto/edit
                    */}
                    <Link
                        href={`/dashboard/responsabile/${responsabileId}/reparti/${reparto.idReparto}/edit`}
                        className="p-2 rounded-md hover:bg-gray-100 text-gray-500 hover:text-blue-600 transition-colors"
                        title="Modifica"
                    >
                        {/* Icona matita */}
                        <PencilIcon className="w-5 h-5" />
                    </Link>

                    {/* Bottone "Elimina": al momento NON fa nulla perché non ha onClick.
                        Qui dovresti collegare una funzione (es. apertura modal o chiamata API/server action).
                    */}
                    <button
                        className="p-2 rounded-md hover:bg-gray-100 text-gray-500 hover:text-red-600 transition-colors"
                        title="Elimina"
                    >
                        {/* Icona cestino */}
                        <TrashIcon className="w-5 h-5" />
                    </button>
                </div>
            </div>

            {/* Corpo card: dettagli reparto (qui solo orario) */}
            <div className="space-y-3">
                <div className="flex items-start gap-3">
                    {/* Icona orologio */}
                    <ClockIcon className="w-5 h-5 text-gray-400 mt-0.5" />

                    <div>
                        {/* Label */}
                        <p className="text-sm font-medium text-gray-700">Orario Apertura</p>

                        {/* Orario: se oraApertura/oraChiusura è null/undefined, mostra "N/D" */}
                        <p className="text-sm text-gray-600">
                            {reparto.oraApertura || "N/D"} - {reparto.oraChiusura || "N/D"}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

