import { ClockIcon, PencilIcon, TrashIcon } from '@heroicons/react/24/outline';

export default function RepartoCard({ reparto }) {
    return (
        <div className="rounded-xl bg-white p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-gray-900">{reparto.nome}</h3>
                <div className="flex gap-2">
                    <button className="p-2 rounded-md hover:bg-gray-100 text-gray-500 hover:text-blue-600 transition-colors" title="Modifica">
                        <PencilIcon className="w-5 h-5" />
                    </button>
                    <button className="p-2 rounded-md hover:bg-gray-100 text-gray-500 hover:text-red-600 transition-colors" title="Elimina">
                        <TrashIcon className="w-5 h-5" />
                    </button>
                </div>
            </div>

            <div className="space-y-3">
                <div className="flex items-start gap-3">
                    <ClockIcon className="w-5 h-5 text-gray-400 mt-0.5" />
                    <div>
                        <p className="text-sm font-medium text-gray-700">Orario Apertura</p>
                        <p className="text-sm text-gray-600">
                            {reparto.oraApertura || "N/D"} - {reparto.oraChiusura || "N/D"}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
