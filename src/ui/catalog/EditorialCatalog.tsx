import { useEffect, useState, type ReactNode } from 'react';
import { formatLocaleDate } from '../../application/locale';
import type { Story } from '../../domain/story';
import { useLocale } from '../chrome/LocaleContext';

export type CatalogStat = { value: number | string; label: string };

type Props = {
  /** Every story on this page, unfiltered: the hero is the newest of these. */
  all: Story[];
  /** Stories that match the current search and filters, in display order. */
  stories: Story[];
  /** True once the visitor searches or filters: the page shows plain results. */
  filtering: boolean;
  onSelect: (id: string) => void;
  /** Search box, filter toggle and filter panel, owned by the app. */
  toolbar: ReactNode;
  title: string;
  intro: string;
  /** Headline numbers under the intro. */
  stats: CatalogStat[];
  /** Hero labels, e.g. "Latest research" and "Read the research". */
  latestLabel: string;
  readLabel: string;
  /** Heading above the grid, e.g. "All research". */
  allLabel: string;
  /** Optional small label on a card's photo, e.g. "ICE at Global Stage". */
  badge?: (story: Story) => string | null;
  /** Hero layout: full-width photo (default) or text beside the photo. */
  heroStyle?: 'full' | 'split';
  /** Full-photo hero only: roll through this many of the newest stories. */
  slides?: number;
};

/**
 * Editorial catalog page (Research and Stories): a full-width photo of the
 * newest story, the page title with headline numbers, a featured grid, then
 * the rest. While searching it shows only the matching cards.
 */
export function EditorialCatalog({
  all,
  stories,
  filtering,
  onSelect,
  toolbar,
  title,
  intro,
  stats,
  latestLabel,
  readLabel,
  allLabel,
  badge,
  heroStyle = 'full',
  slides = 1,
}: Props) {
  const { copy, locale } = useLocale();
  const latest = all.reduce<Story | undefined>(
    (newest, story) => (newest === undefined || story.date > newest.date ? story : newest),
    undefined,
  );
  const showFeature = !filtering && latest !== undefined;
  const slideshow = heroStyle === 'full' && slides > 1;
  const heroStories = slideshow ? [...all].sort((a, b) => b.date.localeCompare(a.date)).slice(0, slides) : [];
  // A single hero is left out of the grid; a slideshow's stories all stay in "All stories".
  const listed = showFeature && !slideshow ? stories.filter((story) => story.id !== latest.id) : stories;
  const featured = showFeature ? listed.slice(0, 5) : [];
  // The big card is always a regular story, not a badged special card.
  const bigIndex = featured.findIndex((story) => !badge?.(story));
  if (bigIndex > 0) featured.unshift(...featured.splice(bigIndex, 1));
  const rest = showFeature ? listed.slice(5) : listed;
  const meta = (story: Story) => `${formatLocaleDate(story.date, locale)} · ${story.location.name}`;

  return (
    <div className="editorial-page">
      {showFeature && slideshow ? (
        <HeroSlideshow
          stories={heroStories}
          meta={meta}
          latestLabel={latestLabel}
          readLabel={readLabel}
          onSelect={onSelect}
        />
      ) : showFeature ? (
        <section className={heroStyle === 'split' ? 'editorial-hero is-split' : 'editorial-hero'}>
          {(latest.cover ?? latest.images[0]) ? <img src={latest.cover ?? latest.images[0]} alt="" /> : null}
          <div className="editorial-hero-text">
            <p className="editorial-kicker">
              {latestLabel} · {meta(latest)}
            </p>
            <h2>{latest.title}</h2>
            <p className="editorial-hero-summary">{latest.summary}</p>
            <button type="button" className="editorial-hero-button" onClick={() => onSelect(latest.id)}>
              {readLabel} <span aria-hidden="true">→</span>
            </button>
          </div>
        </section>
      ) : null}

      <div className="editorial-wrap">
        <section className="editorial-intro">
          <h1>{title}</h1>
          <p>{intro}</p>
        </section>

        <section className="editorial-numbers" aria-label={title}>
          {stats.map((stat) => (
            <div key={stat.label}>
              <b>{stat.value}</b>
              <span>{stat.label}</span>
            </div>
          ))}
        </section>

        <div className="editorial-toolbar">
          <h2>
            {allLabel}
            {filtering ? (
              <span className="editorial-count">
                {stories.length} {copy.resultsWord}
              </span>
            ) : null}
          </h2>
          {toolbar}
        </div>

        {stories.length === 0 ? (
          <div className="empty">
            <p>{copy.noStories}</p>
          </div>
        ) : null}

        {featured.length > 0 ? (
          <div className="editorial-featured">
            {featured.map((story, index) => (
              <EditorialCard
                key={story.id}
                story={story}
                meta={meta(story)}
                badge={badge?.(story) ?? null}
                big={index === 0}
                onSelect={onSelect}
              />
            ))}
          </div>
        ) : null}

        {rest.length > 0 ? (
          <div className="editorial-grid">
            {rest.map((story) => (
              <EditorialCard
                key={story.id}
                story={story}
                meta={meta(story)}
                badge={badge?.(story) ?? null}
                onSelect={onSelect}
              />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Seconds each story stays on screen before the slideshow moves on. */
const SLIDE_SECONDS = 7;

/**
 * Full-photo hero that rolls through the newest stories: crossfade with a
 * slow zoom, dots and arrows to move by hand, paused while the pointer or
 * keyboard focus is on it, and no automatic rolling for reduced motion.
 */
function HeroSlideshow({
  stories,
  meta,
  latestLabel,
  readLabel,
  onSelect,
}: {
  stories: Story[];
  meta: (story: Story) => string;
  latestLabel: string;
  readLabel: string;
  onSelect: (id: string) => void;
}) {
  const { copy } = useLocale();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = stories.length;
  const go = (step: number) => setActive((current) => (current + step + count) % count);

  useEffect(() => {
    const reduce =
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (paused || reduce || count < 2) return;
    const timer = window.setTimeout(() => go(1), SLIDE_SECONDS * 1000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, paused, count]);

  return (
    <section
      className="editorial-hero is-slideshow"
      aria-roledescription="carousel"
      aria-label={latestLabel}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
      }}
    >
      {stories.map((story, index) => {
        const on = index === active;
        const image = story.cover ?? story.images[0];
        return (
          <div
            key={story.id}
            className={on ? 'editorial-slide is-active' : 'editorial-slide'}
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} / ${count}`}
            aria-hidden={!on}
          >
            {image ? <img src={image} alt="" /> : null}
            <div className="editorial-hero-text">
              <p className="editorial-kicker">
                {index === 0 ? `${latestLabel} · ` : ''}
                {meta(story)}
              </p>
              <h2>{story.title}</h2>
              <p className="editorial-hero-summary">{story.summary}</p>
              <button
                type="button"
                className="editorial-hero-button"
                tabIndex={on ? 0 : -1}
                onClick={() => onSelect(story.id)}
              >
                {readLabel} <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        );
      })}
      <div className="editorial-slide-controls">
        <button type="button" className="editorial-slide-arrow" aria-label={copy.previousStory} onClick={() => go(-1)}>
          <span aria-hidden="true">←</span>
        </button>
        <div className="editorial-slide-dots">
          {stories.map((story, index) => (
            <button
              key={story.id}
              type="button"
              className={index === active ? 'editorial-slide-dot is-active' : 'editorial-slide-dot'}
              aria-label={`${copy.showStory} ${index + 1}: ${story.title}`}
              aria-current={index === active ? 'true' : undefined}
              onClick={() => setActive(index)}
            >
              {index === active && !paused ? (
                <span className="editorial-slide-progress" key={active} style={{ animationDuration: `${SLIDE_SECONDS}s` }} />
              ) : null}
            </button>
          ))}
        </div>
        <button type="button" className="editorial-slide-arrow" aria-label={copy.nextStory} onClick={() => go(1)}>
          <span aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  );
}

function EditorialCard({
  story,
  meta,
  badge,
  big = false,
  onSelect,
}: {
  story: Story;
  meta: string;
  badge: string | null;
  big?: boolean;
  onSelect: (id: string) => void;
}) {
  return (
    <button
      type="button"
      className={big ? 'editorial-card is-big' : 'editorial-card'}
      onClick={() => onSelect(story.id)}
    >
      <span className="editorial-card-photo">
        {(story.cover ?? story.images[0]) ? (
          <img loading="lazy" decoding="async" src={story.cover ?? story.images[0]} alt="" />
        ) : null}
        {badge ? <span className="editorial-badge">{badge}</span> : null}
      </span>
      <span className="editorial-card-meta">{meta}</span>
      <span className="editorial-card-title">{story.title}</span>
      {big ? <span className="editorial-card-summary">{story.summary}</span> : null}
    </button>
  );
}
