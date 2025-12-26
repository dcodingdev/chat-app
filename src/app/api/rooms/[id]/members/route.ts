import { NextRequest, NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import { createChildLogger } from '@/lib/logger';
import { RoomMember, UserPublic, ApiResponse } from '@/types';

const logger = createChildLogger('api/rooms/[id]/members');

interface MembersParams {
    params: Promise<{ id: string }>;
}

// GET /api/rooms/[id]/members - Get room members
export async function GET(request: NextRequest, { params }: MembersParams) {
    try {
        const { id: roomId } = await params;
        const userId = request.headers.get('x-user-id');

        if (!userId) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        // Check membership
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

        const members = await query<UserPublic & { role: string }>(
            `SELECT u.id, u.username, u.avatar_url, u.status, rm.role
       FROM users u
       INNER JOIN room_members rm ON u.id = rm.user_id
       WHERE rm.room_id = $1
       ORDER BY rm.joined_at`,
            [roomId]
        );

        return NextResponse.json<ApiResponse<typeof members>>({
            success: true,
            data: members,
        });
    } catch (error) {
        logger.error({ error }, 'Failed to get room members');
        return NextResponse.json<ApiResponse>(
            { success: false, error: 'Internal server error' },
            { status: 500 }
        );
    }
}

// POST /api/rooms/[id]/members - Join room
export async function POST(request: NextRequest, { params }: MembersParams) {
    try {
        const { id: roomId } = await params;
        const userId = request.headers.get('x-user-id');

        if (!userId) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        // Check if room exists and is not private
        const room = await queryOne<{ is_private: boolean }>(
            'SELECT is_private FROM rooms WHERE id = $1',
            [roomId]
        );

        if (!room) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: 'Room not found' },
                { status: 404 }
            );
        }

        if (room.is_private) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: 'Cannot join private room' },
                { status: 403 }
            );
        }

        // Check if already a member
        const existing = await queryOne<RoomMember>(
            'SELECT * FROM room_members WHERE room_id = $1 AND user_id = $2',
            [roomId, userId]
        );

        if (existing) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: 'Already a member of this room' },
                { status: 409 }
            );
        }

        // Add member
        await queryOne(
            `INSERT INTO room_members (room_id, user_id, role)
       VALUES ($1, $2, 'member')`,
            [roomId, userId]
        );

        logger.info({ roomId, userId }, 'User joined room');

        return NextResponse.json<ApiResponse>(
            {
                success: true,
                message: 'Joined room successfully',
            },
            { status: 201 }
        );
    } catch (error) {
        logger.error({ error }, 'Failed to join room');
        return NextResponse.json<ApiResponse>(
            { success: false, error: 'Internal server error' },
            { status: 500 }
        );
    }
}

// DELETE /api/rooms/[id]/members - Leave room
export async function DELETE(request: NextRequest, { params }: MembersParams) {
    try {
        const { id: roomId } = await params;
        const userId = request.headers.get('x-user-id');

        if (!userId) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        await queryOne(
            'DELETE FROM room_members WHERE room_id = $1 AND user_id = $2',
            [roomId, userId]
        );

        logger.info({ roomId, userId }, 'User left room');

        return NextResponse.json<ApiResponse>({
            success: true,
            message: 'Left room successfully',
        });
    } catch (error) {
        logger.error({ error }, 'Failed to leave room');
        return NextResponse.json<ApiResponse>(
            { success: false, error: 'Internal server error' },
            { status: 500 }
        );
    }
}
