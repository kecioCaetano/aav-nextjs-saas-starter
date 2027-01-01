"use client";

import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore } from "react";
import type { FocusEvent, ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import useEmblaCarousel from "embla-carousel-react";

import { Button } from "@/components/ui/button";

const ROTATION_INTERVAL = 10000;
const SLIDE_COUNT = 3;

type EmblaApi = ReturnType<typeof useEmblaCarousel>[1];

function useCarouselSelection(emblaApi: EmblaApi) {
  // Memoized because a new function would make React subscribe again.
  const subscribe = useCallback((onChange: () => void) => {
    emblaApi?.on("select", onChange);
    emblaApi?.on("reInit", onChange);

    return () => {
      emblaApi?.off("select", onChange);
      emblaApi?.off("reInit", onChange);
    };
  }, [emblaApi]);

  const selectedIndex = useSyncExternalStore(subscribe, () => emblaApi?.selectedScrollSnap() ?? 0, () => 0);
  const snapCount = useSyncExternalStore(subscribe, () => emblaApi?.scrollSnapList().length ?? SLIDE_COUNT, () => SLIDE_COUNT);
  return { selectedIndex, snapCount };
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeToMotion(onChange: () => void) {
  const motionPreference = window.matchMedia(REDUCED_MOTION_QUERY);
  motionPreference.addEventListener("change", onChange);
  return () => motionPreference.removeEventListener("change", onChange);
}

function subscribeToVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

/** Advances the carousel on a timer unless `isSuspended`, motion is reduced, or the page is hidden. */
function useAutoRotation(emblaApi: EmblaApi, selectedIndex: number, isSuspended: boolean) {
  // The server knows neither, so it renders the carousel without rotation.
  const hasReducedMotion = useSyncExternalStore(
    subscribeToMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => true,
  );
  const isPageVisible = useSyncExternalStore(subscribeToVisibility, () => !document.hidden, () => false);

  useEffect(() => {
    if (!emblaApi || isSuspended || hasReducedMotion || !isPageVisible) {
      return;
    }

    const timer = window.setTimeout(() => {
      if (emblaApi.canScrollNext()) {
        emblaApi.scrollNext();
      } else {
        emblaApi.scrollTo(0);
      }
    }, ROTATION_INTERVAL);
    return () => window.clearTimeout(timer);
  }, [emblaApi, selectedIndex, isSuspended, hasReducedMotion, isPageVisible]);

  return hasReducedMotion;
}

type CarouselState = {
  emblaApi: EmblaApi;
  selectedIndex: number;
  snapCount: number;
  isPaused: boolean;
  canPause: boolean;
  togglePause: () => void;
};

const CarouselContext = createContext<CarouselState | null>(null);
const CarouselProvider = CarouselContext.Provider;

function useCarousel() {
  const state = useContext(CarouselContext);
  if (!state) throw new Error("useCarousel must be used within CarouselProvider");
  return state;
}

type SlideProps = { position: number; children: ReactNode };

function Slide({ position, children }: SlideProps) {
  const t = useTranslations("Introduction");
  const { selectedIndex } = useCarousel();
  return (
    <article
      role="group"
      aria-roledescription={t("slideDescription")}
      aria-label={`${t("slideLabel")} ${position}`}
      aria-hidden={selectedIndex !== position - 1}
      className="min-w-0 flex-[0_0_100%]"
    >
      {children}
    </article>
  );
}

function IntroSlide() {
  const t = useTranslations("Introduction");
  return (
    <div className="grid items-center gap-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-eyebrow text-eyebrow">
          {t("eyebrow")}
        </p>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-heading sm:text-4xl">
          {t("headline")}
          <span className="block text-brand-500">
            {t("headlineAccent")}
          </span>
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-7 text-body-copy">
          {t("lead")}
        </p>
      </div>
      <figure className="overflow-hidden rounded-3xl border border-border bg-card shadow-xl">
        <Image
          src="/images/introduction/prolerizer-new.jpeg"
          alt={t("modernImageAlt")}
          width={563}
          height={452}
          preload
          loading="eager"
          fetchPriority="high"
          sizes="(min-width: 1024px) 44rem, 80vw"
          className="aspect-[16/9] w-full object-cover"
        />
        <figcaption className="flex items-center gap-3 p-5 text-sm font-medium text-label">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full bg-brand-500"
            aria-hidden="true"
          />
          {t("imageCaption")}
        </figcaption>
      </figure>
    </div>
  );
}

function StorySlide() {
  const t = useTranslations("Introduction");
  return (
    <div className="grid gap-6">
      <div className="grid grid-cols-2 items-start gap-4">
        <figure className="overflow-hidden rounded-2xl border border-border bg-muted">
          <Image
            src="/images/introduction/prolerizer.jpeg"
            alt={t("historicPlantAlt")}
            width={517}
            height={415}
            sizes="(min-width: 1024px) 22rem, 40vw"
            className="aspect-[4/3] w-full object-cover"
          />
        </figure>
        <figure className="mt-8 overflow-hidden rounded-2xl border border-border bg-muted sm:mt-12">
          <Image
            src="/images/introduction/prolerizer2.jpeg"
            alt={t("historicYardAlt")}
            width={600}
            height={480}
            sizes="(min-width: 1024px) 22rem, 40vw"
            className="aspect-[4/3] w-full object-cover"
          />
        </figure>
      </div>
      <div>
        <p className="text-sm font-semibold uppercase tracking-eyebrow text-eyebrow">
          {t("storyEyebrow")}
        </p>
        <h2 className="mt-4 text-3xl font-bold tracking-tight text-heading sm:text-4xl">
          {t("storyTitle")}
        </h2>
        <p className="mt-5 text-base leading-7 text-body-copy">
          {t("storyFirst")}
        </p>
        <p className="mt-4 text-base leading-7 text-body-copy">
          {t("storySecond")}
        </p>
      </div>
    </div>
  );
}

function CtaSlide() {
  const t = useTranslations("Introduction");
  return (
    <div className="flex min-h-[25.6rem] items-center">
      <div className="w-full rounded-3xl border border-brand-200 bg-brand-50 p-6 dark:border-brand-900 dark:bg-brand-950/30 sm:p-9">
        <p className="text-sm font-semibold uppercase tracking-eyebrow text-brand-700 dark:text-brand-400">
          {t("ctaEyebrow")}
        </p>
        <h2 className="mt-4 break-words text-3xl font-bold tracking-tight text-heading sm:text-4xl">
          {t("ctaTitle")}
        </h2>
        <p className="mt-5 text-base leading-7 text-body-copy">
          {t("ctaDescription")}
        </p>
      </div>
    </div>
  );
}

function Slides() {
  return (
    <>
      <Slide position={1}>
        <IntroSlide />
      </Slide>
      <Slide position={2}>
        <StorySlide />
      </Slide>
      <Slide position={3}>
        <CtaSlide />
      </Slide>
    </>
  );
}

type SlideDotProps = { position: number; isSelected: boolean; onClick: () => void };

function SlideDot({ position, isSelected, onClick }: SlideDotProps) {
  const t = useTranslations("Introduction");
  const stateClassName = isSelected
    ? "w-6 bg-brand-600 dark:bg-brand-400"
    : "w-2.5 bg-gray-300 hover:bg-gray-400 dark:bg-gray-600 dark:hover:bg-gray-500";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${t("slideLabel")} ${position}`}
      aria-current={isSelected ? "true" : undefined}
      className={`h-2.5 rounded-full transition-colors ${stateClassName}`}
    />
  );
}

function SlideDots() {
  const { emblaApi, selectedIndex, snapCount } = useCarousel();
  return (
    <div className="flex items-center gap-2">
      {Array.from({ length: snapCount }, (_, index) => (
        <SlideDot
          key={index}
          position={index + 1}
          isSelected={selectedIndex === index}
          onClick={() => emblaApi?.scrollTo(index)}
        />
      ))}
    </div>
  );
}

type StepButtonProps = {
  onClick: () => void;
  disabled: boolean;
  label: string;
  icon: LucideIcon;
};

function StepButton({
  onClick,
  disabled,
  label,
  icon: Icon,
}: StepButtonProps) {
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
    >
      <Icon aria-hidden="true" />
    </Button>
  );
}

function CarouselControls() {
  const t = useTranslations("Introduction");
  const { emblaApi, selectedIndex, snapCount, isPaused, canPause, togglePause } = useCarousel();
  return (
    <div className="mt-6 flex items-center justify-between gap-4">
      {canPause ? (
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={togglePause}
          aria-label={isPaused ? t("carouselResume") : t("carouselPause")}
        >
          {isPaused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
        </Button>
      ) : (
        // Keeps the other controls in place until the browser says that motion is allowed.
        <span className="size-9" aria-hidden="true" />
      )}
      <StepButton
        onClick={() => emblaApi?.scrollPrev()}
        disabled={selectedIndex === 0}
        label={t("carouselPrevious")}
        icon={ArrowLeft}
      />
      <SlideDots />
      <StepButton
        onClick={() => emblaApi?.scrollNext()}
        disabled={selectedIndex === snapCount - 1}
        label={t("carouselNext")}
        icon={ArrowRight}
      />
    </div>
  );
}

export function DashboardWelcomeCarousel() {
  const t = useTranslations("Introduction");
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: false,
    breakpoints: { [REDUCED_MOTION_QUERY]: { duration: 0 } },
  });
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const { selectedIndex, snapCount } = useCarouselSelection(emblaApi);
  const hasReducedMotion = useAutoRotation(emblaApi, selectedIndex, isPaused || isHovered || isFocused);
  const carousel: CarouselState = {
    emblaApi,
    selectedIndex,
    snapCount,
    isPaused,
    canPause: !hasReducedMotion,
    togglePause: () => setIsPaused((value) => !value),
  };

  function handleBlur(event: FocusEvent<HTMLElement>) {
    if (!event.currentTarget.contains(event.relatedTarget)) setIsFocused(false);
  }

  return (
    <CarouselProvider value={carousel}>
      <section
        aria-label={t("eyebrow")}
        aria-roledescription={t("carouselDescription")}
        className="mx-auto w-4/5 max-w-[44.8rem] px-4 py-6 sm:px-6 sm:py-8"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onFocus={() => setIsFocused(true)}
        onBlur={handleBlur}
      >
        <div className="overflow-hidden" ref={emblaRef} onTouchStart={() => setIsPaused(true)}>
          <div className="flex touch-pan-y">
            <Slides />
          </div>
        </div>

        <CarouselControls />
      </section>
    </CarouselProvider>
  );
}
