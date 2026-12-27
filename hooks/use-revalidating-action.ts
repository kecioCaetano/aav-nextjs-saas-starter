import { useActionState } from 'react';
import { useSWRConfig } from 'swr';
import type { ActionState } from '@/lib/auth/middleware';

type FormAction = (state: ActionState, formData: FormData) => Promise<ActionState>;

/** `useActionState` that reloads the SWR `key` after the action succeeds. */
export function useRevalidatingAction(
  action: FormAction,
  key: '/api/user' | '/api/team'
): [state: ActionState, formAction: (formData: FormData) => void, isPending: boolean] {
  const { mutate } = useSWRConfig();
  return useActionState<ActionState, FormData>(async (state, formData) => {
    const result = await action(state, formData);
    if (result.success) await mutate(key);
    return result;
  }, {});
}
