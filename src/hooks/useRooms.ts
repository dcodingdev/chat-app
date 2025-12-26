'use client';

import { useState, useEffect, useCallback } from 'react';
import type { RoomWithMemberCount } from '@/types';

export function useRooms() {
    const [rooms, setRooms] = useState<RoomWithMemberCount[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const fetchRooms = useCallback(async () => {
        try {
            const response = await fetch('/api/rooms');
            const data = await response.json();

            if (data.success) {
                setRooms(data.data);
            }
        } catch (error) {
            console.error('Failed to fetch rooms:', error);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const createRoom = async (name: string, description?: string, isPrivate = false) => {
        const response = await fetch('/api/rooms', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, description, isPrivate }),
        });

        const data = await response.json();

        if (!data.success) {
            throw new Error(data.error || 'Failed to create room');
        }

        await fetchRooms();
        return data.data;
    };

    const joinRoom = async (roomId: string) => {
        const response = await fetch(`/api/rooms/${roomId}/members`, {
            method: 'POST',
        });

        const data = await response.json();

        if (!data.success) {
            throw new Error(data.error || 'Failed to join room');
        }

        await fetchRooms();
    };

    const leaveRoom = async (roomId: string) => {
        const response = await fetch(`/api/rooms/${roomId}/members`, {
            method: 'DELETE',
        });

        const data = await response.json();

        if (!data.success) {
            throw new Error(data.error || 'Failed to leave room');
        }

        await fetchRooms();
    };

    useEffect(() => {
        fetchRooms();
    }, [fetchRooms]);

    return { rooms, isLoading, fetchRooms, createRoom, joinRoom, leaveRoom };
}
