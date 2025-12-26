/* eslint-disable @typescript-eslint/no-explicit-any */
import amqp from 'amqplib';
import { createChildLogger } from '../logger';

const logger = createChildLogger('rabbitmq');

let connection: any = null;
let channel: any = null;

const getRabbitMQUrl = () => {
    const url = process.env.RABBITMQ_URL;
    if (!url) {
        throw new Error('RABBITMQ_URL environment variable is not set');
    }
    return url;
};

// Exchange and queue definitions
export const EXCHANGES = {
    AUTH: 'auth.events',
    CHAT: 'chat.events',
} as const;

export const QUEUES = {
    AUTH_USER_REGISTERED: 'auth.user.registered',
    AUTH_USER_UPDATED: 'auth.user.updated',
    CHAT_MESSAGE_CREATED: 'chat.message.created',
    CHAT_NOTIFICATION: 'chat.notification',
} as const;

export const ROUTING_KEYS = {
    USER_REGISTERED: 'user.registered',
    USER_UPDATED: 'user.updated',
    MESSAGE_CREATED: 'message.created',
    NOTIFICATION: 'notification',
} as const;

export async function getConnection(): Promise<any> {
    if (!connection) {
        try {
            connection = await amqp.connect(getRabbitMQUrl());
            logger.info('RabbitMQ connected');
        } catch (error) {
            logger.error({ error }, 'RabbitMQ connection error');
            throw error;
        }
    }
    return connection;
}

export async function getChannel(): Promise<any> {
    if (!channel) {
        const conn = await getConnection();
        channel = await conn.createChannel();

        // Setup exchanges
        await channel.assertExchange(EXCHANGES.AUTH, 'topic', { durable: true });
        await channel.assertExchange(EXCHANGES.CHAT, 'topic', { durable: true });

        // Setup queues
        await channel.assertQueue(QUEUES.AUTH_USER_REGISTERED, { durable: true });
        await channel.assertQueue(QUEUES.AUTH_USER_UPDATED, { durable: true });
        await channel.assertQueue(QUEUES.CHAT_MESSAGE_CREATED, { durable: true });
        await channel.assertQueue(QUEUES.CHAT_NOTIFICATION, { durable: true });

        // Bind queues to exchanges
        await channel.bindQueue(
            QUEUES.AUTH_USER_REGISTERED,
            EXCHANGES.AUTH,
            ROUTING_KEYS.USER_REGISTERED
        );
        await channel.bindQueue(
            QUEUES.AUTH_USER_UPDATED,
            EXCHANGES.AUTH,
            ROUTING_KEYS.USER_UPDATED
        );
        await channel.bindQueue(
            QUEUES.CHAT_MESSAGE_CREATED,
            EXCHANGES.CHAT,
            ROUTING_KEYS.MESSAGE_CREATED
        );
        await channel.bindQueue(
            QUEUES.CHAT_NOTIFICATION,
            EXCHANGES.CHAT,
            ROUTING_KEYS.NOTIFICATION
        );

        logger.info('RabbitMQ channel and queues initialized');
    }
    return channel;
}

export interface EventPayload {
    eventType: string;
    timestamp: string;
    data: Record<string, unknown>;
}

export async function publishEvent(
    exchange: string,
    routingKey: string,
    payload: EventPayload
): Promise<void> {
    try {
        const ch = await getChannel();
        const message = Buffer.from(JSON.stringify(payload));

        ch.publish(exchange, routingKey, message, {
            persistent: true,
            contentType: 'application/json',
        });

        logger.debug({ exchange, routingKey, payload }, 'Event published');
    } catch (error) {
        logger.error({ error, exchange, routingKey }, 'Failed to publish event');
        throw error;
    }
}

export async function consumeQueue(
    queue: string,
    handler: (msg: amqp.ConsumeMessage) => Promise<void>
): Promise<void> {
    const ch = await getChannel();

    await ch.consume(queue, async (msg: any) => {
        if (!msg) return;

        try {
            await handler(msg);
            ch.ack(msg);
            logger.debug({ queue }, 'Message processed and acknowledged');
        } catch (error) {
            logger.error({ error, queue }, 'Failed to process message');
            ch.nack(msg, false, true);
        }
    });

    logger.info({ queue }, 'Started consuming queue');
}

export async function closeConnection(): Promise<void> {
    if (channel) {
        await channel.close();
        channel = null;
    }
    if (connection) {
        await connection.close();
        connection = null;
    }
    logger.info('RabbitMQ connection closed');
}

export default getChannel;
