'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';
import type { ClientToServerEvents, ServerToClientEvents } from '@/types/socket';
import type { UserPublic, MessageWithUser } from '@/types';

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

interface SocketContextType {
    socket: TypedSocket | null;
    isConnected: boolean;
    joinRoom: (roomId: string) => void;
    leaveRoom: (roomId: string) => void;
    sendMessage: (roomId: string, content: string) => void;
    startTyping: (roomId: string) => void;
    stopTyping: (roomId: string) => void;
    onlineUsers: Set<string>;
    typingUsers: Map<string, UserPublic[]>;
}

const SocketContext = createContext<SocketContextType | null>(null);

export function SocketProvider({ children }: { children: React.ReactNode }) {
    const { user, isAuthenticated } = useAuth();
    const [socket, setSocket] = useState<TypedSocket | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());
    const [typingUsers, setTypingUsers] = useState<Map<string, UserPublic[]>>(new Map());
    const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        if (!isAuthenticated) return;

        const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:3000';

        const newSocket: TypedSocket = io(socketUrl, {
            auth: { token: document.cookie.split('auth-token=')[1]?.split(';')[0] },
            transports: ['websocket', 'polling'],
        });

        newSocket.on('connect', () => {
            setIsConnected(true);
        });

        newSocket.on('disconnect', () => {
            setIsConnected(false);
        });

        newSocket.on('user:online', ({ userId }) => {
            setOnlineUsers((prev) => new Set(prev).add(userId));
        });

        newSocket.on('user:offline', ({ userId }) => {
            setOnlineUsers((prev) => {
                const next = new Set(prev);
                next.delete(userId);
                return next;
            });
        });

        newSocket.on('user:typing', ({ roomId, user }) => {
            setTypingUsers((prev) => {
                const next = new Map(prev);
                const roomTyping = next.get(roomId) || [];
                if (!roomTyping.find((u) => u.id === user.id)) {
                    next.set(roomId, [...roomTyping, user]);
                }
                return next;
            });
        });

        newSocket.on('user:stopped-typing', ({ roomId, userId }) => {
            setTypingUsers((prev) => {
                const next = new Map(prev);
                const roomTyping = next.get(roomId) || [];
                next.set(roomId, roomTyping.filter((u) => u.id !== userId));
                return next;
            });
        });

        setSocket(newSocket);

        return () => {
            newSocket.disconnect();
        };
    }, [isAuthenticated]);

    const joinRoom = useCallback((roomId: string) => {
        socket?.emit('room:join', roomId);
    }, [socket]);

    const leaveRoom = useCallback((roomId: string) => {
        socket?.emit('room:leave', roomId);
    }, [socket]);

    const sendMessage = useCallback((roomId: string, content: string) => {
        socket?.emit('message:send', { roomId, content });
    }, [socket]);

    const startTyping = useCallback((roomId: string) => {
        socket?.emit('typing:start', roomId);

        // Auto-stop typing after 3 seconds
        if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
        }
        typingTimeoutRef.current = setTimeout(() => {
            socket?.emit('typing:stop', roomId);
        }, 3000);
    }, [socket]);

    const stopTyping = useCallback((roomId: string) => {
        socket?.emit('typing:stop', roomId);
        if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
        }
    }, [socket]);

    return (
        <SocketContext.Provider
            value={{
                socket,
                isConnected,
                joinRoom,
                leaveRoom,
                sendMessage,
                startTyping,
                stopTyping,
                onlineUsers,
                typingUsers,
            }}
        >
            {children}
        </SocketContext.Provider>
    );
}

export function useSocket() {
    const context = useContext(SocketContext);
    if (!context) {
        throw new Error('useSocket must be used within a SocketProvider');
    }
    return context;
}
