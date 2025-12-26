const Redis = require('ioredis');
const { config } = require('dotenv');
config({ path: '.env.local' });

async function checkRedis() {
    console.log('Checking Redis connection...');
    const url = process.env.REDIS_URL;
    if (!url) { console.error('No REDIS_URL'); return; }

    try {
        const redis = new Redis(url);
        await redis.set('test_key', 'hello');
        const val = await redis.get('test_key');
        console.log('✅ Redis working. Value:', val);
        await redis.quit();
    } catch (e) {
        console.error('❌ Failed to connect to Redis:', e.message);
    }
}

checkRedis();
