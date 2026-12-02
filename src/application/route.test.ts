import { describe, expect, it } from 'vitest';
import { formatRoute, parseRoute, type Route } from './route';

describe('parseRoute', () => {
  it('falls back to the Stories screen in the fallback locale for an empty hash', () => {
    expect(parseRoute('', 'so')).toEqual({ locale: 'so', screen: 'stories', storyId: null, hazard: null });
  });

  it('reads locale, screen and story id', () => {
    expect(parseRoute('#/ar/research/the-digital-smallholder')).toEqual({
      locale: 'ar',
      screen: 'research',
      storyId: 'the-digital-smallholder',
      hazard: null,
    });
  });

  it('reads a climate hazard and ignores unknown hazards', () => {
    expect(parseRoute('#/en/climate-impact/floods').hazard).toBe('floods');
    expect(parseRoute('#/en/climate-impact/volcano').hazard).toBeNull();
  });

  it('accepts a route without a locale prefix', () => {
    expect(parseRoute('#/research', 'so')).toMatchObject({ locale: 'so', screen: 'research' });
  });

  it('sends old About links to Stories, since that page was removed', () => {
    expect(parseRoute('#/en/about')).toMatchObject({ locale: 'en', screen: 'stories' });
  });

  it('treats unknown screens as the default screen', () => {
    expect(parseRoute('#/en/nowhere/x')).toMatchObject({ screen: 'stories', storyId: null });
  });

  it('does not attach a story id to screens that have no stories', () => {
    expect(parseRoute('#/en/global-stage/abc').storyId).toBeNull();
  });
});

describe('formatRoute', () => {
  it('round-trips every kind of route', () => {
    const routes: Route[] = [
      { locale: 'en', screen: 'stories', storyId: null, hazard: null },
      { locale: 'so', screen: 'research', storyId: 'a b/c', hazard: null },
      { locale: 'ar', screen: 'climate-impact', storyId: null, hazard: 'el-nino' },
      { locale: 'en', screen: 'global-stage', storyId: null, hazard: null },
      { locale: 'so', screen: 'flood-watch', storyId: null, hazard: null },
      { locale: 'ar', screen: 'drought-watch', storyId: null, hazard: null },
    ];
    for (const route of routes) {
      expect(parseRoute(formatRoute(route))).toEqual(route);
    }
  });

  it('drops details that do not belong to the screen', () => {
    expect(formatRoute({ locale: 'en', screen: 'flood-watch', storyId: 'x', hazard: 'floods' })).toBe('/flood-watch');
  });

  it('writes clean paths: English without a prefix, Stories as the home page', () => {
    expect(formatRoute({ locale: 'en', screen: 'research', storyId: null, hazard: null })).toBe('/research');
    expect(formatRoute({ locale: 'en', screen: 'stories', storyId: null, hazard: null })).toBe('/');
    expect(formatRoute({ locale: 'so', screen: 'stories', storyId: null, hazard: null })).toBe('/so/');
    expect(formatRoute({ locale: 'ar', screen: 'climate-impact', storyId: null, hazard: 'floods' })).toBe('/ar/climate-impact/floods');
    expect(formatRoute({ locale: 'en', screen: 'stories', storyId: 'green-champions', hazard: null })).toBe('/stories/green-champions');
  });
});

describe('parseRoute with clean paths', () => {
  it('treats a path without a language prefix as English', () => {
    expect(parseRoute('/research', 'so')).toMatchObject({ locale: 'en', screen: 'research' });
  });

  it('uses the remembered language only for the bare home page', () => {
    expect(parseRoute('/', 'ar')).toMatchObject({ locale: 'ar', screen: 'stories' });
  });

  it('reads a language prefix, screen and detail from a path', () => {
    expect(parseRoute('/so/climate-impact/droughts')).toEqual({
      locale: 'so',
      screen: 'climate-impact',
      storyId: null,
      hazard: 'droughts',
    });
  });
});
