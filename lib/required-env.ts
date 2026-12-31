import { z } from 'zod';

/** HS256 needs a key at least as long as its 32-byte hash. */
const AUTH_SECRET_MIN_LENGTH = 32;

const isHttps = (value: string) => URL.canParse(value) && new URL(value).protocol === 'https:';
const secret = z.string().trim().min(1);

const productionEnv = z.object({
  POSTGRES_URL: z.string().regex(/^postgres(ql)?:\/\//, 'must be a postgres:// address'),
  AUTH_SECRET: z.string().refine(
    (value) => value.trim().length >= AUTH_SECRET_MIN_LENGTH,
    `must have at least ${AUTH_SECRET_MIN_LENGTH} characters`
  ),
  BASE_URL: z.string().refine(isHttps, 'must be an https:// address'),
  STRIPE_SECRET_KEY: secret,
  STRIPE_WEBHOOK_SECRET: secret,
  RESEND_API_KEY: secret
});

/** Throws one error that names every missing or invalid setting, never its value. */
export function assertProductionEnv(env: Record<string, string | undefined>): void {
  const result = productionEnv.safeParse(env);
  if (result.success) return;
  const problems = result.error.issues.map(({ path, message }) => {
    const name = String(path[0]);
    return `${name} ${env[name]?.trim() ? message : 'is missing'}`;
  });
  throw new Error(`Invalid configuration: ${problems.join('; ')}`);
}
