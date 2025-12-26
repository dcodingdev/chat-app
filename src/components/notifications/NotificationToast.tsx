'use client';

import { useState, useEffect } from 'react';
import { useSocket } from '@/contexts';
import { NotificationPayload } from '@/types/socket';

export function NotificationToast() {
    const [toast, setToast] = useState<NotificationPayload | null>(null);
    const { socket } = useSocket();

    useEffect(() => {
        if (!socket) return;

        const handleNewNotification = (notification: NotificationPayload) => {
            setToast(notification);
            const timer = setTimeout(() => {
                setToast(null);
            }, 5000);
            return () => clearTimeout(timer);
        };

        socket.on('notification:new', handleNewNotification);

        return () => {
            socket.off('notification:new', handleNewNotification);
        };
    }, [socket]);

    if (!toast) return null;

    return (
        <div className="notification-toast">
            <div className="toast-content">
                <p className="toast-title">{toast.title}</p>
                <p className="toast-body">{toast.body}</p>
            </div>
            <button className="toast-close" onClick={() => setToast(null)}>×</button>
        </div>
    );
}
