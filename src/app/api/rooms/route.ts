import { NextRequest, NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import { createRoomSchema } from '@/lib/validations';
import { createChildLogger } from '@/lib/logger';
import { Room, RoomWithMemberCount, ApiResponse } from '@/types';

const logger = createChildLogger('api/rooms');

// GET /api/rooms - List all rooms the user is a member of
export async function GET(request: NextRequest) {
    try {
        const userId = request.headers.get('x-user-id');

        if (!userId) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        const rooms = await query<RoomWithMemberCount>(
            `SELECT DISTINCT r.*, 
        (SELECT COUNT(*) FROM room_members WHERE room_id = r.id) as member_count
       FROM rooms r
       LEFT JOIN room_members rm ON r.id = rm.room_id AND rm.user_id = $1
       WHERE r.is_private = false OR rm.user_id = $1
       ORDER BY r.created_at DESC`,
            [userId]
        );

        return NextResponse.json<ApiResponse<RoomWithMemberCount[]>>({
            success: true,
            data: rooms,
        });
    } catch (error) {
        logger.error({ error }, 'Failed to list rooms');
        return NextResponse.json<ApiResponse>(
            { success: false, error: 'Internal server error' },
            { status: 500 }
        );
    }
}

// POST /api/rooms - Create a new room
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
        const validationResult = createRoomSchema.safeParse(body);

        if (!validationResult.success) {
            return NextResponse.json<ApiResponse>(
                {
                    success: false,
                    error: validationResult.error.issues[0].message,
                },
                { status: 400 }
            );
        }

        const { name, description, isPrivate } = validationResult.data;

        // Create room
        const [room] = await query<Room>(
            `INSERT INTO rooms (name, description, is_private, created_by)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
            [name, description || null, isPrivate, userId]
        );

        // Add creator as admin member
        await queryOne(
            `INSERT INTO room_members (room_id, user_id, role)
       VALUES ($1, $2, 'admin')`,
            [room.id, userId]
        );

        logger.info({ roomId: room.id, userId }, 'Room created');

        return NextResponse.json<ApiResponse<Room>>(
            {
                success: true,
                data: room,
                message: 'Room created successfully',
            },
            { status: 201 }
        );
    } catch (error) {
        logger.error({ error }, 'Failed to create room');
        return NextResponse.json<ApiResponse>(
            { success: false, error: 'Internal server error' },
            { status: 500 }
        );
    }
}
