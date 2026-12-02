import { useLayoutEffect, useState, type RefObject } from 'react';

/**
 * How the header fits the page menu on one row, from roomiest to tightest:
 * - full: normal link size and spacing
 * - compact: smaller links and spacing
 * - collapsed: links fold into the menu button (always the case on phones)
 * The platform name beside the logo is never hidden to make room.
 */
export type HeaderFit = 'full' | 'compact' | 'collapsed';

/** Phones always use the menu button (matches the CSS breakpoint). */
const PHONE_MAX = 760;
/** Space kept between the menu and its neighbours (px). */
const BREATHING_ROOM = 16;
const FULL = { size: 14, gap: 25.6 };
const COMPACT = { size: 13, gap: 14 };
const TITLE = { size: 12.5, weight: 600, inset: 18.6 };

/**
 * Measures the menu labels and platform name as text (independent of the
 * header's current state) and picks the roomiest fit that keeps one row.
 * Also publishes the header's height as --header-h for floating controls.
 */
export function useHeaderLayout(
  header: RefObject<HTMLElement | null>,
  labels: readonly string[],
  titleLines: readonly string[],
): HeaderFit {
  const [fit, setFit] = useState<HeaderFit>('full');
  const labelKey = labels.join('|');
  const titleKey = titleLines.join('|');

  useLayoutEffect(() => {
    const element = header.current;
    if (!element) return;

    const probe = document.createElement('span');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText =
      'position:absolute;visibility:hidden;pointer-events:none;white-space:nowrap;inset-inline-start:0;top:0;';
    element.appendChild(probe);

    const textWidth = (text: string, size: number, weight: number) => {
      probe.style.fontSize = `${size}px`;
      probe.style.fontWeight = String(weight);
      probe.textContent = text;
      return probe.offsetWidth;
    };
    const navWidth = ({ size, gap }: { size: number; gap: number }) => {
      // Links are regular weight; only the current page is bold, so allow for
      // the widest label being bold, whichever page is open.
      let regular = 0;
      let boldExtra = 0;
      for (const label of labels) {
        const width = textWidth(label, size, 500);
        regular += width;
        boldExtra = Math.max(boldExtra, textWidth(label, size, 600) - width);
      }
      return regular + boldExtra + gap * (labels.length - 1);
    };

    const measure = () => {
      if (window.innerWidth <= PHONE_MAX) {
        setFit('collapsed');
      } else {
        const logo = element.querySelector<HTMLElement>('.topbar-logo');
        const language = element.querySelector<HTMLElement>('.nav-language');
        const style = getComputedStyle(element);
        const inner =
          element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) || 0;
        const columnGap = parseFloat(style.columnGap) || 0;
        const fixed = (logo?.offsetWidth ?? 0) + (language?.offsetWidth ?? 0) + BREATHING_ROOM;
        const title =
          Math.max(0, ...titleLines.map((line) => textWidth(line, TITLE.size, TITLE.weight))) + TITLE.inset;
        const full = navWidth(FULL);
        const compact = navWidth(COMPACT);

        if (full + title + fixed + columnGap * 3 <= inner) setFit('full');
        else if (compact + title + fixed + columnGap * 3 <= inner) setFit('compact');
        else setFit('collapsed');
      }
      document.documentElement.style.setProperty('--header-h', `${element.offsetHeight}px`);
    };

    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    window.addEventListener('resize', measure);
    // Web fonts change label widths once they load.
    document.fonts?.ready.then(measure).catch(() => undefined);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      probe.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [labelKey, titleKey]);

  return fit;
}
