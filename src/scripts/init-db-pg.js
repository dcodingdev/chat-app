const { config } = require('dotenv');
const { resolve } = require('path');
const { readFileSync } = require('fs');
const { Client } = require('pg');

// Load environment variables from .env.local
config({ path: resolve(process.cwd(), '.env.local') });

async function initDb() {
    console.log('Starting initDb (pg)...');

    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
        console.error('DATABASE_URL is not set in .env.local');
        process.exit(1);
    }

    const client = new Client({
        connectionString: databaseUrl,
        ssl: {
            rejectUnauthorized: false // Needed for some neon connections if CA not set, or true if system CAs work
        }
    });

    try {
        console.log('Connecting to database...');
        await client.connect();
        console.log('Connected.');

        console.log('Reading schema file...');
        const schemaPath = resolve(process.cwd(), 'src/lib/db/schema.sql');
        const schemaSql = readFileSync(schemaPath, 'utf8');

        console.log('Executing schema...');
        await client.query(schemaSql);

        console.log('✅ Database initialized successfully!');
    } catch (error) {
        console.error('❌ Failed to initialize database:', error);
        process.exit(1);
    } finally {
        await client.end();
    }
}

initDb();
