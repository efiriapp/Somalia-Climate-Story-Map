import type { Screen } from '../../application/route';
import { scrollPageToTop } from '../../application/scroll-page-top';
import { localizeFooter } from '../../application/localize-content';
import { useLocale } from './LocaleContext';

/** Data partners credited in one quiet line at the foot of every page. */
const DATA_PARTNERS = ['GloFAS', 'Open-Meteo', 'Global Forest Watch', 'FAO SWALIM', 'ERA5'];

type Props = {
  /** Opens a page of the site from the footer links. */
  onNavigate: (screen: Screen) => void;
};

/**
 * Site footer: brand and description, Explore and Live data links, the ICE
 * Institute with a website button, a data partners line, and a bottom bar
 * with the copyright, language switch and "Back to top".
 */
export function SiteFooter({ onNavigate }: Props) {
  const { copy, locale, setLocale } = useLocale();
  const footer = localizeFooter(locale);
  const site = footer.website.replace(/^https?:\/\//, '').replace(/\/$/, '');
  const link = (screen: Screen, label: string) => (
    <li>
      <button type="button" onClick={() => onNavigate(screen)}>
        {label}
      </button>
    </li>
  );

  return (
    <footer className="site-footer" role="contentinfo">
      <div className="site-footer-inner">
        <div className="site-footer-grid">
          <div className="site-footer-brand">
            <img
              className="site-footer-logo"
              loading="lazy"
              decoding="async"
              src="/logos/simad-ice-web.webp"
              alt="SIMAD University · Institute of Climate and Environment"
              width={760}
              height={225}
            />
            <strong>{copy.platform}</strong>
            <p className="site-footer-comment">{footer.comment}</p>
          </div>

          <nav className="site-footer-col" aria-label={copy.footerExplore}>
            <h2>{copy.footerExplore}</h2>
            <ul>
              {link('research', copy.navResearch)}
              {link('stories', copy.stories)}
              {link('climate-impact', copy.climateImpact)}
              {link('global-stage', copy.globalStage)}
            </ul>
          </nav>

          <nav className="site-footer-col" aria-label={copy.footerLiveData}>
            <h2>{copy.footerLiveData}</h2>
            <ul>
              {link('flood-watch', copy.floodWatch)}
              {link('drought-watch', copy.droughtWatch)}
              {link('forest-watch', copy.forestWatch)}
            </ul>
          </nav>

          <div className="site-footer-col">
            <h2>{copy.footerIce}</h2>
            <p>{copy.footerIceAddress}</p>
            <a className="site-footer-visit" href={footer.website} target="_blank" rel="noreferrer">
              {copy.footerVisit} {site} <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>

        <p className="site-footer-partners">
          {copy.footerDataFrom}: {DATA_PARTNERS.join(' · ')}
        </p>

        <div className="site-footer-bottom">
          <p className="site-footer-copy">{footer.copyright}</p>
          <div className="site-footer-actions">
            <div className="site-footer-lang" role="group" aria-label={copy.languageToggleLabel}>
              {(['en', 'so', 'ar'] as const).map((code, index) => (
                <span key={code}>
                  {index > 0 ? <span aria-hidden="true"> · </span> : null}
                  <button
                    type="button"
                    aria-pressed={locale === code}
                    aria-label={code === 'en' ? copy.languageEnglish : code === 'so' ? copy.languageSomali : copy.languageArabic}
                    onClick={() => setLocale(code)}
                  >
                    {code.toUpperCase()}
                  </button>
                </span>
              ))}
            </div>
            <button type="button" className="site-footer-top" onClick={scrollPageToTop}>
              {copy.backToTop} <span aria-hidden="true">↑</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
