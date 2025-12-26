'use client';

import { useEffect } from 'react';
import { useSocket, useAuth } from '@/contexts';
import { MessageList } from './MessageList';
import { MessageInput } from './MessageInput';

interface ChatRoomProps {
    roomId: string;
    roomName: string;
}

export function ChatRoom({ roomId, roomName }: ChatRoomProps) {
    const { joinRoom, leaveRoom } = useSocket();
    const { logout, user } = useAuth();

    useEffect(() => {
        joinRoom(roomId);

        return () => {
            leaveRoom(roomId);
        };
    }, [roomId, joinRoom, leaveRoom]);

    return (
        <div className="chat-room">
            <header className="chat-header">
                <div className="chat-header-info">
                    <h2>{roomName}</h2>
                </div>
                <div className="chat-header-actions">
                    <span className="user-name">{user?.username}</span>
                    <button className="logout-button" onClick={logout}>
                        Logout
                    </button>
                </div>
            </header>

            <MessageList roomId={roomId} />
            <MessageInput roomId={roomId} />
        </div>
    );
}
