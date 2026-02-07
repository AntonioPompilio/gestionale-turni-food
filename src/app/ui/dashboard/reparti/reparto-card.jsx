// Import delle icone Heroicons (outline) usate nella card
import { ClockIcon, PencilIcon } from '@heroicons/react/24/outline';
import { ToggleDepartmentButton } from './buttons';//import del bottone per attivare/disattivare un reparto

// Link di Next.js per navigazione client-side (senza refresh pagina)
import Link from 'next/link';

/**
 * Componente card che mostra info di un reparto e azioni (modifica/elimina).
 * Props:
 * - reparto: oggetto con dati del reparto (nome, oraApertura, oraChiusura, idReparto, stato, ecc.)
 * - responsabileId: id del responsabile (serve per costruire la rotta di edit)
 */
export default function RepartoCard({ reparto, responsabileId }) {
    const isInactive = reparto.stato === 'INATTIVO';

    return (
        // Contenitore principale della card con stile Tailwind:
        // Se inattivo visualizza stile "disabilitato"
        <div className={`rounded-xl p-6 shadow-sm border transition-shadow ${isInactive
            ? 'bg-gray-100 border-gray-200'//stile se reparto inattivo
            : 'bg-white border-gray-100 hover:shadow-md'//stile se reparto attivo
            }`}>

            {/* Header: titolo reparto + bottoni azione */}
            <div className="flex items-center justify-between mb-4">
                {/* Nome reparto */}
                <h3 className={`text-xl font-bold ${isInactive ? 'text-gray-500' : 'text-gray-900'}`}>
                    {reparto.nome} {isInactive && <span className="text-xs font-normal text-red-500 ml-2">(Sospeso)</span>}
                </h3>

                {/* Azioni: Modifica (Link) + Toggle Status */}
                <div className="flex gap-2">

                    {/* LINK "Modifica":ha uno stile leggermente diverso se il reparto è inattivo, ma è comunque possibile modificarne il personale minimo per fascia oraria*/}
                    <Link
                        href={`/dashboard/responsabile/${responsabileId}/reparti/${reparto.idReparto}/edit`}
                        className={`p-2 rounded-md transition-colors ${isInactive
                            ? 'text-gray-400 hover:bg-gray-200 hover:text-gray-600'
                            : 'text-gray-500 hover:bg-gray-100 hover:text-blue-600'
                            }`}
                        title="Modifica"
                    >
                        {/* Icona matita */}
                        <PencilIcon className="w-5 h-5" />
                    </Link>

                    {/* Bottone "Toggle Status" */}
                    <ToggleDepartmentButton
                        id={reparto.idReparto}
                        responsabileId={responsabileId}
                        status={reparto.stato}
                    />
                </div>
            </div>

            {/* Corpo card: dettagli reparto (qui solo orario) */}
            <div className="space-y-3">
                <div className="flex items-start gap-3">
                    {/* Icona orologio */}
                    <ClockIcon className={`w-5 h-5 mt-0.5 ${isInactive ? 'text-gray-400' : 'text-gray-400'}`} />

                    <div>
                        {/* Label */}
                        <p className={`text-sm font-medium ${isInactive ? 'text-gray-500' : 'text-gray-700'}`}>Orario Apertura</p>

                        {/* Orario: se oraApertura/oraChiusura è null/undefined, mostra "N/D" */}
                        <p className={`text-sm ${isInactive ? 'text-gray-500' : 'text-gray-600'}`}>
                            {reparto.oraApertura || "N/D"} - {reparto.oraChiusura || "N/D"}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

