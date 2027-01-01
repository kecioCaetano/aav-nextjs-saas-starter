import { useEffect, useState } from 'react';
import type { Score } from '@zxcvbn-ts/core';
import { logError } from '@/lib/log';

type Estimate = (password: string) => Score | null;

/**
 * Downloads the estimator, whose dictionaries are larger than the rest of the page, once a
 * password is typed. Returns null until it arrives, and if it cannot be downloaded.
 */
export function usePasswordStrength(password: string): Score | null {
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const isNeeded = password !== '' && estimate === null;

  useEffect(() => {
    if (!isNeeded) return;
    import('@/lib/auth/password-strength')
      .then(({ estimatePasswordStrength }) => setEstimate(() => estimatePasswordStrength))
      .catch((error: unknown) => logError('Password strength estimator failed to load:', error));
  }, [isNeeded]);

  return estimate ? estimate(password) : null;
}
