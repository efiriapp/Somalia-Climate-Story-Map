import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { filterCatalog } from '../application/filter-catalog';
import { chromeCopy, formatLocaleDate, type Locale } from '../application/locale';
import { localizeStory } from '../application/localize-content';
import { storyMediaCredit } from '../application/media-source-credit';
import {
  labelForRelatedTarget,
  relatedTargetsForStory,
  type RelatedTarget,
} from '../application/related-links';
import { scrollPageToTop } from '../application/scroll-page-top';
import { stories as catalog } from '../content/stories';
import { defaultFilterCriteria, type ContentType, type FilterCriteria } from '../domain/story';
import { FilterPanel } from './chrome/FilterPanel';
import { AutoplayScroll } from './chrome/AutoplayScroll';
import { LocaleProvider } from './chrome/LocaleContext';
import { AutoplayProvider } from './chrome/AutoplayContext';
import { SiteFooter } from './chrome/SiteFooter';
import { ErrorBoundary } from './chrome/ErrorBoundary';
import { EditorialCatalog } from './catalog/EditorialCatalog';
import { GLOBAL_STAGE_CARD_ID, withGlobalStageCard } from '../application/global-stage-card';
import { ClimateImpactPage } from './catalog/ClimateImpactPage';
import { MediaSourceCredit } from './catalog/MediaSourceCredit';
import { MediaSources } from './catalog/MediaSources';
import { mediaSourceList, storyImages } from '../application/citations';
import { RelatedLinks } from './catalog/RelatedLinks';
import type { ClimateHazardId } from '../content/climate-impact';
import { NavIcon } from './chrome/NavIcon';

// Map pages load on demand so MapLibre and Leaflet stay out of the first download.
const GlobalStageMap = lazy(() =>
  import('./map/GlobalStageMap').then((module) => ({ default: module.GlobalStageMap })),
);
const StoryDetail = lazy(() =>
  import('./catalog/StoryDetail').then((module) => ({ default: module.StoryDetail })),
);
const FloodWatchPage = lazy(() =>
  import('./watch/FloodWatchPage').then((module) => ({ default: module.FloodWatchPage })),
);
const ForestWatchPage = lazy(() =>
  import('./watch/ForestWatchPage').then((module) => ({ default: module.ForestWatchPage })),
);
const DroughtWatchPage = lazy(() =>
  import('./watch/DroughtWatchPage').then((module) => ({ default: module.DroughtWatchPage })),
);
import type { Screen } from '../application/route';
import { useHashRoute } from './useHashRoute';
import { usePageMeta } from './usePageMeta';
import { useHeaderLayout } from './useHeaderLayout';

/** Stories shows ICE stories and ICE at Global Stage events together. */
const catalogTypesFor = (screen: Screen): ContentType[] =>
  screen === 'research' ? ['research-story'] : ['ice-story', 'global-stage'];


export default function App() {
  const [draft, setDraft] = useState<FilterCriteria>(defaultFilterCriteria);
  const [applied, setApplied] = useState<FilterCriteria>(defaultFilterCriteria);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const [route, navigate] = useHashRoute();
  const { screen, locale } = route;
  const selectedId = route.storyId;
  const impactHazard = route.hazard;
  const go = (patch: Partial<typeof route>) => navigate({ ...route, ...patch });
  const setLocale = (next: Locale) => go({ locale: next });
  const setSelectedId = (id: string | null) => go({ storyId: id });
  const setImpactHazard = (id: ClimateHazardId | null) => go({ hazard: id });
  const copy = chromeCopy(locale);

  const localizedCatalog = useMemo(
    () => catalog.map((story) => localizeStory(story, locale)),
    [locale],
  );
  const scoped = useMemo(
    () =>
      localizedCatalog.filter((story) => catalogTypesFor(screen).includes(story.type)),
    [localizedCatalog, screen],
  );
  // The Stories card for ICE at Global Stage uses the newest event's photo.
  const newestEventImage = useMemo(
    () =>
      scoped
        .filter((story) => story.type === 'global-stage' && story.images[0])
        .reduce<(typeof scoped)[number] | undefined>((a, b) => (!a || b.date > a.date ? b : a), undefined)
        ?.images[0],
    [scoped],
  );
  const matches = useMemo(() => {
    const found = filterCatalog(scoped, applied);
    // Stories page: ICE at Global Stage is one card that opens the globe.
    return screen === 'stories'
      ? withGlobalStageCard(found, {
          title: copy.globalStageTitle,
          summary: copy.globalStageBanner,
          image: newestEventImage ?? '/images/global-stage/global-stage-map.jpg',
          place: (count) => `${count} ${copy.globalStageEvents}`,
        })
      : found;
  }, [scoped, applied, screen, copy.globalStageTitle, copy.globalStageBanner, copy.globalStageEvents, newestEventImage]);
  const detail = selectedId ? localizedCatalog.find((story) => story.id === selectedId) : undefined;

  useLayoutEffect(() => {
    if (!selectedId) return;
    scrollPageToTop();
  }, [selectedId]);

  useLayoutEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  }, [locale]);

  // Full-width maps size themselves to the page minus its scrollbar (--sbw).
  useLayoutEffect(() => {
    const scroller = document.getElementById('root');
    if (!scroller) return;
    const measure = () =>
      document.documentElement.style.setProperty('--sbw', `${scroller.offsetWidth - scroller.clientWidth}px`);
    measure();
    // The scrollbar appears once content grows (data loading), so re-measure on size changes.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(scroller);
    if (scroller.firstElementChild) observer?.observe(scroller.firstElementChild);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [screen]);

  // On phones the pill menu scrolls sideways: keep the current page's pill in view.
  useLayoutEffect(() => {
    const menu = document.querySelector<HTMLElement>('.nav');
    const active = menu?.querySelector<HTMLElement>('button.active');
    if (!menu || !active || menu.scrollWidth <= menu.clientWidth) return;
    menu.scrollLeft = active.offsetLeft - (menu.clientWidth - active.offsetWidth) / 2;
  }, [screen]);

  const headerFit = useHeaderLayout(
    headerRef,
    [copy.navResearch, copy.stories, copy.climateImpact, copy.floodWatch, copy.droughtWatch, copy.forestWatch],
    copy.platformLines,
  );

  // The phone menu closes when the page or language changes, and on Escape.
  useEffect(() => {
    setMenuOpen(false);
  }, [screen, locale, selectedId, headerFit]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const openScreen = (next: Screen) => {
    go({ screen: next, storyId: null, hazard: null });
  };

  const relatedStoryTitle = (id: string) =>
    localizedCatalog.find((story) => story.id === id)?.title;

  const openRelated = (target: RelatedTarget) => {
    if (target.kind === 'hub') {
      go({ screen: 'climate-impact', storyId: null, hazard: null });
      return;
    }
    if (target.kind === 'hazard') {
      go({ screen: 'climate-impact', storyId: null, hazard: target.id });
      return;
    }
    const story = localizedCatalog.find((item) => item.id === target.id);
    if (!story) return;
    go({
      screen: story.type === 'research-story' ? 'research' : 'stories',
      storyId: story.id,
      hazard: null,
    });
  };

  const screenTitle: Record<Screen, string> = {
    research: copy.research,
    stories: copy.stories,
    'climate-impact': copy.climateImpact,
    'flood-watch': copy.floodWatch,
    'drought-watch': copy.droughtWatch,
    'forest-watch': copy.forestWatch,
    'global-stage': copy.globalStage,
  };

  usePageMeta({
    platform: copy.platform,
    title: detail?.title ?? (screen === 'stories' ? undefined : screenTitle[screen]),
    description: detail?.summary,
    image: detail?.images[0],
  });

  const researchRelatedLinks = detail
    ? relatedTargetsForStory(detail.id).map((target) => ({
        target,
        label: labelForRelatedTarget(
          target,
          copy,
          target.kind === 'story' ? relatedStoryTitle(target.id) : undefined,
        ),
      }))
    : [];

  const filtering =
    applied.query.trim() !== '' ||
    applied.region !== 'all' ||
    applied.district !== 'all' ||
    applied.themes.length > 0 ||
    applied.year !== 'all' ||
    applied.sdgs.length > 0 ||
    applied.sort !== 'newest';

  const searchInput = (
    <input
      className="search-input"
      aria-label={copy.search}
      value={draft.query}
      placeholder={copy.searchPlaceholder}
      onChange={(event) => {
        const next = { ...draft, query: event.target.value };
        setDraft(next);
        setApplied(next);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          setApplied(draft);
        }
      }}
    />
  );

  const filterPanel = (
    <FilterPanel
      stories={scoped}
      draft={draft}
      onDraftChange={(next) => {
        setDraft(next);
        setApplied(next);
      }}
      onApply={() => {
        setApplied(draft);
        setSelectedId(null);
      }}
    />
  );

  const globalEvents = scoped.filter((story) => story.type === 'global-stage');

  const catalogToolbar = (
    <div className="editorial-search">
      <div className="editorial-search-row">
        {searchInput}
        <button
          className={filtersOpen ? 'editorial-filter-toggle is-open' : 'editorial-filter-toggle'}
          type="button"
          aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen((open) => !open)}
        >
          {copy.filtersToggle}
        </button>
      </div>
      {filtersOpen ? filterPanel : null}
    </div>
  );

  return (
    <LocaleProvider locale={locale} setLocale={setLocale}>
    <AutoplayProvider>
    <div>
      <header
        ref={headerRef}
        className={[
          'site-header',
          headerFit === 'compact' ? 'nav-compact' : '',
          headerFit === 'collapsed' ? 'nav-collapsed' : '',
          menuOpen ? 'menu-open' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className="topbar">
          <img
            className="topbar-logo topbar-brand"
            src="/logos/simad-ice-web.webp"
            alt="SIMAD University · Institute of Climate and Environment"
            width={760}
            height={225}
          />
          <div className="topbar-title" aria-label={copy.platform}>
            <span className="topbar-title-text" aria-hidden="true">
              {copy.platformLines.map((line, index) => (
                <span className={index === 0 ? 'topbar-title-line' : 'topbar-title-line accent'} key={line}>
                  {line}
                </span>
              ))}
            </span>
          </div>
          <div
            className={`nav-language is-${locale}`}
            role="group"
            aria-label={copy.languageToggleLabel}
          >
            <button
              type="button"
              className="nav-language-option nav-language-en"
              aria-pressed={locale === 'en'}
              aria-label={copy.languageEnglish}
              onClick={() => setLocale('en')}
            >
              <span className="nav-language-label" aria-hidden="true">EN</span>
            </button>
            <span className="nav-language-sep" aria-hidden="true">·</span>
            <button
              type="button"
              className="nav-language-option nav-language-so"
              aria-pressed={locale === 'so'}
              aria-label={copy.languageSomali}
              onClick={() => setLocale('so')}
            >
              <span className="nav-language-label" aria-hidden="true">SO</span>
            </button>
            <span className="nav-language-sep" aria-hidden="true">·</span>
            <button
              type="button"
              className="nav-language-option nav-language-ar"
              aria-pressed={locale === 'ar'}
              aria-label={copy.languageArabic}
              onClick={() => setLocale('ar')}
            >
              <span className="nav-language-label" aria-hidden="true">AR</span>
            </button>
            <span className="visually-hidden">{copy.languageToggle}</span>
          </div>
          <button
            type="button"
            className="nav-toggle"
            aria-expanded={menuOpen}
            aria-controls="primary-menu"
            aria-label={menuOpen ? copy.menuClose : copy.menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="nav-toggle-bars" aria-hidden="true" />
          </button>
        </div>
        <nav className="nav" id="primary-menu" aria-label="Primary">
          <button
            type="button"
            className={screen === 'research' ? 'active' : ''}
            aria-current={screen === 'research' ? 'page' : undefined}
            onClick={() => openScreen('research')}
          >
            {copy.navResearch}
          </button>
          <button
            type="button"
            className={screen === 'stories' ? 'active' : ''}
            aria-current={screen === 'stories' ? 'page' : undefined}
            onClick={() => openScreen('stories')}
          >
            {copy.stories}
          </button>
          <button
            type="button"
            className={screen === 'climate-impact' ? 'active' : ''}
            aria-current={screen === 'climate-impact' ? 'page' : undefined}
            onClick={() => openScreen('climate-impact')}
          >
            {copy.climateImpact}
          </button>
          <button
            type="button"
            className={screen === 'flood-watch' ? 'active' : ''}
            aria-current={screen === 'flood-watch' ? 'page' : undefined}
            onClick={() => openScreen('flood-watch')}
          >
            {copy.floodWatch}
          </button>
          <button
            type="button"
            className={screen === 'drought-watch' ? 'active' : ''}
            aria-current={screen === 'drought-watch' ? 'page' : undefined}
            onClick={() => openScreen('drought-watch')}
          >
            {copy.droughtWatch}
          </button>
          <button
            type="button"
            className={screen === 'forest-watch' ? 'active' : ''}
            aria-current={screen === 'forest-watch' ? 'page' : undefined}
            onClick={() => openScreen('forest-watch')}
          >
            {copy.forestWatch}
          </button>
        </nav>
      </header>

      <ErrorBoundary
        resetKey={`${screen}/${selectedId ?? ''}/${impactHazard ?? ''}`}
        title={copy.pageErrorTitle}
        message={copy.pageErrorMessage}
        retryLabel={copy.pageErrorRetry}
      >
      <Suspense fallback={<p className="page-loading" role="status">{copy.pageLoading}</p>}>
      {screen === 'climate-impact' ? (
        <ClimateImpactPage
          selectedId={impactHazard}
          onSelect={setImpactHazard}
          onBack={() => setImpactHazard(null)}
          onOpenRelated={openRelated}
          relatedStoryTitle={relatedStoryTitle}
        />
      ) : screen === 'flood-watch' ? (
        <FloodWatchPage />
      ) : screen === 'drought-watch' ? (
        <DroughtWatchPage />
      ) : screen === 'forest-watch' ? (
        <ForestWatchPage />
      ) : screen === 'global-stage' ? (
        <GlobalStageMap stories={localizedCatalog} onClose={() => openScreen('stories')} />
      ) : detail && (detail.type === 'ice-story' || detail.chapters) ? (
        <StoryDetail
          story={detail}
          onBack={() => setSelectedId(null)}
          onOpenRelated={openRelated}
          relatedStoryTitle={relatedStoryTitle}
        />
      ) : detail ? (
        <article className="detail">
          <AutoplayScroll />
          <button className="back" type="button" onClick={() => setSelectedId(null)}>
            {copy.backCatalog}
          </button>
          <p className="story-type">
            {detail.type === 'research-story'
              ? copy.researchLabel
              : detail.type === 'global-stage'
                ? copy.globalStage
                : copy.story}
          </p>
          <h1>{detail.title}</h1>
          {detail.images[0] ? <img src={detail.images[0]} alt="" /> : null}
          <p className="story-meta">
            {formatLocaleDate(detail.date, locale)} · {detail.location.name} · {copy.sdgPrefix}{' '}
            {detail.sdgs.join(', ')}
          </p>
          <p>{detail.body}</p>
          {detail.website ? (
            <p>
              <strong>{copy.moreInfo}</strong>{' '}
              <a href={detail.website} target="_blank" rel="noreferrer">
                {detail.website}
              </a>
            </p>
          ) : null}
          {detail.type === 'global-stage' ? (
            <p>
              <button className="globe-link" type="button" onClick={() => openScreen('global-stage')}>
                <NavIcon screen="global-stage" />
                {copy.globalStageOpen}
              </button>
            </p>
          ) : null}
          <RelatedLinks links={researchRelatedLinks} onOpen={openRelated} />
          <MediaSources entries={mediaSourceList(storyImages(detail), [], detail)} />
          <MediaSourceCredit credit={storyMediaCredit(detail)} />
        </article>
      ) : screen === 'research' ? (
        <EditorialCatalog
          all={scoped}
          stories={matches}
          filtering={filtering}
          onSelect={setSelectedId}
          toolbar={catalogToolbar}
          title={copy.research}
          intro={copy.researchIntro}
          stats={[
            { value: scoped.length, label: copy.statResearch },
            { value: new Set(scoped.map((story) => story.region).filter(Boolean)).size, label: copy.statRegions },
            { value: new Set(scoped.flatMap((story) => story.sdgs)).size, label: copy.statSdgs },
          ]}
          heroStyle="split"
          latestLabel={copy.researchLatest}
          readLabel={copy.readResearch}
          allLabel={copy.allResearch}
        />
      ) : (
        <EditorialCatalog
          all={scoped.filter((story) => story.type === 'ice-story')}
          stories={matches}
          filtering={filtering}
          onSelect={(id) => (id === GLOBAL_STAGE_CARD_ID ? openScreen('global-stage') : setSelectedId(id))}
          toolbar={catalogToolbar}
          title={copy.stories}
          intro={copy.storiesIntro}
          stats={[
            { value: scoped.filter((story) => story.type === 'ice-story').length, label: copy.statStories },
            { value: globalEvents.length, label: copy.statEvents },
            { value: new Set(globalEvents.map((story) => story.country)).size, label: copy.statCountries },
          ]}
          slides={4}
          latestLabel={copy.storiesLatest}
          readLabel={copy.readStory}
          allLabel={copy.allStories}
          badge={(story) => (story.id === GLOBAL_STAGE_CARD_ID ? copy.globalStage : null)}
        />
      )}
      </Suspense>
      </ErrorBoundary>
      {screen === 'global-stage' ? null : <SiteFooter
          onNavigate={(next) => {
            openScreen(next);
            scrollPageToTop();
          }}
        />}
    </div>
    </AutoplayProvider>
    </LocaleProvider>
  );
}
