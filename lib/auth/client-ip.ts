import { isIP } from 'node:net';
import { headers } from 'next/headers';
import { optionalEnv } from '@/lib/env';

const IPV6_GROUPS = 8;
const IPV6_NETWORK_GROUPS = 4;

/** The /64 network: one subscriber controls all of its addresses. */
function ipv6Network(address: string): string {
  const [head, tail] = address.split('::').map((part) => part.split(':').filter(Boolean));
  const zeros = tail ? Array<string>(IPV6_GROUPS - head.length - tail.length).fill('0') : [];
  return [...head, ...zeros, ...(tail ?? [])]
    .slice(0, IPV6_NETWORK_GROUPS)
    .map((group) => parseInt(group, 16).toString(16))
    .join(':');
}

/** The part of an address that identifies one client; null when it is not an IP address. */
export function clientNetwork(address: string): string | null {
  const mapped = address.replace(/^::ffff:(?=\d+\.)/i, '');
  const version = isIP(mapped);
  if (version === 0) return null;
  return version === 6 ? ipv6Network(mapped) : mapped;
}

/**
 * The client's network, or null when it is unknown. Vercel overwrites this header; on any other
 * host a client could send its own, so it is only read there.
 */
export async function getClientNetwork(): Promise<string | null> {
  if (optionalEnv('VERCEL') !== '1') return null;
  const address = (await headers()).get('x-vercel-forwarded-for');
  return address ? clientNetwork(address.split(',')[0].trim()) : null;
}
