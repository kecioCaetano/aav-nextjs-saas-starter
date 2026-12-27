import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { logError } from '@/lib/log';

type PreferenceSave = {
  isPending: boolean;
  hasError: boolean;
  save: (update: () => Promise<void>) => void;
};

/** Runs a preference update, then refreshes the page so the server renders with it. */
export function usePreferenceSave(): PreferenceSave {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [hasError, setHasError] = useState(false);

  function save(update: () => Promise<void>) {
    setHasError(false);
    startTransition(async () => {
      try {
        await update();
        router.refresh();
      } catch (error) {
        logError('Failed to save preference:', error);
        setHasError(true);
      }
    });
  }

  return { isPending, hasError, save };
}
