// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHROME } from '../application/locale';
import { stories } from '../content/stories';
import App from './App';

/**
 * Behaviour tests: render the real app and drive it like a visitor, checking
 * what appears on screen and in the address bar rather than source text.
 */
const setPath = (path: string) => {
  window.history.replaceState(null, '', path);
};

const goBack = async () => {
  await act(async () => {
    window.history.back();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
};

beforeEach(() => {
  window.localStorage.clear();
  setPath('/');
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
});

afterEach(cleanup);

const nav = () => screen.getByRole('navigation', { name: 'Primary' });
const navButton = (label: string) =>
  [...nav().querySelectorAll('button')].find((button) => button.textContent === label)!;

describe('App routing', () => {
  it('opens on the Stories catalog and writes a canonical address', () => {
    render(<App />);
    expect(window.location.pathname).toBe('/');
    expect(screen.getByRole('heading', { level: 1, name: CHROME.en.stories })).toBeTruthy();
  });

  it('puts the chosen page in the address and supports Back', async () => {
    render(<App />);
    await act(async () => {
      fireEvent.click(navButton(CHROME.en.climateImpact));
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(window.location.pathname).toBe('/climate-impact');
    expect(navButton(CHROME.en.climateImpact)!.className).toBe('active');

    await goBack();
    expect(window.location.pathname).toBe('/');
    expect(screen.getByRole('heading', { level: 1, name: CHROME.en.stories })).toBeTruthy();
  });

  it('opens a shared Climate Impact hazard link directly', () => {
    setPath('/climate-impact/floods');
    render(<App />);
    expect(navButton(CHROME.en.climateImpact).className).toBe('active');
    expect(document.title).toContain(CHROME.en.platform);
  });

  it('opens a shared story link and titles the tab with the story', async () => {
    const story = stories.find((item) => item.type === 'ice-story')!;
    setPath(`/stories/${story.id}`);
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: story.title }, { timeout: 5000 })).toBeTruthy();
    expect(document.title).toBe(`${story.title} | ${CHROME.en.platform}`);
  });
});

describe('App language', () => {
  it('switches to Arabic right-to-left, keeps the page, and remembers the choice', async () => {
    setPath('/climate-impact');
    render(<App />);
    await act(async () => {
      fireEvent.click(within(document.querySelector<HTMLElement>('.site-header')!).getByRole('button', { name: CHROME.en.languageArabic }));
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(window.location.pathname).toBe('/ar/climate-impact');
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
    expect(window.localStorage.getItem('ice-story-map:locale')).toBe('ar');
  });

  it('uses the remembered language when the address has none', () => {
    window.localStorage.setItem('ice-story-map:locale', 'so');
    render(<App />);
    expect(window.location.pathname).toBe('/so/');
    expect(navButton(CHROME.so.stories)).toBeTruthy();
  });
});

describe('App catalog search', () => {
  it('filters story cards as the visitor types', async () => {
    render(<App />);
    const input = screen.getByPlaceholderText(CHROME.en.searchPlaceholder);
    const before = document.querySelectorAll('.editorial-card').length;
    await act(async () => {
      fireEvent.change(input, { target: { value: 'zzzz-no-such-story' } });
    });
    const after = document.querySelectorAll('.editorial-card').length;
    expect(before).toBeGreaterThan(0);
    expect(after).toBe(0);
    expect(document.querySelector('.empty')).toBeTruthy();
  });
});

describe('Stories with ICE at Global Stage', () => {
  it('has no separate Global Stage menu item', () => {
    render(<App />);
    expect(navButton(CHROME.en.globalStage)).toBeUndefined();
    expect(navButton(CHROME.en.stories)).toBeTruthy();
  });

  it('shows ICE at Global Stage as one normal card, with no category buttons', () => {
    render(<App />);
    const cards = [...document.querySelectorAll('.editorial-card')];
    const stage = cards.filter((card) => card.querySelector('.editorial-badge')?.textContent === CHROME.en.globalStage);
    expect(stage).toHaveLength(1);
    expect(stage[0]!.textContent).toContain(CHROME.en.globalStageTitle);
    expect(cards.length).toBeGreaterThan(1);
    expect(document.querySelector('.story-kind, .globe-banner')).toBeNull();
  });

  it('opens the globe from the Global Stage card', async () => {
    render(<App />);
    const card = [...document.querySelectorAll<HTMLButtonElement>('.editorial-card')].find((el) =>
      el.textContent?.includes(CHROME.en.globalStageTitle),
    )!;
    await act(async () => {
      fireEvent.click(card);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(window.location.pathname).toBe('/global-stage');
  });
});

describe('Research page', () => {
  it('features the newest research story and hides the feature while searching', async () => {
    setPath('/research');
    render(<App />);
    const newest = stories
      .filter((story) => story.type === 'research-story')
      .reduce((a, b) => (b.date > a.date ? b : a));
    expect(document.querySelector('.editorial-hero h2')?.textContent).toBe(newest.title);
    expect(screen.getByRole('heading', { level: 1, name: CHROME.en.research })).toBeTruthy();

    await act(async () => {
      fireEvent.change(screen.getByPlaceholderText(CHROME.en.searchPlaceholder), {
        target: { value: 'flood' },
      });
    });
    expect(document.querySelector('.editorial-hero')).toBeNull();
    expect(document.querySelectorAll('.editorial-card').length).toBeGreaterThan(0);
  });
});

describe('Phone menu', () => {
  it('opens from the menu button and closes after choosing a page', async () => {
    render(<App />);
    const toggle = screen.getByRole('button', { name: CHROME.en.menuOpen });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    await act(async () => {
      fireEvent.click(toggle);
    });
    expect(document.querySelector('.site-header')?.classList.contains('menu-open')).toBe(true);
    expect(screen.getByRole('button', { name: CHROME.en.menuClose }).getAttribute('aria-expanded')).toBe('true');
    await act(async () => {
      fireEvent.click(navButton(CHROME.en.floodWatch));
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(window.location.pathname).toBe('/flood-watch');
    expect(document.querySelector('.site-header')?.classList.contains('menu-open')).toBe(false);
  });
});

describe('Stories page', () => {
  it('features the newest ICE story and never puts the Global Stage card in the big slot', () => {
    render(<App />);
    const newest = stories
      .filter((story) => story.type === 'ice-story')
      .reduce((a, b) => (b.date > a.date ? b : a));
    expect(document.querySelector('.editorial-hero h2')?.textContent).toBe(newest.title);
    const big = document.querySelector('.editorial-card.is-big');
    expect(big).toBeTruthy();
    expect(big!.querySelector('.editorial-badge')).toBeNull();
  });
});

describe('Stories slideshow', () => {
  it('rolls through the four newest stories with arrows and dots', async () => {
    render(<App />);
    const newest = stories
      .filter((story) => story.type === 'ice-story')
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 4);
    const activeTitle = () => document.querySelector('.editorial-slide.is-active h2')?.textContent;
    expect(document.querySelectorAll('.editorial-slide')).toHaveLength(4);
    expect(activeTitle()).toBe(newest[0]!.title);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: CHROME.en.nextStory }));
    });
    expect(activeTitle()).toBe(newest[1]!.title);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: CHROME.en.previousStory }));
      fireEvent.click(screen.getByRole('button', { name: CHROME.en.previousStory }));
    });
    expect(activeTitle()).toBe(newest[3]!.title);

    const dots = document.querySelectorAll<HTMLButtonElement>('.editorial-slide-dot');
    await act(async () => {
      fireEvent.click(dots[2]!);
    });
    expect(activeTitle()).toBe(newest[2]!.title);
  });

  it('moves on by itself after a few seconds', async () => {
    vi.useFakeTimers();
    try {
      render(<App />);
      const first = document.querySelector('.editorial-slide.is-active h2')?.textContent;
      await act(async () => {
        vi.advanceTimersByTime(7100);
      });
      expect(document.querySelector('.editorial-slide.is-active h2')?.textContent).not.toBe(first);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('Site footer', () => {
  it('opens pages and switches language from the footer', async () => {
    render(<App />);
    const footer = screen.getByRole('contentinfo');
    const droughtLink = [...footer.querySelectorAll('button')].find((b) => b.textContent === CHROME.en.droughtWatch)!;
    await act(async () => {
      fireEvent.click(droughtLink);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(window.location.pathname).toBe('/drought-watch');

    const somali = [...screen.getByRole('contentinfo').querySelectorAll('button')].find((b) => b.textContent === 'SO')!;
    await act(async () => {
      fireEvent.click(somali);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(window.location.pathname).toBe('/so/drought-watch');
  });
});

describe('Clean addresses', () => {
  it('redirects old #/ links to the clean address and opens the right page', () => {
    window.history.replaceState(null, '', '/#/so/research');
    render(<App />);
    expect(window.location.pathname).toBe('/so/research');
    expect(window.location.hash).toBe('');
    expect(screen.getByRole('heading', { level: 1, name: CHROME.so.research })).toBeTruthy();
  });

  it('opens English pages without a language prefix', () => {
    setPath('/research');
    render(<App />);
    expect(window.location.pathname).toBe('/research');
    expect(screen.getByRole('heading', { level: 1, name: CHROME.en.research })).toBeTruthy();
  });
});
