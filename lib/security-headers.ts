type Header = { key: string; value: string };

/**
 * Scripts allow 'unsafe-inline' because nonces need dynamic rendering and the app uses `ppr`;
 * the policy still blocks scripts, connections and forms that point at other sites.
 */
function contentSecurityPolicy(isDevelopment: boolean): string {
  return [
    "default-src 'self'",
    // React's development build uses eval.
    `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    // Browsers also check where a submitted form is redirected: checkout and the billing portal.
    "form-action 'self' https://checkout.stripe.com https://billing.stripe.com"
  ].join('; ');
}

/** Headers for every response. */
export function securityHeaders(environment: string | undefined): Header[] {
  const headers = [
    { key: 'Content-Security-Policy', value: contentSecurityPolicy(environment === 'development') },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }
  ];
  return environment === 'production'
    ? [...headers, { key: 'Strict-Transport-Security', value: 'max-age=31536000' }]
    : headers;
}
