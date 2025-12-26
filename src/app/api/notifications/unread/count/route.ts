import { NextRequest, NextResponse } from 'next/server';
import { queryOne } from '@/lib/db';
import { createChildLogger } from '@/lib/logger';
import { ApiResponse } from '@/types';

const logger = createChildLogger('api/notifications/unread/count');

export async function GET(request: NextRequest) {
    try {
        const userId = request.headers.get('x-user-id');

        if (!userId) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        const result = await queryOne<{ count: string }>(
            `SELECT COUNT(*) as count FROM notifications WHERE user_id = $1 AND is_read = false`,
            [userId]
        );

        return NextResponse.json<ApiResponse>({
            success: true,
            data: { count: parseInt(result?.count || '0', 10) },
        });
    } catch (error) {
        logger.error({ error }, 'Failed to get unread count');
        return NextResponse.json<ApiResponse>(
            { success: false, error: 'Internal server error' },
            { status: 500 }
        );
    }
}
