import { eq, sql, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';

/** Matches an address regardless of case; older rows may contain capitals. */
export const sameEmail = (column: PgColumn, email: string): SQL =>
  eq(sql`lower(${column})`, email.toLowerCase());
