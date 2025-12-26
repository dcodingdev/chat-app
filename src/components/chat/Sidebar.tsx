'use client';

import { useState } from 'react';
import { useRooms } from '@/hooks';
import { useSocket } from '@/contexts';
import { NotificationBell } from '../notifications/NotificationBell';
import type { RoomWithMemberCount } from '@/types';

interface SidebarProps {
    currentRoomId?: string;
    onRoomSelect: (roomId: string) => void;
}

export function Sidebar({ currentRoomId, onRoomSelect }: SidebarProps) {
    const { rooms, isLoading, createRoom } = useRooms();
    const { isConnected } = useSocket();
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [newRoomName, setNewRoomName] = useState('');
    const [newRoomDescription, setNewRoomDescription] = useState('');
    const [isCreating, setIsCreating] = useState(false);

    const handleCreateRoom = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newRoomName.trim()) return;

        setIsCreating(true);
        try {
            const room = await createRoom(newRoomName, newRoomDescription);
            onRoomSelect(room.id);
            setShowCreateModal(false);
            setNewRoomName('');
            setNewRoomDescription('');
        } catch (error) {
            console.error('Failed to create room:', error);
        } finally {
            setIsCreating(false);
        }
    };

    return (
        <aside className="sidebar">
            <div className="sidebar-header">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <h2>Chat Rooms</h2>
                    <NotificationBell />
                </div>
                <div className={`connection-status ${isConnected ? 'connected' : 'disconnected'}`}>
                    <span className="status-dot"></span>
                    {isConnected ? 'Connected' : 'Disconnected'}
                </div>
            </div>

            <button
                className="create-room-button"
                onClick={() => setShowCreateModal(true)}
            >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="12" y1="5" x2="12" y2="19"></line>
                    <line x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
                Create Room
            </button>

            <div className="rooms-list">
                {isLoading ? (
                    <div className="loading-rooms">Loading rooms...</div>
                ) : rooms.length === 0 ? (
                    <div className="no-rooms">
                        <p>No rooms yet</p>
                        <p className="hint">Create a room to get started!</p>
                    </div>
                ) : (
                    rooms.map((room) => (
                        <RoomItem
                            key={room.id}
                            room={room}
                            isActive={room.id === currentRoomId}
                            onClick={() => onRoomSelect(room.id)}
                        />
                    ))
                )}
            </div>

            {showCreateModal && (
                <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
                    <div className="modal" onClick={(e) => e.stopPropagation()}>
                        <h3>Create New Room</h3>
                        <form onSubmit={handleCreateRoom}>
                            <div className="form-group">
                                <label htmlFor="roomName">Room Name</label>
                                <input
                                    id="roomName"
                                    type="text"
                                    value={newRoomName}
                                    onChange={(e) => setNewRoomName(e.target.value)}
                                    placeholder="Enter room name"
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label htmlFor="roomDescription">Description (optional)</label>
                                <textarea
                                    id="roomDescription"
                                    value={newRoomDescription}
                                    onChange={(e) => setNewRoomDescription(e.target.value)}
                                    placeholder="Enter room description"
                                    rows={3}
                                />
                            </div>
                            <div className="modal-actions">
                                <button
                                    type="button"
                                    className="btn-secondary"
                                    onClick={() => setShowCreateModal(false)}
                                >
                                    Cancel
                                </button>
                                <button type="submit" className="btn-primary" disabled={isCreating}>
                                    {isCreating ? 'Creating...' : 'Create'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </aside>
    );
}

function RoomItem({
    room,
    isActive,
    onClick,
}: {
    room: RoomWithMemberCount;
    isActive: boolean;
    onClick: () => void;
}) {
    return (
        <button
            className={`room-item ${isActive ? 'active' : ''}`}
            onClick={onClick}
        >
            <div className="room-avatar">
                {room.name.charAt(0).toUpperCase()}
            </div>
            <div className="room-info">
                <span className="room-name">{room.name}</span>
                <span className="room-members">{room.memberCount} members</span>
            </div>
        </button>
    );
}
