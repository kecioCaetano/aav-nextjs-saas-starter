type Header = { key: string; value: string };

/**
 * Only scripts from this site run. Inline ones also need `nonce`, which `proxy.ts` makes for
 * each page view, so injected markup cannot run code.
 */
export function contentSecurityPolicy(environment: string | undefined, nonce?: string): string {
  const scripts = [
    "'self'",
    ...(nonce ? [`'nonce-${nonce}'`] : []),
    // React's development build uses eval.
    ...(environment === 'development' ? ["'unsafe-eval'"] : [])
  ];
  return [
    "default-src 'self'",
    `script-src ${scripts.join(' ')}`,
    // next/image, Radix and next-themes write inline styles. A nonce cannot cover style attributes.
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

/** Headers for every response; `proxy.ts` replaces the policy on pages with one that has a nonce. */
export function securityHeaders(environment: string | undefined): Header[] {
  const headers = [
    { key: 'Content-Security-Policy', value: contentSecurityPolicy(environment) },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }
  ];
  return environment === 'production'
    ? [...headers, { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]
    : headers;
}
