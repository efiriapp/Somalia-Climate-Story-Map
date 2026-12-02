import type { ClimateHazardId } from '../content/climate-impact';
import type { Locale } from './locale';

export type Screen =
  | 'research'
  | 'stories'
  | 'climate-impact'
  | 'flood-watch'
  | 'drought-watch'
  | 'forest-watch'
  | 'global-stage';

/** Everything needed to rebuild a page from its address. */
export type Route = {
  locale: Locale;
  screen: Screen;
  /** Story id on the Research or Stories screens. */
  storyId: string | null;
  /** Hazard id on the Climate Impact screen. */
  hazard: ClimateHazardId | null;
};

export const LOCALES: readonly Locale[] = ['en', 'so', 'ar'];
export const SCREENS: readonly Screen[] = [
  'research',
  'stories',
  'climate-impact',
  'flood-watch',
  'drought-watch',
  'forest-watch',
  'global-stage',
];
const HAZARDS: readonly ClimateHazardId[] = ['floods', 'droughts', 'heat-waves', 'el-nino', 'la-nina'];

export const DEFAULT_SCREEN: Screen = 'stories';

const isLocale = (value: string | undefined): value is Locale =>
  value !== undefined && (LOCALES as readonly string[]).includes(value);
const isScreen = (value: string | undefined): value is Screen =>
  value !== undefined && (SCREENS as readonly string[]).includes(value);
const isHazard = (value: string | undefined): value is ClimateHazardId =>
  value !== undefined && (HAZARDS as readonly string[]).includes(value);

const safeDecode = (segment: string): string => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

/**
 * Parses an address into a route. Accepts clean paths such as
 * `/research`, `/so/research/some-story-id` and `/ar/climate-impact/floods`
 * (English has no language prefix), and old hash links such as
 * `#/en/research`, which are still shared around and get redirected.
 * Unknown or missing parts fall back to defaults so a bad link still opens the site.
 */
export const parseRoute = (address: string, fallbackLocale: Locale = 'en'): Route => {
  const isHash = address.startsWith('#');
  const parts = address
    .replace(/^#/, '')
    .replace(/[?#].*$/, '')
    .split('/')
    .filter(Boolean)
    .map(safeDecode);

  let index = 0;
  // A clean path without a language prefix is English; the bare home page
  // (and old hash links without one) use the visitor's remembered language.
  let locale: Locale = isHash || parts.length === 0 ? fallbackLocale : 'en';
  if (isLocale(parts[index])) {
    locale = parts[index] as Locale;
    index += 1;
  }

  const screenPart = parts[index];
  const screen: Screen = isScreen(screenPart) ? screenPart : DEFAULT_SCREEN;
  const detail = isScreen(screenPart) ? parts[index + 1] : undefined;

  return {
    locale,
    screen,
    storyId: (screen === 'research' || screen === 'stories') && detail ? detail : null,
    hazard: screen === 'climate-impact' && isHazard(detail) ? detail : null,
  };
};

/**
 * Builds the clean path for a route, e.g. `/research`, `/so/climate-impact/floods`.
 * English has no language prefix, and the Stories list is the home page (`/`).
 */
export const formatRoute = (route: Route): string => {
  const parts: string[] = route.locale === 'en' ? [] : [route.locale];
  const isHome = route.screen === DEFAULT_SCREEN && !route.storyId;
  if (!isHome) parts.push(route.screen);
  if ((route.screen === 'research' || route.screen === 'stories') && route.storyId) {
    parts.push(encodeURIComponent(route.storyId));
  }
  if (route.screen === 'climate-impact' && route.hazard) {
    parts.push(route.hazard);
  }
  return `/${parts.join('/')}${parts.length && isHome ? '/' : ''}`;
};

export const LOCALE_STORAGE_KEY = 'ice-story-map:locale';

/** Last language the visitor picked, if the browser allows storage. */
export const readStoredLocale = (): Locale | null => {
  try {
    const value = globalThis.localStorage?.getItem(LOCALE_STORAGE_KEY) ?? undefined;
    return isLocale(value) ? value : null;
  } catch {
    return null;
  }
};

export const storeLocale = (locale: Locale): void => {
  try {
    globalThis.localStorage?.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Storage blocked (private mode, policy): the URL still carries the locale.
  }
};
