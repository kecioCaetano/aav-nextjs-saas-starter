/** A required setting is absent; `code` names it, so logs can show which one. */
class MissingEnvError extends Error {
  override readonly name = 'MissingEnvError';
  readonly code: string;

  constructor(code: string) {
    super(`${code} is not configured`);
    this.code = code;
  }
}

/** Reads a required setting when it is first needed, so builds do not depend on runtime secrets. */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value?.trim()) throw new MissingEnvError(name);
  return value;
}

/** Reads a setting that has a safe behavior when it is absent. */
export function optionalEnv(name: string): string | undefined {
  return process.env[name];
}

export const isProduction = (): boolean => process.env.NODE_ENV === 'production';
