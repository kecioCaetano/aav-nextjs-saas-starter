// @vitest-environment jsdom
import { startTransition } from 'react';
import type { ReactNode } from 'react';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useRevalidatingAction } from '@/hooks/use-revalidating-action';
import { useTeam } from '@/hooks/use-team';
import { useUser } from '@/hooks/use-user';
import type { ActionState } from '@/lib/auth/middleware';

const mocks = vi.hoisted(() => ({ apiFetcher: vi.fn() }));
vi.mock('@/lib/api/fetcher', () => ({ apiFetcher: mocks.apiFetcher }));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

type WrapperProps = { children: ReactNode };

const wrapper = ({ children }: WrapperProps) => (
  <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>{children}</SWRConfig>
);

describe.each([
  ['useUser', useUser, '/api/user'],
  ['useTeam', useTeam, '/api/team']
])('%s', (_, useData, key) => {
  it.each([[{ id: 1 }], [null]])('reads %o from its API route', async (data) => {
    mocks.apiFetcher.mockResolvedValue(data);
    const { result } = renderHook(() => useData(), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual(data));
    expect(mocks.apiFetcher.mock.lastCall?.[0]).toBe(key);
  });
});

describe('useRevalidatingAction', () => {
  async function submit(outcome: ActionState) {
    mocks.apiFetcher.mockResolvedValue({ id: 1 });
    const action = vi.fn().mockResolvedValue(outcome);
    const { result } = renderHook(
      () => ({ user: useUser(), form: useRevalidatingAction(action, '/api/user') }),
      { wrapper }
    );
    await waitFor(() => expect(result.current.user.data).toEqual({ id: 1 }));
    const loads = mocks.apiFetcher.mock.calls.length;
    await act(async () => {
      startTransition(() => result.current.form[1](new FormData()));
    });
    await waitFor(() => expect(result.current.form[0]).toEqual(outcome));
    return mocks.apiFetcher.mock.calls.length - loads;
  }

  it('reloads the key after a successful action', async () => {
    expect(await submit({ success: 'Saved' })).toBe(1);
  });

  it('keeps the cached data when the action fails', async () => {
    expect(await submit({ error: 'Invalid' })).toBe(0);
  });
});
