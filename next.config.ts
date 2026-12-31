import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { securityHeaders } from './lib/security-headers';

const withNextIntl = createNextIntlPlugin({
  experimental: {
    // Compiles messages at build time, so pages do not download the message parser.
    messages: { path: './messages', format: 'json', locales: 'infer', precompile: true }
  }
});
const nextConfig: NextConfig = {
  // Otherwise `next dev` writes its own instructions into AGENTS.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
  async headers() {
    return [{
      source: '/:path*',
      headers: securityHeaders(process.env.NODE_ENV)
    }, {
      // Listed last, so its Referrer-Policy replaces the one above.
      source: '/complete-sign-up',
      headers: [
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'Cache-Control', value: 'no-store' },
        { key: 'X-Robots-Tag', value: 'noindex, nofollow' }
      ]
    }];
  },
  ...(process.env.PLAYWRIGHT_DIST_DIR
    // The development badge has role="status", which the browser tests look for.
    ? { distDir: process.env.PLAYWRIGHT_DIST_DIR, devIndicators: false }
    : {}),
  ...(process.env.PLAYWRIGHT_TSCONFIG
    ? { typescript: { tsconfigPath: process.env.PLAYWRIGHT_TSCONFIG } }
    : {})
};

export default withNextIntl(nextConfig);