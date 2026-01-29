'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';


export default function NavLinks({ userId }) {
    const pathname = usePathname();

    const links = [
        { name: 'Turni', href: `/dashboard/responsabile/${userId}` },
        {
            name: 'Reparti',
            href: `/dashboard/responsabile/${userId}/reparti`,
        },
        { name: 'Dipendenti', href: `/dashboard/responsabile/${userId}/dipendenti` },
    ];

    return (
        <>
            {links.map((link) => {
                return (
                    <Link
                        key={link.name}
                        href={link.href}
                        className={`flex h-[48px] grow items-center justify-center gap-2 rounded-md bg-gray-50 p-3 text-sm font-medium hover:bg-sky-100 hover:text-blue-600 md:flex-none md:justify-start md:p-2 md:px-3 ${pathname === link.href ? 'bg-sky-100 text-blue-600' : ''
                            }`}
                    >
                        <p className="block">{link.name}</p>
                    </Link>
                );
            })}
        </>
    );
}
