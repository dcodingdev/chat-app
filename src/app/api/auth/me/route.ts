import { NextRequest, NextResponse } from 'next/server';
import { queryOne } from '@/lib/db';
import { createChildLogger } from '@/lib/logger';
import { User, ApiResponse, AuthUser } from '@/types';

const logger = createChildLogger('api/auth/me');

export async function GET(request: NextRequest) {
    try {
        const userId = request.headers.get('x-user-id');

        if (!userId) {
            return NextResponse.json<ApiResponse>(
                {
                    success: false,
                    error: 'Unauthorized',
                },
                { status: 401 }
            );
        }

        const user = await queryOne<User>(
            'SELECT id, username, email, avatar_url, status, created_at FROM users WHERE id = $1',
            [userId]
        );

        if (!user) {
            return NextResponse.json<ApiResponse>(
                {
                    success: false,
                    error: 'User not found',
                },
                { status: 404 }
            );
        }

        logger.debug({ userId }, 'User info retrieved');

        return NextResponse.json<ApiResponse<AuthUser>>(
            {
                success: true,
                data: {
                    id: user.id,
                    email: user.email,
                    username: user.username,
                },
            },
            { status: 200 }
        );
    } catch (error) {
        logger.error({ error }, 'Failed to get user info');
        return NextResponse.json<ApiResponse>(
            {
                success: false,
                error: 'Internal server error',
            },
            { status: 500 }
        );
    }
}
