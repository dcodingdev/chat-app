import { Server as SocketIOServer, Socket } from 'socket.io';
import { UserPublic, Message } from './index';

// Socket event payloads
export interface ServerToClientEvents {
    'room:joined': (data: { roomId: string; user: UserPublic }) => void;
    'room:left': (data: { roomId: string; userId: string }) => void;
    'message:new': (message: MessageWithUserSocket) => void;
    'message:updated': (message: Message) => void;
    'message:deleted': (data: { messageId: string; roomId: string }) => void;
    'user:typing': (data: { roomId: string; user: UserPublic }) => void;
    'user:stopped-typing': (data: { roomId: string; userId: string }) => void;
    'user:online': (data: { userId: string }) => void;
    'user:offline': (data: { userId: string }) => void;
    'notification:new': (notification: NotificationPayload) => void;
    'error': (data: { message: string }) => void;
}

export interface NotificationPayload {
    id: string;
    userId: string;
    type: string;
    title: string;
    body: string;
    data: any;
    isRead: boolean;
    createdAt: string;
}

export interface ClientToServerEvents {
    'room:join': (roomId: string) => void;
    'room:leave': (roomId: string) => void;
    'message:send': (data: { roomId: string; content: string; messageType?: string }) => void;
    'message:edit': (data: { messageId: string; content: string }) => void;
    'message:delete': (data: { messageId: string }) => void;
    'typing:start': (roomId: string) => void;
    'typing:stop': (roomId: string) => void;
}

export interface InterServerEvents {
    ping: () => void;
}

export interface SocketData {
    userId: string;
    username: string;
    email: string;
}

export interface MessageWithUserSocket {
    id: string;
    roomId: string;
    content: string;
    messageType: string;
    createdAt: string;
    user: UserPublic;
}

export type TypedServer = SocketIOServer<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
>;

export type TypedSocket = Socket<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
>;
