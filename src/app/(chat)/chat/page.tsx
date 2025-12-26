'use client';

import { useState } from 'react';
import { Sidebar, ChatRoom } from '@/components/chat';
import { NotificationToast } from '@/components/notifications/NotificationToast';
import { useRooms } from '@/hooks';

export default function ChatPage() {
    const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
    const { rooms } = useRooms();

    const selectedRoom = rooms.find((r) => r.id === selectedRoomId);

    return (
        <div className="chat-container">
            <Sidebar currentRoomId={selectedRoomId || undefined} onRoomSelect={setSelectedRoomId} />

            <main className="chat-main">
                {selectedRoom ? (
                    <ChatRoom roomId={selectedRoom.id} roomName={selectedRoom.name} />
                ) : (
                    <div className="no-room-selected">
                        <div className="no-room-content">
                            <div className="no-room-icon">💬</div>
                            <h2>Welcome to ChatApp</h2>
                            <p>Select a room from the sidebar or create a new one to start chatting</p>
                        </div>
                    </div>
                )}
            </main>

            <NotificationToast />
        </div>
    );
}
