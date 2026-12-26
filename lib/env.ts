/** Reads a required setting when it is first needed, so builds do not depend on runtime secrets. */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not configured`);
  return value;
}
