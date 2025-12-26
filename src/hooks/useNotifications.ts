'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSocket } from '@/contexts';
import type { NotificationPayload } from '@/types/socket';

export interface Notification extends NotificationPayload { }

export function useNotifications() {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const { socket } = useSocket();

    const fetchNotifications = useCallback(async () => {
        try {
            const [notifsRes, countRes] = await Promise.all([
                fetch('/api/notifications'),
                fetch('/api/notifications/unread/count')
            ]);

            const notifsData = await notifsRes.json();
            const countData = await countRes.json();

            if (notifsData.success) {
                setNotifications(notifsData.data);
            }
            if (countData.success) {
                setUnreadCount(countData.data.count);
            }
        } catch (error) {
            console.error('Failed to fetch notifications:', error);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const markAsRead = useCallback(async (ids?: string[]) => {
        try {
            const response = await fetch('/api/notifications', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids })
            });

            if (response.ok) {
                if (ids) {
                    setNotifications(prev =>
                        prev.map(n => ids.includes(n.id) ? { ...n, isRead: true } : n)
                    );
                    setUnreadCount(prev => Math.max(0, prev - ids.length));
                } else {
                    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
                    setUnreadCount(0);
                }
            }
        } catch (error) {
            console.error('Failed to mark notifications as read:', error);
        }
    }, []);

    useEffect(() => {
        fetchNotifications();
    }, [fetchNotifications]);

    useEffect(() => {
        if (!socket) return;

        const handleNewNotification = (notification: NotificationPayload) => {
            setNotifications(prev => [notification, ...prev]);
            setUnreadCount(prev => prev + 1);

            // Show toast (handled by component listening to same event or this hook providing a state)
        };

        socket.on('notification:new', handleNewNotification);

        return () => {
            socket.off('notification:new', handleNewNotification);
        };
    }, [socket]);

    return {
        notifications,
        unreadCount,
        isLoading,
        markAsRead,
        refresh: fetchNotifications
    };
}
