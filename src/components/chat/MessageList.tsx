'use client';

import { useRef, useEffect } from 'react';
import { useMessages } from '@/hooks';
import { useSocket, useAuth } from '@/contexts';
import type { MessageWithUser } from '@/types';

interface MessageListProps {
    roomId: string;
}

export function MessageList({ roomId }: MessageListProps) {
    const { messages, isLoading, hasMore, loadMore } = useMessages(roomId);
    const { typingUsers } = useSocket();
    const { user } = useAuth();
    const containerRef = useRef<HTMLDivElement>(null);
    const bottomRef = useRef<HTMLDivElement>(null);

    // Scroll to bottom on new messages
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages.length]);

    // Handle scroll for infinite loading
    const handleScroll = () => {
        const container = containerRef.current;
        if (!container) return;

        // Load more when scrolled near the top
        if (container.scrollTop < 100 && hasMore && !isLoading) {
            loadMore();
        }
    };

    const roomTypingUsers = typingUsers.get(roomId) || [];
    const otherTypingUsers = roomTypingUsers.filter((u) => u.id !== user?.id);

    return (
        <div className="message-list-container" ref={containerRef} onScroll={handleScroll}>
            {hasMore && (
                <button className="load-more-btn" onClick={loadMore} disabled={isLoading}>
                    {isLoading ? 'Loading...' : 'Load older messages'}
                </button>
            )}

            {isLoading && messages.length === 0 ? (
                <div className="loading-messages">Loading messages...</div>
            ) : messages.length === 0 ? (
                <div className="no-messages">
                    <p>No messages yet</p>
                    <p className="hint">Be the first to send a message!</p>
                </div>
            ) : (
                <div className="messages">
                    {[...messages].reverse().map((message, index, arr) => {
                        const prevMessage = arr[index - 1];
                        const showAvatar = !prevMessage || prevMessage.userId !== message.userId;

                        return (
                            <MessageBubble
                                key={message.id}
                                message={message}
                                isOwn={message.userId === user?.id}
                                showAvatar={showAvatar}
                            />
                        );
                    })}
                </div>
            )}

            {otherTypingUsers.length > 0 && (
                <div className="typing-indicator">
                    <span className="typing-dots">
                        <span></span>
                        <span></span>
                        <span></span>
                    </span>
                    <span className="typing-text">
                        {otherTypingUsers.map((u) => u.username).join(', ')}{' '}
                        {otherTypingUsers.length === 1 ? 'is' : 'are'} typing...
                    </span>
                </div>
            )}

            <div ref={bottomRef} />
        </div>
    );
}

function MessageBubble({
    message,
    isOwn,
    showAvatar,
}: {
    message: MessageWithUser;
    isOwn: boolean;
    showAvatar: boolean;
}) {
    const time = new Date(message.createdAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
    });

    return (
        <div className={`message-bubble ${isOwn ? 'own' : ''} ${showAvatar ? 'with-avatar' : ''}`}>
            {showAvatar && !isOwn && (
                <div className="message-avatar">
                    {message.user?.avatarUrl ? (
                        <img src={message.user.avatarUrl} alt={message.user.username} />
                    ) : (
                        <span>{message.user?.username?.charAt(0).toUpperCase() || '?'}</span>
                    )}
                </div>
            )}
            <div className="message-content-wrapper">
                {showAvatar && !isOwn && (
                    <span className="message-username">{message.user?.username || 'Unknown'}</span>
                )}
                <div className="message-content">
                    <p>{message.content}</p>
                    <span className="message-time">{time}</span>
                </div>
            </div>
        </div>
    );
}
