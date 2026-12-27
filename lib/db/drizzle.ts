import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';
import dotenv from 'dotenv';
import { requireEnv } from '@/lib/env';

dotenv.config();

export const client = postgres(requireEnv('POSTGRES_URL'));
export const db = drizzle(client, { schema });
