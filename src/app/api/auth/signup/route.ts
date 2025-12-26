import { NextRequest, NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import { hashPassword, generateToken } from '@/lib/auth';
import { signupSchema } from '@/lib/validations';
import { publishUserRegistered } from '@/lib/events';
import { createChildLogger } from '@/lib/logger';
import { User, ApiResponse, AuthResponse } from '@/types';

const logger = createChildLogger('api/auth/signup');

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();

        // Validate input
        const validationResult = signupSchema.safeParse(body);
        if (!validationResult.success) {
            return NextResponse.json<ApiResponse>(
                {
                    success: false,
                    error: validationResult.error.issues[0].message,
                },
                { status: 400 }
            );
        }

        const { username, email, password } = validationResult.data;

        // Check if user already exists
        const existingUser = await queryOne<User>(
            'SELECT id FROM users WHERE email = $1 OR username = $2',
            [email, username]
        );

        if (existingUser) {
            return NextResponse.json<ApiResponse>(
                {
                    success: false,
                    error: 'User with this email or username already exists',
                },
                { status: 409 }
            );
        }

        // Hash password
        const passwordHash = await hashPassword(password);

        // Create user
        const [newUser] = await query<User>(
            `INSERT INTO users (username, email, password_hash) 
       VALUES ($1, $2, $3) 
       RETURNING id, username, email, avatar_url, status, created_at`,
            [username, email, passwordHash]
        );

        // Generate JWT token
        const token = await generateToken({
            userId: newUser.id,
            email: newUser.email,
            username: newUser.username,
        });

        // Publish user registered event for async processing
        try {
            await publishUserRegistered({
                userId: newUser.id,
                email: newUser.email,
                username: newUser.username,
            });
        } catch (eventError) {
            // Don't fail the request if event publishing fails
            logger.error({ error: eventError }, 'Failed to publish user.registered event');
        }

        logger.info({ userId: newUser.id }, 'User registered successfully');

        // Set auth cookie
        const response = NextResponse.json<ApiResponse<AuthResponse>>(
            {
                success: true,
                data: {
                    user: {
                        id: newUser.id,
                        email: newUser.email,
                        username: newUser.username,
                    },
                    token,
                },
                message: 'Registration successful',
            },
            { status: 201 }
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
        logger.error({ error }, 'Signup failed');
        return NextResponse.json<ApiResponse>(
            {
                success: false,
                error: 'Internal server error',
            },
            { status: 500 }
        );
    }
}
