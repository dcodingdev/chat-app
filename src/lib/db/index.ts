import { Pool } from 'pg';
import { createChildLogger } from '../logger';

const logger = createChildLogger('database');
let pool: Pool | null = null;

const getDatabaseUrl = () => {
    const url = process.env.DATABASE_URL;
    if (!url) {
        throw new Error('DATABASE_URL environment variable is not set');
    }
    return url;
};

// Lazy initialization of the pool
const getPool = () => {
    if (!pool) {
        pool = new Pool({
            connectionString: getDatabaseUrl(),
            ssl: {
                rejectUnauthorized: false // Needed for some neon connections if CA not set
            }
        });

        pool.on('error', (err) => {
            logger.error({ error: err }, 'Unexpected error on idle client');
        });
    }
    return pool;
};

// Helper to convert snake_case to camelCase
const toCamelCase = (str: string): string => {
    return str.replace(/([-_][a-z])/g, (group) =>
        group.toUpperCase().replace('-', '').replace('_', '')
    );
};

// Helper to convert object keys to camelCase
const keysToCamelCase = (obj: any): any => {
    if (obj === null || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.map(keysToCamelCase);

    if (obj instanceof Date) return obj;

    const newObj: any = {};
    for (const key of Object.keys(obj)) {
        newObj[toCamelCase(key)] = keysToCamelCase(obj[key]);
    }
    return newObj;
};

export async function query<T>(
    queryText: string,
    params?: unknown[]
): Promise<T[]> {
    try {
        const p = getPool();
        logger.debug({ query: queryText, params }, 'Executing query');
        const result = await p.query(queryText, params as any[]);
        return result.rows.map(row => keysToCamelCase(row)) as T[];
    } catch (error) {
        logger.error({
            error,
            message: error instanceof Error ? error.message : 'Unknown error',
            query: queryText
        }, 'Query failed');
        throw error;
    }
}

export async function queryOne<T>(
    queryText: string,
    params?: unknown[]
): Promise<T | null> {
    try {
        const p = getPool();
        logger.debug({ query: queryText, params }, 'Executing query');
        const result = await p.query(queryText, params as any[]);
        if (result.rows.length === 0) return null;
        return keysToCamelCase(result.rows[0]) as T;
    } catch (error) {
        logger.error({
            error,
            message: error instanceof Error ? error.message : 'Unknown error',
            query: queryText
        }, 'Query failed');
        throw error;
    }
}

export async function execute(
    queryText: string,
    params?: unknown[]
): Promise<{ rowCount: number }> {
    try {
        const p = getPool();
        logger.debug({ query: queryText, params }, 'Executing statement');
        const result = await p.query(queryText, params as any[]);
        return { rowCount: result.rowCount || 0 };
    } catch (error) {
        logger.error({
            error,
            message: error instanceof Error ? error.message : 'Unknown error',
            query: queryText
        }, 'Statement failed');
        throw error;
    }
}

// Export a getter or the pool itself if needed, but prefer functions
export { getPool };
export default { query, queryOne, execute };
