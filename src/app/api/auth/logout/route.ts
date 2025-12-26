import { NextRequest, NextResponse } from 'next/server';
import { queryOne } from '@/lib/db';
import { setUserOffline } from '@/lib/redis';
import { createChildLogger } from '@/lib/logger';
import { ApiResponse } from '@/types';

const logger = createChildLogger('api/auth/logout');

export async function POST(request: NextRequest) {
    try {
        const userId = request.headers.get('x-user-id');

        if (userId) {
            // Set user as offline in Redis
            await setUserOffline(userId);

            // Update user status in database
            await queryOne(
                "UPDATE users SET status = 'offline' WHERE id = $1",
                [userId]
            );

            logger.info({ userId }, 'User logged out successfully');
        }

        // Clear auth cookie
        const response = NextResponse.json<ApiResponse>(
            {
                success: true,
                message: 'Logout successful',
            },
            { status: 200 }
        );

        response.cookies.delete('auth-token');

        return response;
    } catch (error) {
        logger.error({ error }, 'Logout failed');
        return NextResponse.json<ApiResponse>(
            {
                success: false,
                error: 'Internal server error',
            },
            { status: 500 }
        );
    }
}
