import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";

import { Button } from "@/components/ui/button";

type GetStartedButtonProps = { className?: string };

function GetStartedButton({ className }: GetStartedButtonProps) {
  const intro = useTranslations("Introduction");
  return (
    <Button asChild size="lg" className={className}>
      <Link href="/sign-up">
        {intro("getStarted")}
        <ArrowRight className="h-4 w-4" />
      </Link>
    </Button>
  );
}

function HeroCopy() {
  const intro = useTranslations("Introduction");
  return (
    <div>
      <p className="eyebrow">
        {intro("eyebrow")}
      </p>
      <h1
        id="hero-heading"
        className="title-hero mt-5"
      >
        <span className="text-hint">{intro("headline")}</span>
        <span className="block">
          {intro("headlineAccent")}
        </span>
      </h1>
      <p className="mt-6 max-w-xl text-lg leading-8 text-body-copy">
        {intro("lead")}
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-4">
        <GetStartedButton />
        <Button asChild size="lg" variant="outline">
          <a href="#story">{intro("discoverStory")}</a>
        </Button>
      </div>
    </div>
  );
}

function HeroImage() {
  const intro = useTranslations("Introduction");
  return (
    <div className="relative">
      <div
        className="plate-hatch absolute -inset-y-8 left-1/3 -right-[50vw] bg-plate"
        aria-hidden="true"
      />
      <div className="relative border border-hairline bg-card">
        <Image
          src="/images/introduction/prolerizer-new.jpeg"
          alt={intro("modernImageAlt")}
          width={563}
          height={452}
          preload
          loading="eager"
          fetchPriority="high"
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="aspect-[5/4] w-full object-cover"
        />
        <div className="flex items-center gap-3 p-5">
          <span
            className="h-3 w-1.5 -skew-x-[30deg] bg-heading"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-label">
            {intro("imageCaption")}
          </p>
        </div>
      </div>
    </div>
  );
}

function HeroSection() {
  return (
    <section aria-labelledby="hero-heading"
      className="overflow-hidden py-16 lg:py-24"
    >
      <div
        className="mx-auto grid max-w-7xl items-center px-4 sm:px-6 gap-12 lg:grid-cols-2 lg:gap-16 lg:px-8"
      >
        <HeroCopy />
        <HeroImage />
      </div>
    </section>
  );
}

function StoryPhotos() {
  const intro = useTranslations("Introduction");
  return (
    <div className="grid grid-cols-2 items-start gap-4">
      <figure className="overflow-hidden border border-hairline bg-muted">
        <Image
          src="/images/introduction/prolerizer.jpeg"
          alt={intro("historicPlantAlt")}
          width={517}
          height={415}
          sizes="(min-width: 1024px) 25vw, 50vw"
          className="aspect-[5/4] w-full object-cover"
        />
      </figure>
      <figure className="mt-10 overflow-hidden border border-hairline bg-muted">
        <Image
          src="/images/introduction/prolerizer2.jpeg"
          alt={intro("historicYardAlt")}
          width={600}
          height={480}
          sizes="(min-width: 1024px) 25vw, 50vw"
          className="aspect-[5/4] w-full object-cover"
        />
      </figure>
    </div>
  );
}

function StorySection() {
  const intro = useTranslations("Introduction");
  return (
    <section aria-labelledby="story-heading"
      id="story"
      className="border-y border-hairline bg-card py-20 sm:py-32"
    >
      <div
        className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:items-center lg:gap-20 lg:px-8"
      >
        <StoryPhotos />
        <div>
          <p className="eyebrow">
            {intro("storyEyebrow")}
          </p>
          <h2 id="story-heading" className="title-page mt-4">
            {intro("storyTitle")}
          </h2>
          <p className="mt-6 text-base leading-7 text-body-copy">
            {intro("storyFirst")}
          </p>
          <p className="mt-4 text-base leading-7 text-body-copy">
            {intro("storySecond")}
          </p>
        </div>
      </div>
    </section>
  );
}

function CtaSection() {
  const intro = useTranslations("Introduction");
  return (
    <section aria-labelledby="cta-heading" className="plate-hatch bg-plate text-plate-foreground">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="lg:flex lg:items-end lg:justify-between lg:gap-12">
          <div className="max-w-2xl">
            <p className="eyebrow text-plate-muted!">
              {intro("ctaEyebrow")}
            </p>
            <h2 id="cta-heading" className="title-page mt-4 break-words">
              {intro("ctaTitle")}
            </h2>
            <p className="mt-4 text-base leading-7 text-plate-muted">
              {intro("ctaDescription")}
            </p>
          </div>
          <GetStartedButton className="mt-8 lg:mt-0" />
        </div>
      </div>
    </section>
  );
}

export function WelcomeContent() {
  return (
    <>
      <HeroSection />
      <StorySection />
      <CtaSection />
    </>
  );
}
