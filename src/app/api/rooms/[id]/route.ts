import { NextRequest, NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import { createChildLogger } from '@/lib/logger';
import { Room, RoomMember, UserPublic, ApiResponse } from '@/types';

const logger = createChildLogger('api/rooms/[id]');

interface RoomDetailParams {
    params: Promise<{ id: string }>;
}

// GET /api/rooms/[id] - Get room details
export async function GET(request: NextRequest, { params }: RoomDetailParams) {
    try {
        const { id: roomId } = await params;
        const userId = request.headers.get('x-user-id');

        if (!userId) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        // Check if user is a member
        const membership = await queryOne<RoomMember>(
            'SELECT * FROM room_members WHERE room_id = $1 AND user_id = $2',
            [roomId, userId]
        );

        if (!membership) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: 'Not a member of this room' },
                { status: 403 }
            );
        }

        const room = await queryOne<Room>(
            'SELECT * FROM rooms WHERE id = $1',
            [roomId]
        );

        if (!room) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: 'Room not found' },
                { status: 404 }
            );
        }

        return NextResponse.json<ApiResponse<Room>>({
            success: true,
            data: room,
        });
    } catch (error) {
        logger.error({ error }, 'Failed to get room');
        return NextResponse.json<ApiResponse>(
            { success: false, error: 'Internal server error' },
            { status: 500 }
        );
    }
}

// DELETE /api/rooms/[id] - Delete room (admin only)
export async function DELETE(request: NextRequest, { params }: RoomDetailParams) {
    try {
        const { id: roomId } = await params;
        const userId = request.headers.get('x-user-id');

        if (!userId) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        // Check if user is admin
        const membership = await queryOne<RoomMember>(
            "SELECT * FROM room_members WHERE room_id = $1 AND user_id = $2 AND role = 'admin'",
            [roomId, userId]
        );

        if (!membership) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: 'Only admins can delete rooms' },
                { status: 403 }
            );
        }

        await queryOne('DELETE FROM rooms WHERE id = $1', [roomId]);

        logger.info({ roomId, userId }, 'Room deleted');

        return NextResponse.json<ApiResponse>({
            success: true,
            message: 'Room deleted successfully',
        });
    } catch (error) {
        logger.error({ error }, 'Failed to delete room');
        return NextResponse.json<ApiResponse>(
            { success: false, error: 'Internal server error' },
            { status: 500 }
        );
    }
}
