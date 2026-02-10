import { NextResponse } from 'next/server';//per permettere il reindirizzamento
import { decrypt } from './app/lib/session';//per permettere la decrittazione del cookie

export async function middleware(request) {
    const path = request.nextUrl.pathname;//ricava il path della pagina , si poteva anche usePathName()

    // definisce quali sono le root protette e quali sono le root publiche
    const isProtectedRoute = path.startsWith('/dashboard');
    const isPublicRoute = path === '/';

    // ricava i dati del cookie, cioè i dati della sessione
    const cookie = request.cookies.get('session')?.value;
    const session = await decrypt(cookie);

    // se si sta accedendo a una root protetta e non c'è sessione, si reindirizza alla pagina di login
    if (isProtectedRoute && !session?.userId) {
        return NextResponse.redirect(new URL('/', request.nextUrl));
    }

    // se si sta accedendo a una root pubblica e c'è sessione, si reindirizza alla pagina di dashboard
    if (isPublicRoute && session?.userId) {
        if (session.role === 'RESPONSABILE') {
            return NextResponse.redirect(new URL(`/dashboard/responsabile/${session.userId}`, request.nextUrl));
        } else {
            return NextResponse.redirect(new URL(`/dashboard/dipendente/${session.userId}`, request.nextUrl));
        }
    }

    // se si sta accedendo a una root protetta e non c'è sessione, si reindirizza alla pagina di login
    if (
        path.startsWith('/dashboard/responsabile') &&
        session?.role === 'DIPENDENTE'
    ) {
        return NextResponse.redirect(
            new URL(`/dashboard/dipendente/${session.userId}`, request.nextUrl)
        );
    }


    // se si sta accedendo a una root protetta e non c'è sessione, si reindirizza alla pagina di login
    if (path.startsWith('/dashboard/dipendente') && session?.role !== 'DIPENDENTE') {
        if (session?.role === 'RESPONSABILE') {
            return NextResponse.redirect(new URL(`/dashboard/responsabile/${session?.userId}`, request.nextUrl));
        }
    }

    return NextResponse.next();//per permettere il passaggio alla pagina richiesta
}

// per permettere il middleware a tutte le pagine, tranne quelle indicate tra virgolette
export const config = {
    matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
