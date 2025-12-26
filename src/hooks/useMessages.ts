'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSocket } from '@/contexts';
import type { MessageWithUser } from '@/types';
import type { MessageWithUserSocket } from '@/types/socket';

export function useMessages(roomId: string) {
    const [messages, setMessages] = useState<MessageWithUser[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [hasMore, setHasMore] = useState(true);
    const [nextCursor, setNextCursor] = useState<string | null>(null);
    const { socket } = useSocket();

    // Fetch initial messages
    const fetchMessages = useCallback(async (cursor?: string) => {
        try {
            const params = new URLSearchParams({ limit: '50' });
            if (cursor) params.set('cursor', cursor);

            const response = await fetch(`/api/rooms/${roomId}/messages?${params}`);
            const data = await response.json();

            if (data.success) {
                setMessages((prev) => cursor ? [...prev, ...data.data.items] : data.data.items);
                setHasMore(data.data.hasMore);
                setNextCursor(data.data.nextCursor);
            }
        } catch (error) {
            console.error('Failed to fetch messages:', error);
        } finally {
            setIsLoading(false);
        }
    }, [roomId]);

    // Load more messages
    const loadMore = useCallback(() => {
        if (hasMore && nextCursor && !isLoading) {
            fetchMessages(nextCursor);
        }
    }, [hasMore, nextCursor, isLoading, fetchMessages]);

    // Initial fetch
    useEffect(() => {
        setMessages([]);
        setIsLoading(true);
        setHasMore(true);
        setNextCursor(null);
        fetchMessages();
    }, [roomId, fetchMessages]);

    // Listen for new messages
    useEffect(() => {
        if (!socket) return;

        const handleNewMessage = (message: MessageWithUserSocket) => {
            if (message.roomId === roomId) {
                const formattedMessage: MessageWithUser = {
                    id: message.id,
                    roomId: message.roomId,
                    userId: message.user.id,
                    content: message.content,
                    messageType: message.messageType as 'text' | 'image' | 'file',
                    isEdited: false,
                    createdAt: new Date(message.createdAt),
                    updatedAt: new Date(message.createdAt),
                    user: message.user,
                };
                setMessages((prev) => [formattedMessage, ...prev]);
            }
        };

        socket.on('message:new', handleNewMessage);

        return () => {
            socket.off('message:new', handleNewMessage);
        };
    }, [socket, roomId]);

    return { messages, isLoading, hasMore, loadMore };
}
