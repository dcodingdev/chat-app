import { config } from 'dotenv';
import { resolve } from 'path';

// Load environment variables immediately
config({ path: resolve(process.cwd(), '.env.local') });

import { createServer } from 'http';
import { createSocketServer } from './socket-server';
import { createChildLogger } from '@/lib/logger';
import { startNotificationConsumer } from './consumers/notification-consumer';

const logger = createChildLogger('socket-server');

const port = parseInt(process.env.SOCKET_PORT || '3001', 10);
const hostname = 'localhost';

async function main() {
    try {
        const httpServer = createServer((req, res) => {
            // Basic health check for the socket server
            if (req.url === '/health') {
                res.writeHead(200);
                res.end('OK');
                return;
            }
            res.writeHead(404);
            res.end('Not Found');
        });

        // Initialize Socket.IO
        const io = createSocketServer(httpServer);

        // Start background consumers that need socket access
        await startNotificationConsumer(io);

        httpServer.listen(port, () => {
            logger.info({ port }, `Socket.IO server started on http://${hostname}:${port}`);
        });
    } catch (error) {
        logger.error({ error }, 'Failed to start socket server');
        process.exit(1);
    }
}

main();
