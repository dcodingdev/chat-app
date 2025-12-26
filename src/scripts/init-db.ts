import { config } from 'dotenv';
import { resolve } from 'path';
import { readFileSync } from 'fs';
import { neon } from '@neondatabase/serverless';

// Load environment variables from .env.local
config({ path: resolve(process.cwd(), '.env.local') });

async function initDb() {
    console.log('Starting initDb...');
    try {
        const databaseUrl = process.env.DATABASE_URL;

        if (!databaseUrl) {
            console.error('DATABASE_URL is not set in .env.local');
            process.exit(1);
        }
        console.log('DATABASE_URL found, length: ' + databaseUrl.length);

        console.log('Connecting to NeonDB...');
        const sql = neon(databaseUrl);
        console.log('Client created.');

        console.log('Reading schema file...');
        const schemaPath = resolve(process.cwd(), 'src/lib/db/schema.sql');
        console.log('Schema path: ' + schemaPath);
        const schemaSql = readFileSync(schemaPath, 'utf8');
        console.log('Schema size: ' + schemaSql.length + ' bytes');

        console.log('Testing connection with SELECT 1...');
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const test = await (sql as any)('SELECT 1 as val', []);
        console.log('Test result:', test);

        console.log('Executing schema...');
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const result = await (sql as any)(schemaSql, []);
        console.log('Result:', result);
        console.log('Database initialized successfully!');
    } catch (error) {
        console.error('Failed to initialize database:', error);
        process.exit(1);
    }
}

initDb();
