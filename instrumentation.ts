/** Next runs this once when a server starts, not during `next build`. */
export async function register(): Promise<void> {
  if (process.env.NODE_ENV !== 'production' || process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { assertProductionEnv } = await import('./lib/required-env');
  assertProductionEnv(process.env);
}
