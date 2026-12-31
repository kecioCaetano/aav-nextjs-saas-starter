import type { Config } from 'drizzle-kit';
import { requireEnv } from './lib/env';

export default {
  schema: './lib/db/schema/index.ts',
  out: './lib/db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: requireEnv('POSTGRES_URL'),
  },
} satisfies Config;
