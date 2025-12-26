import { publishEvent, EXCHANGES, ROUTING_KEYS } from '../rabbitmq';
import { createChildLogger } from '../logger';

const logger = createChildLogger('events');

export interface UserRegisteredEvent {
    [key: string]: unknown;
    userId: string;
    email: string;
    username: string;
}

export interface UserUpdatedEvent {
    [key: string]: unknown;
    userId: string;
    username?: string;
    avatarUrl?: string | null;
    status?: string;
}

export interface MessageCreatedEvent {
    [key: string]: unknown;
    messageId: string;
    roomId: string;
    userId: string;
    content: string;
    messageType: string;
    createdAt: string;
}

export interface NotificationEvent {
    [key: string]: unknown;
    type: 'new_message' | 'mention' | 'room_invite';
    userId: string;
    title: string;
    body: string;
    data: Record<string, unknown>;
}

// Auth events
export async function publishUserRegistered(
    data: UserRegisteredEvent
): Promise<void> {
    await publishEvent(EXCHANGES.AUTH, ROUTING_KEYS.USER_REGISTERED, {
        eventType: 'user.registered',
        timestamp: new Date().toISOString(),
        data,
    });
    logger.info({ userId: data.userId }, 'Published user.registered event');
}

export async function publishUserUpdated(
    data: UserUpdatedEvent
): Promise<void> {
    await publishEvent(EXCHANGES.AUTH, ROUTING_KEYS.USER_UPDATED, {
        eventType: 'user.updated',
        timestamp: new Date().toISOString(),
        data,
    });
    logger.info({ userId: data.userId }, 'Published user.updated event');
}

// Chat events
export async function publishMessageCreated(
    data: MessageCreatedEvent
): Promise<void> {
    await publishEvent(EXCHANGES.CHAT, ROUTING_KEYS.MESSAGE_CREATED, {
        eventType: 'message.created',
        timestamp: new Date().toISOString(),
        data,
    });
    logger.debug({ messageId: data.messageId }, 'Published message.created event');
}

export async function publishNotification(
    data: NotificationEvent
): Promise<void> {
    await publishEvent(EXCHANGES.CHAT, ROUTING_KEYS.NOTIFICATION, {
        eventType: 'notification',
        timestamp: new Date().toISOString(),
        data,
    });
    logger.debug({ userId: data.userId, type: data.type }, 'Published notification event');
}
