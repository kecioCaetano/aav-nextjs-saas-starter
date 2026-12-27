const LOOPBACK_HOSTS = ['localhost', '127.0.0.1', '::1'];

/** Throws unless every host is this machine; paths are Unix sockets. */
export function assertLocalDatabase(hosts: readonly string[]): void {
  const isLocal = hosts.length > 0
    && hosts.every((host) => LOOPBACK_HOSTS.includes(host) || host.startsWith('/'));
  if (!isLocal) {
    throw new Error('Seeding creates an account with a public password; it only runs on a local database.');
  }
}
