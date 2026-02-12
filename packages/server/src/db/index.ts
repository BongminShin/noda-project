import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema.js';

const connectionString = process.env.DATABASE_URL || 'postgres://noda:noda@localhost:5432/noda';

const queryClient = postgres(connectionString);
export const db = drizzle(queryClient, { schema });

export { schema };
export type Database = typeof db;
