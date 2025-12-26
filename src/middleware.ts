import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifyToken } from './lib/auth';

const publicPaths = [
    '/',
    '/login',
    '/signup',
    '/api/auth/login',
    '/api/auth/signup',
];

const isPublicPath = (path: string) => {
    return publicPaths.some((publicPath) => {
        if (publicPath === path) return true;
        if (publicPath.endsWith('/*')) {
            return path.startsWith(publicPath.slice(0, -2));
        }
        return false;
    });
};

export async function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl;

    // Allow public paths
    if (isPublicPath(pathname)) {
        return NextResponse.next();
    }

    // Check for auth token
    const token = request.cookies.get('auth-token')?.value;

    if (!token) {
        // Redirect to login for page requests
        if (!pathname.startsWith('/api/')) {
            return NextResponse.redirect(new URL('/login', request.url));
        }
        // Return 401 for API requests
        return NextResponse.json(
            { success: false, error: 'Unauthorized' },
            { status: 401 }
        );
    }

    // Verify token
    const payload = await verifyToken(token);

    if (!payload) {
        // Clear invalid token
        const response = pathname.startsWith('/api/')
            ? NextResponse.json(
                { success: false, error: 'Invalid token' },
                { status: 401 }
            )
            : NextResponse.redirect(new URL('/login', request.url));

        response.cookies.delete('auth-token');
        return response;
    }

    // Add user info to headers for API routes
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-user-id', payload.userId);
    requestHeaders.set('x-user-email', payload.email);
    requestHeaders.set('x-user-username', payload.username);

    return NextResponse.next({
        request: {
            headers: requestHeaders,
        },
    });
}

export const config = {
    matcher: [
        /*
         * Match all paths except:
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - favicon.ico (favicon file)
         * - public folder
         */
        '/((?!_next/static|_next/image|favicon.ico|.*\\..*|public).*)',
    ],
};
