import Redis from 'ioredis';
import { createChildLogger } from '../logger';

const logger = createChildLogger('redis');

const getRedisUrl = () => {
    const url = process.env.REDIS_URL;
    if (!url) {
        throw new Error('REDIS_URL environment variable is not set');
    }
    return url;
};

let redisClient: Redis | null = null;
let redisSubscriber: Redis | null = null;

export const getRedisClient = (): Redis => {
    if (!redisClient) {
        redisClient = new Redis(getRedisUrl(), {
            maxRetriesPerRequest: 3,
            retryStrategy(times) {
                const delay = Math.min(times * 50, 2000);
                return delay;
            },
        });

        redisClient.on('connect', () => {
            logger.info('Redis client connected');
        });

        redisClient.on('error', (error) => {
            logger.error({ error }, 'Redis client error');
        });
    }
    return redisClient;
};

export const getRedisSubscriber = (): Redis => {
    if (!redisSubscriber) {
        redisSubscriber = new Redis(getRedisUrl(), {
            maxRetriesPerRequest: 3,
        });

        redisSubscriber.on('connect', () => {
            logger.info('Redis subscriber connected');
        });

        redisSubscriber.on('error', (error) => {
            logger.error({ error }, 'Redis subscriber error');
        });
    }
    return redisSubscriber;
};

// User presence helpers
const PRESENCE_KEY_PREFIX = 'presence:';
const PRESENCE_TTL = 300; // 5 minutes

export async function setUserOnline(userId: string): Promise<void> {
    const redis = getRedisClient();
    await redis.setex(`${PRESENCE_KEY_PREFIX}${userId}`, PRESENCE_TTL, 'online');
    logger.debug({ userId }, 'User set online');
}

export async function setUserOffline(userId: string): Promise<void> {
    const redis = getRedisClient();
    await redis.del(`${PRESENCE_KEY_PREFIX}${userId}`);
    logger.debug({ userId }, 'User set offline');
}

export async function isUserOnline(userId: string): Promise<boolean> {
    const redis = getRedisClient();
    const status = await redis.get(`${PRESENCE_KEY_PREFIX}${userId}`);
    return status === 'online';
}

export async function refreshUserPresence(userId: string): Promise<void> {
    const redis = getRedisClient();
    await redis.expire(`${PRESENCE_KEY_PREFIX}${userId}`, PRESENCE_TTL);
}

export async function getOnlineUsers(userIds: string[]): Promise<string[]> {
    if (userIds.length === 0) return [];

    const redis = getRedisClient();
    const keys = userIds.map((id) => `${PRESENCE_KEY_PREFIX}${id}`);
    const statuses = await redis.mget(...keys);

    return userIds.filter((_, index) => statuses[index] === 'online');
}

// Session helpers
const SESSION_KEY_PREFIX = 'session:';
const SESSION_TTL = 86400 * 7; // 7 days

export async function setSession(
    sessionId: string,
    userId: string
): Promise<void> {
    const redis = getRedisClient();
    await redis.setex(`${SESSION_KEY_PREFIX}${sessionId}`, SESSION_TTL, userId);
}

export async function getSession(sessionId: string): Promise<string | null> {
    const redis = getRedisClient();
    return redis.get(`${SESSION_KEY_PREFIX}${sessionId}`);
}

export async function deleteSession(sessionId: string): Promise<void> {
    const redis = getRedisClient();
    await redis.del(`${SESSION_KEY_PREFIX}${sessionId}`);
}

// Typing indicator helpers
const TYPING_KEY_PREFIX = 'typing:';
const TYPING_TTL = 5;

export async function setUserTyping(
    roomId: string,
    userId: string
): Promise<void> {
    const redis = getRedisClient();
    await redis.setex(`${TYPING_KEY_PREFIX}${roomId}:${userId}`, TYPING_TTL, '1');
}

export async function clearUserTyping(
    roomId: string,
    userId: string
): Promise<void> {
    const redis = getRedisClient();
    await redis.del(`${TYPING_KEY_PREFIX}${roomId}:${userId}`);
}

export async function getTypingUsers(roomId: string): Promise<string[]> {
    const redis = getRedisClient();
    const keys = await redis.keys(`${TYPING_KEY_PREFIX}${roomId}:*`);
    return keys.map((key) => key.split(':').pop()!);
}

export default getRedisClient;
