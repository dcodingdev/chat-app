const amqp = require('amqplib');
const { config } = require('dotenv');
config({ path: '.env.local' });

async function checkRabbit() {
    console.log('Checking RabbitMQ connection...');
    const url = process.env.RABBITMQ_URL;
    if (!url) { console.error('No RABBITMQ_URL'); return; }

    try {
        const conn = await amqp.connect(url);
        console.log('✅ Connected to RabbitMQ');
        await conn.close();
    } catch (e) {
        console.error('❌ Failed to connect to RabbitMQ:', e.message);
    }
}

checkRabbit();
