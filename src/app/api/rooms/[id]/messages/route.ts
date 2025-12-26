import { NextRequest, NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import { paginationSchema } from '@/lib/validations';
import { createChildLogger } from '@/lib/logger';
import { Message, MessageWithUser, RoomMember, ApiResponse, PaginatedResponse } from '@/types';

const logger = createChildLogger('api/rooms/[id]/messages');

interface MessagesParams {
    params: Promise<{ id: string }>;
}

// GET /api/rooms/[id]/messages - Get room messages with pagination
export async function GET(request: NextRequest, { params }: MessagesParams) {
    try {
        const { id: roomId } = await params;
        const userId = request.headers.get('x-user-id');

        if (!userId) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        // Check membership or if room is public
        const membership = await queryOne<RoomMember>(
            'SELECT * FROM room_members WHERE room_id = $1 AND user_id = $2',
            [roomId, userId]
        );

        if (!membership) {
            // Check if room is public
            const room = await queryOne<{ isPrivate: boolean }>(
                'SELECT is_private FROM rooms WHERE id = $1',
                [roomId]
            );

            if (!room || room.isPrivate) {
                return NextResponse.json<ApiResponse>(
                    { success: false, error: 'Not a member of this room' },
                    { status: 403 }
                );
            }
        }

        // Parse pagination params
        const searchParams = Object.fromEntries(request.nextUrl.searchParams);
        const validationResult = paginationSchema.safeParse(searchParams);

        if (!validationResult.success) {
            return NextResponse.json<ApiResponse>(
                { success: false, error: validationResult.error.issues[0].message },
                { status: 400 }
            );
        }

        const { limit, cursor } = validationResult.data;

        // Build query with cursor-based pagination
        let queryText = `
      SELECT m.*, 
        json_build_object(
          'id', u.id,
          'username', u.username,
          'avatarUrl', u.avatar_url,
          'status', u.status
        ) as user
      FROM messages m
      LEFT JOIN users u ON m.user_id = u.id
      WHERE m.room_id = $1
    `;
        const queryParams: unknown[] = [roomId];

        if (cursor) {
            queryText += ` AND m.created_at < (SELECT created_at FROM messages WHERE id = $2)`;
            queryParams.push(cursor);
        }

        queryText += ` ORDER BY m.created_at DESC LIMIT $${queryParams.length + 1}`;
        queryParams.push(limit + 1); // Fetch one extra to check if there are more

        const messages = await query<MessageWithUser>(queryText, queryParams);

        // Check if there are more messages
        const hasMore = messages.length > limit;
        if (hasMore) {
            messages.pop(); // Remove the extra message
        }

        const nextCursor = hasMore ? messages[messages.length - 1].id : null;

        return NextResponse.json<ApiResponse<PaginatedResponse<MessageWithUser>>>({
            success: true,
            data: {
                items: messages,
                nextCursor,
                hasMore,
            },
        });
    } catch (error) {
        logger.error({ error }, 'Failed to get messages');
        return NextResponse.json<ApiResponse>(
            { success: false, error: 'Internal server error' },
            { status: 500 }
        );
    }
}
