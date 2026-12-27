type LoggedError = { name: string; code?: string | number; at?: string };

/** The driver or SDK error behind any wrappers. */
const rootCause = (error: Error): Error =>
  error.cause instanceof Error ? rootCause(error.cause) : error;

/** The first stack frame; the message is cut off first because it can hold user data. */
function thrownAt({ name, message, stack }: Error): string | undefined {
  const header = message ? `${name}: ${message}` : name;
  return stack?.startsWith(header) ? stack.slice(header.length).trim().split('\n')[0] : undefined;
}

function describeError(error: unknown): LoggedError {
  if (!(error instanceof Error)) return { name: 'UnknownError' };
  const cause = rootCause(error);
  const code = 'code' in cause && (typeof cause.code === 'string' || typeof cause.code === 'number')
    ? cause.code
    : undefined;
  return { name: cause.name, code, at: thrownAt(cause) };
}

/** Logs what failed without error messages, which can contain emails, tokens or query parameters. */
export function logError(context: string, error: unknown): void {
  console.error(context, describeError(error));
}

/** Logs a situation that is not an exception. Pass identifiers only, never personal data. */
export function logProblem(context: string, identifier: string | number): void {
  console.error(context, identifier);
}
