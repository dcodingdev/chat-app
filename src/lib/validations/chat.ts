import { z } from 'zod';

export const createRoomSchema = z.object({
    name: z
        .string()
        .min(1, 'Room name is required')
        .max(100, 'Room name must be at most 100 characters'),
    description: z.string().max(500, 'Description must be at most 500 characters').optional(),
    isPrivate: z.boolean().default(false),
});

export const sendMessageSchema = z.object({
    content: z
        .string()
        .min(1, 'Message cannot be empty')
        .max(5000, 'Message must be at most 5000 characters'),
    messageType: z.enum(['text', 'image', 'file']).default('text'),
});

export const paginationSchema = z.object({
    limit: z.coerce.number().min(1).max(100).default(50),
    cursor: z.string().uuid().optional(),
});

export type CreateRoomInput = z.infer<typeof createRoomSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type PaginationInput = z.infer<typeof paginationSchema>;
