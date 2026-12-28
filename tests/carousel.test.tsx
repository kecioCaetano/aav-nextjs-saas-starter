// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { DashboardWelcomeCarousel } from '@/components/welcome/DashboardWelcomeCarousel';
import messages from '@/messages/en.json';

const api = vi.hoisted(() => ({
  selectedScrollSnap: () => 0,
  scrollSnapList: () => [0, 1, 2],
  scrollTo: vi.fn(),
  scrollNext: vi.fn(),
  scrollPrev: vi.fn(),
  canScrollNext: () => true,
  on: () => {},
  off: () => {}
}));
vi.mock('embla-carousel-react', () => ({ default: () => [() => {}, api] }));

const copy = messages.Introduction;

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('offers one dot per slide and toggles rotation', async () => {
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <DashboardWelcomeCarousel />
    </NextIntlClientProvider>
  );
  const dot = (position: number) => screen.getByRole('button', { name: `${copy.slideLabel} ${position}` });
  expect(dot(1)).toHaveAttribute('aria-current', 'true');
  expect(screen.getByRole('button', { name: copy.carouselPrevious })).toBeDisabled();

  await userEvent.click(dot(3));
  expect(api.scrollTo).toHaveBeenCalledWith(2);

  await userEvent.click(screen.getByRole('button', { name: copy.carouselPause }));
  expect(screen.getByRole('button', { name: copy.carouselResume })).toBeInTheDocument();
});
