import { NextRequest, NextResponse } from 'next/server';
import { queryOne } from '@/lib/db';
import { verifyPassword, generateToken } from '@/lib/auth';
import { loginSchema } from '@/lib/validations';
import { setUserOnline } from '@/lib/redis';
import { createChildLogger } from '@/lib/logger';
import { User, ApiResponse, AuthResponse } from '@/types';

const logger = createChildLogger('api/auth/login');

interface UserWithPassword extends User {
    passwordHash: string;
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();

        // Validate input
        const validationResult = loginSchema.safeParse(body);
        if (!validationResult.success) {
            return NextResponse.json<ApiResponse>(
                {
                    success: false,
                    error: validationResult.error.issues[0].message,
                },
                { status: 400 }
            );
        }

        const { email, password } = validationResult.data;

        // Find user
        const user = await queryOne<UserWithPassword>(
            'SELECT id, username, email, password_hash, avatar_url, status FROM users WHERE email = $1',
            [email]
        );

        if (!user) {
            return NextResponse.json<ApiResponse>(
                {
                    success: false,
                    error: 'Invalid email or password',
                },
                { status: 401 }
            );
        }

        // Verify password
        const isValid = await verifyPassword(password, user.passwordHash);
        if (!isValid) {
            return NextResponse.json<ApiResponse>(
                {
                    success: false,
                    error: 'Invalid email or password',
                },
                { status: 401 }
            );
        }

        // Generate JWT token
        const token = await generateToken({
            userId: user.id,
            email: user.email,
            username: user.username,
        });

        // Set user as online in Redis
        await setUserOnline(user.id);

        // Update user status in database
        await queryOne(
            "UPDATE users SET status = 'online' WHERE id = $1",
            [user.id]
        );

        logger.info({ userId: user.id }, 'User logged in successfully');

        // Set auth cookie
        const response = NextResponse.json<ApiResponse<AuthResponse>>(
            {
                success: true,
                data: {
                    user: {
                        id: user.id,
                        email: user.email,
                        username: user.username,
                    },
                    token,
                },
                message: 'Login successful',
            },
            { status: 200 }
        );

        response.cookies.set('auth-token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 60 * 60 * 24 * 7, // 7 days
            path: '/',
        });

        return response;
    } catch (error) {
        logger.error({ error }, 'Login failed');
        return NextResponse.json<ApiResponse>(
            {
                success: false,
                error: 'Internal server error',
            },
            { status: 500 }
        );
    }
}
