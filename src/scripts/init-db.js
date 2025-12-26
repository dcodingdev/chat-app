const { config } = require('dotenv');
const { resolve } = require('path');
const { readFileSync } = require('fs');
const { neon, neonConfig } = require('@neondatabase/serverless');
const ws = require('ws');

neonConfig.webSocketConstructor = ws;

// Load environment variables from .env.local
config({ path: resolve(process.cwd(), '.env.local') });

async function initDb() {
    console.log('Starting initDb (JS)...');
    try {
        const databaseUrl = process.env.DATABASE_URL;

        if (!databaseUrl) {
            console.error('DATABASE_URL is not set in .env.local');
            process.exit(1);
        }
        console.log('DATABASE_URL found.');

        console.log('Connecting to NeonDB...');
        const sql = neon(databaseUrl);

        console.log('Testing connection...');
        const test = await sql('SELECT 1 as val');
        console.log('Test result:', test);

        console.log('Reading schema file...');
        const schemaPath = resolve(process.cwd(), 'src/lib/db/schema.sql');
        const schemaSql = readFileSync(schemaPath, 'utf8');

        console.log('Executing schema (' + schemaSql.length + ' bytes)...');

        // Some drivers don't support multi-statement in one call easily, but let's try.
        const result = await sql(schemaSql);
        console.log('Result:', result);

        console.log('Database initialized successfully!');
    } catch (error) {
        console.error('Failed to initialize database:', error);
        process.exit(1);
    }
}

initDb();
