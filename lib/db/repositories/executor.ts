import type { db } from '../drizzle';

/** The query surface shared by the database and a transaction. */
export type Executor = Pick<typeof db, 'select' | 'insert' | 'update' | 'delete' | 'query'>;
