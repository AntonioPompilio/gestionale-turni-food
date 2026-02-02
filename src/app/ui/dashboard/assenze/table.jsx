
import { format } from 'date-fns';

export default function AbsenceTable({ requests, showActions = true }) {

    // Helper badge colore stato
    const getStatusBadge = (status) => {
        const styles = {
            'IN_ATTESA': 'bg-yellow-100 text-yellow-800 border-yellow-200',
            'APPROVATA': 'bg-green-100 text-green-800 border-green-200',
            'RIFIUTATA': 'bg-red-100 text-red-800 border-red-200'
        };
        const labels = {
            'IN_ATTESA': 'In Attesa',
            'APPROVATA': 'Approvata',
            'RIFIUTATA': 'Rifiutata'
        };
        const c = styles[status] || 'bg-gray-100 text-gray-800';
        return (
            <span className={`px-2 py-1 rounded-full text-xs font-semibold border ${c}`}>
                {labels[status] || status}
            </span>
        );
    };

    return (
        <div className="overflow-x-auto bg-white shadow-sm rounded-lg border border-gray-200">
            <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                    <tr>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Dipendente
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Periodo
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Stato
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Note
                        </th>
                        {showActions && (
                            <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Azioni
                            </th>
                        )}
                    </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                    {requests.length === 0 ? (
                        <tr>
                            <td colSpan={showActions ? "5" : "4"} className="px-6 py-4 text-center text-sm text-gray-500">
                                Nessuna richiesta trovata.
                            </td>
                        </tr>
                    ) : (
                        requests.map((req) => (
                            <tr key={req.idRichiesta} className="hover:bg-gray-50">
                                <td className="px-6 py-4 whitespace-nowrap">
                                    <div className="text-sm font-medium text-gray-900">
                                        {req.utente.nome} {req.utente.cognome}
                                    </div>
                                    <div className="text-sm text-gray-500">@{req.utente.username}</div>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                    <div>Dal: {format(new Date(req.dataInizio), 'dd/MM/yyyy')}</div>
                                    <div>Al: {format(new Date(req.dataFine), 'dd/MM/yyyy')}</div>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                    {getStatusBadge(req.stato)}
                                </td>
                                <td className="px-6 py-4 text-sm text-gray-500 max-w-xs truncate">
                                    {req.note || '-'}
                                </td>
                                {showActions && (
                                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                        <div className="flex justify-end gap-2">
                                            <button
                                                disabled
                                                className="px-3 py-1 bg-green-50 text-green-600 rounded hover:bg-green-100 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold border border-green-200"
                                            >
                                                Approva
                                            </button>
                                            <button
                                                disabled
                                                className="px-3 py-1 bg-red-50 text-red-600 rounded hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold border border-red-200"
                                            >
                                                Rifiuta
                                            </button>
                                        </div>
                                    </td>
                                )}
                            </tr>
                        ))
                    )}
                </tbody>
            </table>
        </div>
    );
}
