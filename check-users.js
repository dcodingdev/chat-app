const { Client } = require('pg');
const { config } = require('dotenv');
config({ path: '.env.local' });

async function checkUser() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    });

    try {
        await client.connect();
        console.log('Connected to DB');

        const res = await client.query('SELECT * FROM users');
        console.log('User count:', res.rowCount);
        console.log('Users:', res.rows);

    } catch (e) {
        console.error('Error:', e);
    } finally {
        await client.end();
    }
}

checkUser();
