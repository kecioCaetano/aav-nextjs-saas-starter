// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, test, vi } from 'vitest';
import { DashboardWelcomeCarousel } from '@/components/welcome/DashboardWelcomeCarousel';
import messages from '@/messages/en.json';

const carousel = vi.hoisted(() => ({ index: 0, listeners: new Map<string, Set<() => void>>() }));
const api = vi.hoisted(() => ({
  selectedScrollSnap: () => carousel.index,
  scrollSnapList: () => [0, 1, 2],
  scrollTo: vi.fn(),
  scrollNext: vi.fn(),
  scrollPrev: vi.fn(),
  canScrollNext: () => carousel.index < 2,
  on: (event: string, listener: () => void) => {
    carousel.listeners.set(event, new Set(carousel.listeners.get(event)).add(listener));
  },
  off: (event: string, listener: () => void) => {
    carousel.listeners.get(event)?.delete(listener);
  }
}));
vi.mock('embla-carousel-react', () => ({ default: () => [() => {}, api] }));

const copy = messages.Introduction;
const ROTATION_INTERVAL = 10_000;
const motion = { isReduced: false, target: new EventTarget() };
let isPageHidden = false;

const dot = (position: number) => screen.getByRole('button', { name: `${copy.slideLabel} ${position}` });
const listenerCount = () => [...carousel.listeners.values()].reduce((total, { size }) => total + size, 0);
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

function select(index: number) {
  carousel.index = index;
  act(() => carousel.listeners.get('select')?.forEach((listener) => listener()));
}
function setReducedMotion(isReduced: boolean) {
  motion.isReduced = isReduced;
  act(() => motion.target.dispatchEvent(new Event('change')));
}
function setPageHidden(isHidden: boolean) {
  isPageHidden = isHidden;
  act(() => document.dispatchEvent(new Event('visibilitychange')));
}
const renderCarousel = () =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <DashboardWelcomeCarousel />
    </NextIntlClientProvider>
  );

beforeEach(() => {
  vi.clearAllMocks();
  carousel.index = 0;
  carousel.listeners.clear();
  motion.isReduced = false;
  motion.target = new EventTarget();
  isPageHidden = false;
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => isPageHidden);
  vi.stubGlobal('matchMedia', () => ({
    get matches() { return motion.isReduced; },
    addEventListener: motion.target.addEventListener.bind(motion.target),
    removeEventListener: motion.target.removeEventListener.bind(motion.target)
  }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test('offers one dot per slide and toggles rotation', async () => {
  renderCarousel();
  expect(dot(1)).toHaveAttribute('aria-current', 'true');
  expect(screen.getByRole('button', { name: copy.carouselPrevious })).toBeDisabled();

  await userEvent.click(dot(3));
  expect(api.scrollTo).toHaveBeenCalledWith(2);

  await userEvent.click(screen.getByRole('button', { name: copy.carouselPause }));
  expect(screen.getByRole('button', { name: copy.carouselResume })).toBeInTheDocument();
});

test('follows the selected slide and unsubscribes on unmount', () => {
  const { unmount } = renderCarousel();
  select(2);
  expect(dot(3)).toHaveAttribute('aria-current', 'true');
  expect(dot(1)).not.toHaveAttribute('aria-current');
  expect(screen.getByRole('button', { name: copy.carouselNext })).toBeDisabled();

  unmount();
  expect(listenerCount()).toBe(0);
});

describe('rotation', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('advances after the interval and returns to the start from the last slide', () => {
    renderCarousel();
    wait(ROTATION_INTERVAL - 1);
    expect(api.scrollNext).not.toHaveBeenCalled();
    wait(1);
    expect(api.scrollNext).toHaveBeenCalledOnce();

    select(2);
    wait(ROTATION_INTERVAL);
    expect(api.scrollTo).toHaveBeenCalledWith(0);
  });

  it('stops while the page is hidden', () => {
    renderCarousel();
    setPageHidden(true);
    wait(ROTATION_INTERVAL);
    expect(api.scrollNext).not.toHaveBeenCalled();

    setPageHidden(false);
    wait(ROTATION_INTERVAL);
    expect(api.scrollNext).toHaveBeenCalledOnce();
  });

  it.each([
    ['hovered', fireEvent.mouseEnter, fireEvent.mouseLeave],
    ['focused', fireEvent.focus, fireEvent.blur]
  ])('stops while the carousel is %s', (_, start, stop) => {
    renderCarousel();
    const region = screen.getByRole('region', { name: copy.eyebrow });
    start(region);
    wait(ROTATION_INTERVAL);
    expect(api.scrollNext).not.toHaveBeenCalled();

    stop(region);
    wait(ROTATION_INTERVAL);
    expect(api.scrollNext).toHaveBeenCalledOnce();
  });

  it('stops, and hides its button, when reduced motion is turned on', () => {
    renderCarousel();
    expect(screen.getByRole('button', { name: copy.carouselPause })).toBeInTheDocument();
    setReducedMotion(true);
    expect(screen.queryByRole('button', { name: copy.carouselPause })).not.toBeInTheDocument();
    wait(ROTATION_INTERVAL);
    expect(api.scrollNext).not.toHaveBeenCalled();
  });
});

test('renders every control on the server, so none appears later', () => {
  const html = renderToString(
    <NextIntlClientProvider locale="en" messages={messages}>
      <DashboardWelcomeCarousel />
    </NextIntlClientProvider>
  );
  expect(html.match(new RegExp(`<button[^>]*aria-label="${copy.slideLabel} \\d"`, 'g'))).toHaveLength(3);
});
