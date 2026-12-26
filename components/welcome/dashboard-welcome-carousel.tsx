"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, Pause, Play, type LucideIcon } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import useEmblaCarousel from "embla-carousel-react";

import { Button } from "@/components/ui/button";

const ROTATION_INTERVAL = 10000;

type EmblaApi = ReturnType<typeof useEmblaCarousel>[1];

function useCarouselSelection(emblaApi: EmblaApi) {
  const [selectedIndex, setSelectedIndex] = useState(0);

  const updateSelection = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    updateSelection();
    emblaApi.on("select", updateSelection);
    emblaApi.on("reInit", updateSelection);

    return () => {
      emblaApi.off("select", updateSelection);
      emblaApi.off("reInit", updateSelection);
    };
  }, [emblaApi, updateSelection]);

  const snapCount = emblaApi?.scrollSnapList().length ?? 0;
  return { selectedIndex, snapCount };
}

/** Advances the carousel on a timer unless `suspended`, motion is reduced, or the page is hidden. */
function useAutoRotation(emblaApi: EmblaApi, selectedIndex: number, suspended: boolean) {
  const [reducedMotion, setReducedMotion] = useState(true);
  const [pageVisible, setPageVisible] = useState(false);

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setReducedMotion(motionPreference.matches);
    const updateVisibility = () => setPageVisible(!document.hidden);
    updateMotion();
    updateVisibility();
    motionPreference.addEventListener("change", updateMotion);
    document.addEventListener("visibilitychange", updateVisibility);
    return () => {
      motionPreference.removeEventListener("change", updateMotion);
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, []);

  useEffect(() => {
    if (!emblaApi || suspended || reducedMotion || !pageVisible) {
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
  }, [emblaApi, selectedIndex, suspended, reducedMotion, pageVisible]);

  return reducedMotion;
}

type CarouselState = {
  emblaApi: EmblaApi;
  selectedIndex: number;
  snapCount: number;
  paused: boolean;
  showPause: boolean;
  togglePause: () => void;
};

const CarouselContext = createContext<CarouselState | null>(null);

function useCarousel() {
  const state = useContext(CarouselContext);
  if (!state) throw new Error("useCarousel must be used within the carousel");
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
          priority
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

function SlideDots() {
  const t = useTranslations("Introduction");
  const { emblaApi, selectedIndex, snapCount } = useCarousel();
  return (
    <div className="flex items-center gap-2">
      {Array.from({ length: snapCount }, (_, index) => (
        <button
          key={index}
          type="button"
          onClick={() => emblaApi?.scrollTo(index)}
          aria-label={`${t("slideLabel")} ${index + 1}`}
          aria-current={selectedIndex === index ? "true" : undefined}
          className={`h-2.5 rounded-full transition-colors ${
            selectedIndex === index
              ? "w-6 bg-brand-600 dark:bg-brand-400"
              : "w-2.5 bg-gray-300 hover:bg-gray-400 dark:bg-gray-600 dark:hover:bg-gray-500"
          }`}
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
  const { emblaApi, selectedIndex, snapCount, paused, showPause, togglePause } = useCarousel();
  return (
    <div className="mt-6 flex items-center justify-between gap-4">
      {showPause && (
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={togglePause}
          aria-label={paused ? t("carouselResume") : t("carouselPause")}
        >
          {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
        </Button>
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
    breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } },
  });
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const { selectedIndex, snapCount } = useCarouselSelection(emblaApi);
  const reducedMotion = useAutoRotation(emblaApi, selectedIndex, paused || hovered || focused);
  const carousel: CarouselState = {
    emblaApi,
    selectedIndex,
    snapCount,
    paused,
    showPause: !reducedMotion,
    togglePause: () => setPaused((value) => !value),
  };

  return (
    <CarouselContext.Provider value={carousel}>
      <section
        aria-label={t("eyebrow")}
        aria-roledescription={t("carouselDescription")}
        className="mx-auto w-4/5 max-w-[44.8rem] px-4 py-6 sm:px-6 sm:py-8"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
        }}
      >
        <div className="overflow-hidden" ref={emblaRef} onTouchStart={() => setPaused(true)}>
          <div className="flex touch-pan-y">
            <Slide position={1}>
              <IntroSlide />
            </Slide>
            <Slide position={2}>
              <StorySlide />
            </Slide>
            <Slide position={3}>
              <CtaSlide />
            </Slide>
          </div>
        </div>

        <CarouselControls />
      </section>
    </CarouselContext.Provider>
  );
}
