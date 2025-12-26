import { SignJWT, jwtVerify, JWTPayload } from 'jose';
import bcrypt from 'bcryptjs';
import { createChildLogger } from '../logger';

const logger = createChildLogger('auth');

const getJwtSecret = () => {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error('JWT_SECRET environment variable is not set');
    }
    return new TextEncoder().encode(secret);
};

const getJwtExpiresIn = () => {
    return process.env.JWT_EXPIRES_IN || '7d';
};

export interface TokenPayload extends JWTPayload {
    userId: string;
    email: string;
    username: string;
}

export async function hashPassword(password: string): Promise<string> {
    const saltRounds = 12;
    return bcrypt.hash(password, saltRounds);
}

export async function verifyPassword(
    password: string,
    hash: string
): Promise<boolean> {
    return bcrypt.compare(password, hash);
}

export async function generateToken(payload: {
    userId: string;
    email: string;
    username: string;
}): Promise<string> {
    try {
        const token = await new SignJWT(payload)
            .setProtectedHeader({ alg: 'HS256' })
            .setIssuedAt()
            .setExpirationTime(getJwtExpiresIn())
            .sign(getJwtSecret());

        logger.debug({ userId: payload.userId }, 'Token generated');
        return token;
    } catch (error) {
        logger.error({ error }, 'Failed to generate token');
        throw error;
    }
}

export async function verifyToken(token: string): Promise<TokenPayload | null> {
    try {
        const { payload } = await jwtVerify(token, getJwtSecret());
        return payload as TokenPayload;
    } catch (error) {
        logger.debug({ error }, 'Token verification failed');
        return null;
    }
}

export function extractTokenFromHeader(
    authHeader: string | null
): string | null {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return null;
    }
    return authHeader.substring(7);
}

export function extractTokenFromCookie(
    cookieHeader: string | null
): string | null {
    if (!cookieHeader) return null;

    const cookies = cookieHeader.split(';').reduce((acc, cookie) => {
        const [key, value] = cookie.trim().split('=');
        acc[key] = value;
        return acc;
    }, {} as Record<string, string>);

    return cookies['auth-token'] || null;
}
