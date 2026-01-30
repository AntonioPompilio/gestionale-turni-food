import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';//importo la funzione cookies per gestire i cookie

const secretKey = process.env.SESSION_SECRET;
if (!secretKey) throw new Error('SESSION_SECRET environment variable is not set.');
const key = new TextEncoder().encode(secretKey);

//funzione per criptare la sessione
export async function encrypt(payload) {
    return new SignJWT(payload)
        .setProtectedHeader({ alg: 'HS256' })
        .setIssuedAt()
        .setExpirationTime('2h')
        .sign(key);
}

//funzione per decriptare la sessione
export async function decrypt(session) {
    try {
        const { payload } = await jwtVerify(session, key, {
            algorithms: ['HS256'],
        });
        return payload;
    } catch (error) {
        return null;
    }
}

//funzione per creare la sessione
export async function createSession(userId, role, nome) {
    const expires = new Date(Date.now() + 2 * 60 * 60 * 1000); //la sessione dura 2 ore 
    const session = await encrypt({ userId, role, nome, expires });

    const cookieStore = await cookies();
    cookieStore.set('session', session, {
        httpOnly: true,
        secure: true,
        expires,
        sameSite: 'lax',
        path: '/',
    });
}
//funzione per verificare la sessione
export async function verifySession() {
    const cookieStore = await cookies();
    const session = cookieStore.get('session')?.value;
    const sessionPayload = await decrypt(session);

    if (!sessionPayload?.userId) {
        return null;
    }

    return { isAuth: true, userId: sessionPayload.userId, role: sessionPayload.role, nome: sessionPayload.nome };
}
//funzione per eliminare la sessione
export async function deleteSession() {
    const cookieStore = await cookies();
    cookieStore.delete('session');
}
