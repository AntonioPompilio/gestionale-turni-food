
'use client';

import { useSearchParams, usePathname, useRouter } from 'next/navigation';

export default function StatusFilter() {
    const searchParams = useSearchParams();
    const pathname = usePathname();
    const { replace } = useRouter();

    const currentFilter = searchParams.get('status') || 'Tutte';

    const handleFilterChange = (status) => {
        const params = new URLSearchParams(searchParams);
        if (status === 'Tutte') {
            params.delete('status');
        } else {
            params.set('status', status);
        }
        replace(`${pathname}?${params.toString()}`);
    };

    const filters = ['Tutte', 'IN_ATTESA', 'APPROVATA', 'RIFIUTATA'];

    return (
        <div className="flex gap-2 mb-4">
            {filters.map((status) => (
                <button
                    key={status}
                    onClick={() => handleFilterChange(status)}
                    className={`
                        px-4 py-2 text-sm font-medium rounded-md border
                        ${currentFilter === status
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                        }
                    `}
                >
                    {status === 'Tutte' ? 'Tutte' : status.replace('_', ' ')}
                </button>
            ))}
        </div>
    );
}
