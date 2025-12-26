import { consumeQueue, QUEUES } from '@/lib/rabbitmq';
import { query, execute } from '@/lib/db';
import { createChildLogger } from '@/lib/logger';
import type { TypedServer } from '@/types/socket';

const logger = createChildLogger('notification-consumer');

export async function startNotificationConsumer(io: TypedServer) {
    logger.info('Starting notification consumer...');

    try {
        await consumeQueue(QUEUES.CHAT_NOTIFICATION, async (msg) => {
            const content = JSON.parse(msg.content.toString());
            const { data: notification } = content;

            logger.debug({ notification }, 'Processing notification event');

            // 1. Persist to database
            const [persistedNotification] = await query<any>(
                `INSERT INTO notifications (user_id, type, title, body, data)
                 VALUES ($1, $2, $3, $4, $5)
                 RETURNING *`,
                [
                    notification.userId,
                    notification.type,
                    notification.title,
                    notification.body,
                    JSON.stringify(notification.data || {}),
                ]
            );

            // 2. Push real-time notification via Socket.IO
            // We emit to the user's specific "room" (Socket.IO room named by userId)
            // Note: Each socket joins a room named by their userId on connection (need to add this logic)
            io.to(`user:${notification.userId}`).emit('notification:new', persistedNotification);

            logger.info(
                { notificationId: persistedNotification.id, userId: notification.userId },
                'Notification processed and pushed'
            );
        });
    } catch (error) {
        logger.error({ error }, 'Failed to start notification consumer');
        throw error;
    }
}
