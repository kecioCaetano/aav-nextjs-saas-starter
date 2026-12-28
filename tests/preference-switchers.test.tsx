// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import type { ComponentType } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FontScaleSwitcher } from '@/components/preferences/FontScaleSwitcher';
import { LanguageSwitcher } from '@/components/preferences/LanguageSwitcher';
import messages from '@/messages/en.json';
import { FontScaleProvider } from '@/src/font-scale/FontScaleProvider';

const mocks = vi.hoisted(() => ({ refresh: vi.fn(), setFontScale: vi.fn(), setLocale: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock('@/src/font-scale/actions', () => ({ setFontScale: mocks.setFontScale }));
vi.mock('@/src/i18n/actions', () => ({ setLocale: mocks.setLocale }));

beforeEach(() => {
  vi.resetAllMocks();
});
afterEach(cleanup);

function renderSwitcher(Switcher: ComponentType) {
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <FontScaleProvider scale="normal">
        <Switcher />
      </FontScaleProvider>
    </NextIntlClientProvider>
  );
  return screen.getByRole('combobox');
}

describe.each([
  ['font scale', FontScaleSwitcher, mocks.setFontScale, 'large'],
  ['language', LanguageSwitcher, mocks.setLocale, 'es']
])('%s switcher', (_, Switcher, action, value) => {
  it('is disabled while saving, then refreshes the page', async () => {
    let finish = () => {};
    action.mockReturnValue(new Promise<void>((resolve) => { finish = resolve; }));
    const select = renderSwitcher(Switcher);

    await userEvent.selectOptions(select, value);
    expect(action).toHaveBeenCalledExactlyOnceWith(value);
    expect(select).toBeDisabled();
    expect(mocks.refresh).not.toHaveBeenCalled();

    finish();
    await waitFor(() => expect(select).toBeEnabled());
    expect(mocks.refresh).toHaveBeenCalledOnce();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows an error when saving fails and clears it on the next attempt', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    action.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce(undefined);
    const select = renderSwitcher(Switcher);

    await userEvent.selectOptions(select, value);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(mocks.refresh).not.toHaveBeenCalled();

    await userEvent.selectOptions(select, value);
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(mocks.refresh).toHaveBeenCalledOnce();
    consoleError.mockRestore();
  });
});
