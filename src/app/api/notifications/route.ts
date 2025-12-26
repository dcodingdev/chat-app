import { NextRequest, NextResponse } from 'next/server';
import { query, execute } from '@/lib/db';
import { createChildLogger } from '@/lib/logger';
import { ApiResponse } from '@/types';

const logger = createChildLogger('api/notifications');

// GET /api/notifications - List user's notifications
export async function GET(request: NextRequest) {
    try {
        const userId = request.headers.get('x-user-id');

        if (!userId) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        const searchParams = request.nextUrl.searchParams;
        const limit = parseInt(searchParams.get('limit') || '50', 10);
        const offset = parseInt(searchParams.get('offset') || '0', 10);

        const notifications = await query<any>(
            `SELECT * FROM notifications 
             WHERE user_id = $1 
             ORDER BY created_at DESC 
             LIMIT $2 OFFSET $3`,
            [userId, limit, offset]
        );

        return NextResponse.json<ApiResponse>({
            success: true,
            data: notifications,
        });
    } catch (error) {
        logger.error({ error }, 'Failed to list notifications');
        return NextResponse.json<ApiResponse>(
            { success: false, error: 'Internal server error' },
            { status: 500 }
        );
    }
}

// POST /api/notifications - Mark all as read
export async function POST(request: NextRequest) {
    try {
        const userId = request.headers.get('x-user-id');

        if (!userId) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        const body = await request.json();
        const { ids } = body; // Optional specific IDs

        if (ids && Array.isArray(ids)) {
            await execute(
                `UPDATE notifications SET is_read = true WHERE user_id = $1 AND id = ANY($2)`,
                [userId, ids]
            );
        } else {
            await execute(
                `UPDATE notifications SET is_read = true WHERE user_id = $1`,
                [userId]
            );
        }

        return NextResponse.json<ApiResponse>({
            success: true,
            message: 'Notifications marked as read',
        });
    } catch (error) {
        logger.error({ error }, 'Failed to mark notifications as read');
        return NextResponse.json<ApiResponse>(
            { success: false, error: 'Internal server error' },
            { status: 500 }
        );
    }
}
