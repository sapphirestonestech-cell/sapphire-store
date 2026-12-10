"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import type { CampaignSummary } from "@/lib/campaigns";

const AUTOPLAY_MS = 8000;

function isInternal(href: string): boolean {
  return href.startsWith("/") && !href.startsWith("//");
}

function SlideImage({
  campaign,
  priority,
}: {
  campaign: CampaignSummary;
  priority: boolean;
}) {
  const hasMobile = Boolean(campaign.mobileImage);
  return (
    <picture>
      {hasMobile ? (
        <source
          media="(max-width: 767px)"
          srcSet={campaign.mobileImage?.url}
        />
      ) : null}
      <img
        src={campaign.desktopImage.url}
        alt={campaign.altText}
        width={2400}
        height={1200}
        fetchPriority={priority ? "high" : "auto"}
        loading={priority ? "eager" : "lazy"}
        draggable={false}
        className={`size-full select-none object-cover ${
          hasMobile ? "object-center" : "object-[100%_50%] md:object-center"
        }`}
      />
    </picture>
  );
}

function Slide({
  campaign,
  active,
  priority,
  swipedRef,
}: {
  campaign: CampaignSummary;
  active: boolean;
  priority: boolean;
  swipedRef: RefObject<boolean>;
}) {
  const content = (
    <span className="block size-full">
      <SlideImage campaign={campaign} priority={priority} />
    </span>
  );

  const href = campaign.linkHref;
  return (
    <div
      aria-hidden={!active}
      inert={!active}
      className={`absolute inset-0 transition-opacity duration-[250ms] ease-out ${
        active ? "opacity-100" : "opacity-0"
      }`}
      onClickCapture={(e) => {
        if (swipedRef.current) {
          e.preventDefault();
          swipedRef.current = false;
        }
      }}
    >
      {href ? (
        isInternal(href) ? (
          <Link href={href} className="block size-full" tabIndex={active ? 0 : -1}>
            {content}
          </Link>
        ) : (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="block size-full"
            tabIndex={active ? 0 : -1}
          >
            {content}
          </a>
        )
      ) : (
        content
      )}
    </div>
  );
}

function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {direction === "left" ? (
        <path d="M15 18l-6-6 6-6" />
      ) : (
        <path d="M9 6l6 6-6 6" />
      )}
    </svg>
  );
}

function PauseIcon({ paused }: { paused: boolean }) {
  if (paused) {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-4"
        fill="currentColor"
      >
        <path d="M8 5v14l11-7-11-7z" />
      </svg>
    );
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-4"
      fill="currentColor"
    >
      <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
    </svg>
  );
}

/**
 * Homepage promotion carousel — DESIGN.md §5, §7.1.
 *
 * One active promotion is a still hero (no controls, no movement). Two or
 * more become an auto-advancing carousel; hover, keyboard focus, a hidden
 * tab, the pause button or `prefers-reduced-motion` stops the movement.
 *
 * Height (client instruction, 2026-12-10: the full-bleed 2:1 banner read as
 * too tall): ~4:3 on phones and ~3:1 on desktop, capped at 480px, so the
 * first screen shows the shop content sooner. `object-cover` crops the
 * slide rather than distorting it.
 */
export function HeroCarousel({
  campaigns,
}: {
  campaigns: CampaignSummary[];
}) {
  const count = campaigns.length;
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [hidden, setHidden] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const pointerStart = useRef<number | null>(null);
  const swipedRef = useRef(false);

  const isCarousel = count > 1;
  const activeIndex = index >= count ? 0 : index;
  const autoPlaying =
    isCarousel && playing && !hovered && !focused && !hidden && !reduceMotion;

  const goTo = useCallback(
    (next: number) => {
      if (count === 0) return;
      setIndex(((next % count) + count) % count);
    },
    [count],
  );

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduceMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const update = () => setHidden(document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  useEffect(() => {
    if (!autoPlaying) return;
    const timer = window.setTimeout(() => goTo(activeIndex + 1), AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [autoPlaying, activeIndex, goTo]);

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    pointerStart.current = e.clientX;
    swipedRef.current = false;
  }

  function onPointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    if (pointerStart.current === null) return;
    const delta = e.clientX - pointerStart.current;
    pointerStart.current = null;
    if (Math.abs(delta) < 40) return;
    swipedRef.current = true;
    goTo(delta < 0 ? activeIndex + 1 : activeIndex - 1);
  }

  if (count === 0) return null;

  return (
    <section
      aria-label="Current promotions"
      aria-roledescription="carousel"
      className="relative isolate w-full overflow-hidden bg-app"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFocused(false);
        }
      }}
    >
      <div
        className="relative aspect-[4/3] w-full overflow-hidden md:aspect-[3/1] md:max-h-[480px]"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
      >
        {campaigns.map((campaign, i) => (
          <Slide
            key={campaign.id}
            campaign={campaign}
            active={i === activeIndex}
            priority={i === 0}
            swipedRef={swipedRef}
          />
        ))}

        {isCarousel ? (
          <>
            <div className="pointer-events-none absolute inset-x-3 top-1/2 flex -translate-y-1/2 items-center justify-between md:inset-x-5">
              <button
                type="button"
                aria-label="Previous promotion"
                onClick={() => goTo(activeIndex - 1)}
                className="pointer-events-auto inline-flex size-11 items-center justify-center rounded-pill border border-border-subtle bg-card/90 text-primary transition-colors duration-fast hover:bg-card focus-visible:outline-offset-4"
              >
                <Chevron direction="left" />
              </button>
              <button
                type="button"
                aria-label="Next promotion"
                onClick={() => goTo(activeIndex + 1)}
                className="pointer-events-auto inline-flex size-11 items-center justify-center rounded-pill border border-border-subtle bg-card/90 text-primary transition-colors duration-fast hover:bg-card focus-visible:outline-offset-4"
              >
                <Chevron direction="right" />
              </button>
            </div>

            <div className="absolute inset-x-0 bottom-3 flex justify-center px-3 md:bottom-4">
              <div className="flex items-center gap-1 rounded-pill border border-border-subtle bg-app/90 px-2 py-1.5 text-primary backdrop-blur-sm">
                {campaigns.map((campaign, i) => (
                  <button
                    key={campaign.id}
                    type="button"
                    aria-label={`Show promotion ${i + 1}: ${campaign.title}`}
                    aria-current={i === activeIndex ? "true" : undefined}
                    onClick={() => goTo(i)}
                    className="inline-flex size-11 items-center justify-center rounded-pill focus-visible:outline-offset-[-10px]"
                  >
                    <span
                      aria-hidden="true"
                      className={`block h-2 rounded-pill transition-[width,background-color] duration-fast ${
                        i === activeIndex
                          ? "w-6 bg-accent"
                          : "w-2 bg-primary/35"
                      }`}
                    />
                  </button>
                ))}

                {!reduceMotion ? (
                  <button
                    type="button"
                    aria-label={
                      playing ? "Pause promotions" : "Play promotions"
                    }
                    aria-pressed={!playing}
                    onClick={() => setPlaying((p) => !p)}
                    className="ml-1 inline-flex size-11 items-center justify-center rounded-pill border-l border-border-subtle text-primary focus-visible:outline-offset-[-10px]"
                  >
                    <PauseIcon paused={!playing} />
                  </button>
                ) : null}
              </div>
            </div>

            <p aria-live="polite" className="sr-only">
              Promotion {activeIndex + 1} of {count}:{" "}
              {campaigns[activeIndex]?.title}
            </p>
          </>
        ) : null}
      </div>
    </section>
  );
}
