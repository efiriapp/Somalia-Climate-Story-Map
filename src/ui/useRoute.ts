import { useCallback, useEffect, useState } from 'react';
import {
  formatRoute,
  parseRoute,
  readStoredLocale,
  storeLocale,
  type Route,
} from '../application/route';

/** Old shared links look like `/#/en/research`; everything else is a clean path. */
const currentRoute = (): Route => {
  const fallback = readStoredLocale() ?? 'en';
  const { hash, pathname } = window.location;
  return hash.startsWith('#/') ? parseRoute(hash, fallback) : parseRoute(pathname, fallback);
};

/**
 * Keeps the visible page in a clean address (`/research`, `/so/stories/…`)
 * so pages can be shared, bookmarked and reached with Back and Forward.
 * Old `#/…` links are rewritten to the clean address on load. The server
 * sends every path to index.html (see deploy/headers.mjs).
 */
export function useRoute(): [Route, (next: Route) => void] {
  const [route, setRoute] = useState<Route>(currentRoute);

  useEffect(() => {
    // Read the address now, not the route captured at first render, in case
    // it changed in between, and replace old or untidy addresses in place.
    const latest = currentRoute();
    const canonical = formatRoute(latest);
    if (window.location.pathname + window.location.hash !== canonical) {
      window.history.replaceState(null, '', canonical);
    }
    setRoute(latest);
    const onPopState = () => setRoute(currentRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    storeLocale(route.locale);
  }, [route.locale]);

  const navigate = useCallback((next: Route) => {
    const path = formatRoute(next);
    if (window.location.pathname === path && !window.location.hash) return;
    window.history.pushState(null, '', path);
    setRoute(parseRoute(path, next.locale));
  }, []);

  return [route, navigate];
}
