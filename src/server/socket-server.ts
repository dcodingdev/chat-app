import { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { getRedisClient, getRedisSubscriber, setUserOnline, setUserOffline, setUserTyping, clearUserTyping } from '@/lib/redis';
import { query, queryOne, execute } from '@/lib/db';
import { publishMessageCreated, publishNotification } from '@/lib/events';
import { verifyToken } from '@/lib/auth';
import { createChildLogger } from '@/lib/logger';
import type { TypedServer, TypedSocket, MessageWithUserSocket } from '@/types/socket';
import type { Message, UserPublic } from '@/types';

const logger = createChildLogger('socket-server');

export function createSocketServer(httpServer: HttpServer): TypedServer {
    const io: TypedServer = new Server(httpServer, {
        cors: {
            origin: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
            methods: ['GET', 'POST'],
            credentials: true,
        },
        transports: ['websocket', 'polling'],
    });

    // Setup Redis adapter for scaling
    const pubClient = getRedisClient();
    const subClient = getRedisSubscriber();
    io.adapter(createAdapter(pubClient, subClient));

    // Authentication middleware
    io.use(async (socket: TypedSocket, next) => {
        try {
            let token = socket.handshake.auth.token as string;

            // If no auth token, check cookies
            if (!token && socket.handshake.headers.cookie) {
                const cookies = socket.handshake.headers.cookie.split(';');
                const authCookie = cookies.find(c => c.trim().startsWith('auth-token='));
                if (authCookie) {
                    token = authCookie.split('=')[1];
                }
            }

            if (!token) {
                return next(new Error('Authentication required'));
            }

            const payload = await verifyToken(token);

            if (!payload) {
                return next(new Error('Invalid token'));
            }

            socket.data.userId = payload.userId;
            socket.data.username = payload.username;
            socket.data.email = payload.email;

            next();
        } catch (error) {
            logger.error({ error }, 'Socket authentication failed');
            next(new Error('Authentication failed'));
        }
    });

    io.on('connection', async (socket: TypedSocket) => {
        const { userId, username } = socket.data;

        logger.info({ userId, socketId: socket.id }, 'User connected');

        // Set user online
        await setUserOnline(userId);
        await queryOne("UPDATE users SET status = 'online' WHERE id = $1", [userId]);

        // Join a personal room for targeted events like notifications
        socket.join(`user:${userId}`);

        // Broadcast online status
        socket.broadcast.emit('user:online', { userId });

        // Join room
        socket.on('room:join', async (roomId: string) => {
            try {
                // Verify membership
                const membership = await queryOne(
                    'SELECT * FROM room_members WHERE room_id = $1 AND user_id = $2',
                    [roomId, userId]
                );

                if (!membership) {
                    // Check if room is public
                    const room = await queryOne<{ isPrivate: boolean }>(
                        'SELECT is_private FROM rooms WHERE id = $1',
                        [roomId]
                    );

                    if (room && !room.isPrivate) {
                        // Auto-join public room
                        await queryOne(
                            "INSERT INTO room_members (room_id, user_id, role) VALUES ($1, $2, 'member')",
                            [roomId, userId]
                        );
                        // Notify that user joined globally (optional, or just handle via socket room event)
                    } else {
                        socket.emit('error', { message: 'Not a member of this room' });
                        return;
                    }
                }

                socket.join(roomId);

                const user: UserPublic = {
                    id: userId,
                    username,
                    avatarUrl: null,
                    status: 'online',
                };

                socket.to(roomId).emit('room:joined', { roomId, user });

                logger.debug({ userId, roomId }, 'User joined room');
            } catch (error) {
                logger.error({ error, roomId }, 'Failed to join room');
                socket.emit('error', { message: 'Failed to join room' });
            }
        });

        // Leave room
        socket.on('room:leave', (roomId: string) => {
            socket.leave(roomId);
            socket.to(roomId).emit('room:left', { roomId, userId });
            logger.debug({ userId, roomId }, 'User left room');
        });

        // Send message
        socket.on('message:send', async (data) => {
            try {
                const { roomId, content, messageType = 'text' } = data;

                // Verify membership
                let membership = await queryOne(
                    'SELECT * FROM room_members WHERE room_id = $1 AND user_id = $2',
                    [roomId, userId]
                );

                if (!membership) {
                    // Check if public and auto-join
                    const room = await queryOne<{ isPrivate: boolean }>(
                        'SELECT is_private FROM rooms WHERE id = $1',
                        [roomId]
                    );

                    if (room && !room.isPrivate) {
                        await execute(
                            "INSERT INTO room_members (room_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING",
                            [roomId, userId]
                        );
                        // Re-fetch membership (or just proceed assuming it exists)
                        membership = { roomId, userId, role: 'member', joinedAt: new Date() }; // Mock or fetch
                    } else {
                        socket.emit('error', { message: 'Not a member of this room' });
                        return;
                    }
                }

                // Insert message
                const [message] = await query<Message>(
                    `INSERT INTO messages (room_id, user_id, content, message_type)
           VALUES ($1, $2, $3, $4)
           RETURNING *`,
                    [roomId, userId, content, messageType]
                );

                const messageWithUser: MessageWithUserSocket = {
                    id: message.id,
                    roomId: message.roomId,
                    content: message.content,
                    messageType: message.messageType,
                    createdAt: message.createdAt.toISOString(),
                    user: {
                        id: userId,
                        username,
                        avatarUrl: null,
                        status: 'online',
                    },
                };

                // Broadcast to room
                io.to(roomId).emit('message:new', messageWithUser);

                // Publish to RabbitMQ for async processing (Fire and Forget)
                try {
                    await publishMessageCreated({
                        messageId: message.id,
                        roomId,
                        userId,
                        content,
                        messageType,
                        createdAt: message.createdAt.toISOString(),
                    });

                    // Trigger notifications for other room members
                    const members = await query<{ userId: string }>(
                        'SELECT user_id FROM room_members WHERE room_id = $1 AND user_id != $2',
                        [roomId, userId]
                    );

                    const room = await queryOne<{ name: string }>('SELECT name FROM rooms WHERE id = $1', [roomId]);

                    for (const member of members) {
                        await publishNotification({
                            type: 'new_message',
                            userId: member.userId,
                            title: `New message in ${room?.name || 'room'}`,
                            body: `${username}: ${content.substring(0, 50)}${content.length > 50 ? '...' : ''}`,
                            data: { roomId, messageId: message.id }
                        });
                    }
                } catch (eventError) {
                    logger.error({ error: eventError }, 'Failed to publish events');
                }

                // Clear typing indicator
                await clearUserTyping(roomId, userId);

                logger.debug({ messageId: message.id, roomId }, 'Message sent');
            } catch (error) {
                logger.error({ error }, 'Failed to send message');
                socket.emit('error', { message: 'Failed to send message' });
            }
        });

        // Typing indicators
        socket.on('typing:start', async (roomId: string) => {
            await setUserTyping(roomId, userId);
            socket.to(roomId).emit('user:typing', {
                roomId,
                user: { id: userId, username, avatarUrl: null, status: 'online' },
            });
        });

        socket.on('typing:stop', async (roomId: string) => {
            await clearUserTyping(roomId, userId);
            socket.to(roomId).emit('user:stopped-typing', { roomId, userId });
        });

        // Disconnect
        socket.on('disconnect', async () => {
            await setUserOffline(userId);
            await queryOne("UPDATE users SET status = 'offline' WHERE id = $1", [userId]);

            socket.broadcast.emit('user:offline', { userId });

            logger.info({ userId, socketId: socket.id }, 'User disconnected');
        });
    });

    logger.info('Socket.IO server initialized');

    return io;
}

export default createSocketServer;
