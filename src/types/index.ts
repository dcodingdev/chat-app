export interface User {
    id: string;
    username: string;
    email: string;
    passwordHash: string;
    avatarUrl: string | null;
    status: 'online' | 'offline' | 'away';
    createdAt: Date;
    updatedAt: Date;
}

export interface UserPublic {
    id: string;
    username: string;
    avatarUrl: string | null;
    status: 'online' | 'offline' | 'away';
}

export interface Room {
    id: string;
    name: string;
    description: string | null;
    isPrivate: boolean;
    createdBy: string | null;
    createdAt: Date;
}

export interface RoomWithMemberCount extends Room {
    memberCount: number;
}

export interface RoomMember {
    roomId: string;
    userId: string;
    role: 'admin' | 'member';
    joinedAt: Date;
}

export interface Message {
    id: string;
    roomId: string;
    userId: string | null;
    content: string;
    messageType: 'text' | 'image' | 'file';
    isEdited: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export interface MessageWithUser extends Message {
    user: UserPublic | null;
}

// API Response types
export interface ApiResponse<T = unknown> {
    success: boolean;
    data?: T;
    error?: string;
    message?: string;
}

export interface PaginatedResponse<T> {
    items: T[];
    nextCursor: string | null;
    hasMore: boolean;
}

// Auth types
export interface AuthUser {
    id: string;
    email: string;
    username: string;
}

export interface AuthResponse {
    user: AuthUser;
    token: string;
}
