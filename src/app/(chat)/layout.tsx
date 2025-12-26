'use client';

import { SocketProvider } from '@/contexts';

export default function ChatLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <SocketProvider>
            <div className="chat-layout">
                {children}
            </div>
        </SocketProvider>
    );
}
