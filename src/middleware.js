import { NextResponse } from 'next/server';
import { decrypt } from './app/lib/session';

export async function middleware(request) {
    const path = request.nextUrl.pathname;

    // Define protected routes
    const isProtectedRoute = path.startsWith('/dashboard');
    const isPublicRoute = path === '/';

    // Get session from cookie
    const cookie = request.cookies.get('session')?.value;
    const session = await decrypt(cookie);

    // 1. Redirect to / if accessing protected route without session
    if (isProtectedRoute && !session?.userId) {
        return NextResponse.redirect(new URL('/', request.nextUrl));
    }

    // 2. Redirect to dashboard if accessing public route (login) with valid session
    if (isPublicRoute && session?.userId) {
        if (session.role === 'RESPONSABILE') {
            return NextResponse.redirect(new URL(`/dashboard/responsabile/${session.userId}`, request.nextUrl));
        } else {
            return NextResponse.redirect(new URL(`/dashboard/dipendente/${session.userId}`, request.nextUrl));
        }
    }

    // 3. Role-based access control
    if (path.startsWith('/dashboard/responsabile') && session?.role !== 'RESPONSABILE') {
        return NextResponse.redirect(new URL(`/dashboard/dipendente/${session?.userId}`, request.nextUrl));
    }

    if (path.startsWith('/dashboard/dipendente') && session?.role !== 'DIPENDENTE') {
        if (session?.role === 'RESPONSABILE') {
            return NextResponse.redirect(new URL(`/dashboard/responsabile/${session?.userId}`, request.nextUrl));
        }
    }

    return NextResponse.next();
}

// Configure middleware to match specific paths
export const config = {
    matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
