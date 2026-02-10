import { SignJWT, jwtVerify } from 'jose';//per la criptazione della sessione
import { cookies } from 'next/headers';//per la gestione dei cookie

const secretKey = process.env.SESSION_SECRET;//chiave della sessione presente in .env

if (!secretKey) throw new Error('SESSION_SECRET environment variable is not set.');
const key = new TextEncoder().encode(secretKey);//codifica la chiave in byte per usarla come chiave per criptare la sessione

//funzione per criptare la sessione, crea un token jwt firmato con la chiave
export async function encrypt(payload) {
    return new SignJWT(payload)
        .setProtectedHeader({ alg: 'HS256' })//algoritmo di crittografia
        .setIssuedAt()
        .setExpirationTime('2h')//la sessione dura 2 ore
        .sign(key);
}

//funzione per decriptare la sessione, verifica la sessione ogni volta che si accede a una route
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

//funzione per creare la sessione, aggiunge la sessione al cookie, che sarà il "braccialetto" d'entrata alle route per l'utente autenticato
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
//funzione per verificare la sessione, controlla se la sessione esiste e se è valida
export async function verifySession() {
    const cookieStore = await cookies();
    const session = cookieStore.get('session')?.value;
    const sessionPayload = await decrypt(session);

    if (!sessionPayload?.userId) {
        return null;
    }

    return { isAuth: true, userId: sessionPayload.userId, role: sessionPayload.role, nome: sessionPayload.nome };//le variabili di sessione
}
//funzione per eliminare la sessione, cioè per fare logout
export async function deleteSession() {
    const cookieStore = await cookies();
    cookieStore.delete('session');
}
