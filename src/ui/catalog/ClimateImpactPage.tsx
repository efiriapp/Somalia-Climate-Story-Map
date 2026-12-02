import { Fragment, useLayoutEffect, useMemo } from 'react';
import type { ClimateHazardId } from '../../content/climate-impact';
import { climateImpactPages, splitStoryImages } from '../../content/climate-impact';
import { scrollPageToTop } from '../../application/scroll-page-top';
import {
  climateMediaCredit,
  formatMediaSourceCredit,
} from '../../application/media-source-credit';
import { hazardTitle } from '../../application/locale';
import { localizeClimateHub, localizeClimatePage } from '../../application/localize-content';
import {
  labelForRelatedTarget,
  relatedTargetsForClimateHub,
  relatedTargetsForHazard,
  type RelatedTarget,
} from '../../application/related-links';
import { videoEmbedSrc } from '../../application/youtube-embed';
import { citeVideo, mediaSourceList } from '../../application/citations';
import { AutoplayScroll } from '../chrome/AutoplayScroll';
import { useLocale } from '../chrome/LocaleContext';
import { MediaSourceCredit } from './MediaSourceCredit';
import { MediaSources, VideoCitation } from './MediaSources';
import { RelatedLinks } from './RelatedLinks';

type Props = {
  selectedId: ClimateHazardId | null;
  onSelect: (id: ClimateHazardId) => void;
  onBack: () => void;
  onOpenRelated?: (target: RelatedTarget) => void;
  relatedStoryTitle?: (id: string) => string | undefined;
};

function StorySpread({ images, className }: { images: string[]; className: string }) {
  if (images.length === 0) {
    return null;
  }
  return (
    <div className={`story-spread ${className}${images.length === 1 ? ' story-spread-single' : ''}`}>
      {images.map((src) => (
        <img loading="lazy" decoding="async" key={src} src={src} alt="" />
      ))}
    </div>
  );
}

export function ClimateImpactPage({
  selectedId,
  onSelect,
  onBack,
  onOpenRelated,
  relatedStoryTitle,
}: Props) {
  const { copy, locale } = useLocale();
  const hub = localizeClimateHub(locale);
  const pages = climateImpactPages.map((item) => localizeClimatePage(item, locale));
  const page = pages.find((item) => item.id === selectedId);
  const hubLinks = useMemo(() => {
    if (!onOpenRelated) return [];
    return relatedTargetsForClimateHub().map((target) => ({
      target,
      label: labelForRelatedTarget(
        target,
        copy,
        target.kind === 'story' ? relatedStoryTitle?.(target.id) : undefined,
      ),
    }));
  }, [onOpenRelated, copy, relatedStoryTitle]);
  const pageLinks = useMemo(() => {
    if (!onOpenRelated || !page) return [];
    // Other hazards already appear as photo tiles, so only research and
    // story links are listed here.
    return relatedTargetsForHazard(page.id)
      .filter((target) => target.kind !== 'hazard')
      .map((target) => ({
      target,
      label: labelForRelatedTarget(
        target,
        copy,
        target.kind === 'story' ? relatedStoryTitle?.(target.id) : undefined,
      ),
    }));
  }, [onOpenRelated, page, copy, relatedStoryTitle]);

  useLayoutEffect(() => {
    scrollPageToTop();
  }, [selectedId]);

  if (page) {
    const { first, middle, last } = splitStoryImages(page.images);
    const midChapterIndex = Math.floor((page.chapters.length - 1) / 2);
    const others = pages.filter((item) => item.id !== page.id);
    return (
      <article className="climate-article climate-impact" aria-label={hazardTitle(page.id, copy)}>
        <AutoplayScroll />
        <header className="climate-hero">
          {first[0] ? <img src={first[0]} alt="" /> : null}
          <div className="climate-hero-text">
            <button className="climate-back" type="button" onClick={onBack}>
              {copy.backClimate}
            </button>
            <p className="climate-kicker">{copy.climateImpact}</p>
            <h1>{hazardTitle(page.id, copy)}</h1>
            <p className="story-lede">{page.lede}</p>
          </div>
        </header>
        <div className="climate-body">
        <StorySpread images={first.slice(1)} className="story-spread-first" />
        {page.paragraphs.map((paragraph) => (
          <p key={paragraph.slice(0, 48)}>{paragraph}</p>
        ))}
        {page.chapters.map((chapter, index) => (
          <Fragment key={chapter.heading}>
            <section className="story-chapter">
              <h2>{chapter.heading}</h2>
              {chapter.paragraphs.map((paragraph) => (
                <p key={paragraph.slice(0, 48)}>{paragraph}</p>
              ))}
            </section>
            {index === midChapterIndex ? (
              <StorySpread images={middle} className="story-spread-middle" />
            ) : null}
          </Fragment>
        ))}
        <StorySpread images={last} className="story-spread-end" />
        <p>
          <strong>{copy.moreInfo}</strong>{' '}
          <a href={page.sourceUrl} target="_blank" rel="noreferrer">
            {page.sourceLabel}
          </a>
        </p>
        {page.videos.map((video) => {
          const embedSrc = videoEmbedSrc(video.url);
          return embedSrc ? (
            <div key={video.url}>
              <div className="story-video">
                <iframe title={video.title} src={embedSrc} allowFullScreen />
              </div>
              <VideoCitation citation={citeVideo(video.url, video.title)} />
            </div>
          ) : null;
        })}
        <section className="climate-more">
          <h2>{copy.otherHazards}</h2>
          <div className="climate-more-grid">
            {others.map((item) => (
              <HazardTile key={item.id} id={item.id} image={item.images[0]} onSelect={onSelect} />
            ))}
          </div>
        </section>
        {onOpenRelated ? <RelatedLinks links={pageLinks} onOpen={onOpenRelated} /> : null}
        <MediaSources entries={mediaSourceList(page.images, page.videos)} />
        <MediaSourceCredit credit={climateMediaCredit(page)} />
        </div>
      </article>
    );
  }

  return (
    <article className="climate-impact climate-impact-hub" aria-label={copy.climateImpact}>
      <header className="climate-hero is-hub is-mosaic">
        {/* One photo per hazard, as a mosaic behind the title. */}
        <div className="climate-mosaic" aria-hidden="true">
          {pages.map((item) =>
            item.images[0] ? <img key={item.id} src={item.images[0]} alt="" /> : null,
          )}
        </div>
        <div className="climate-hero-text">
          <p className="climate-kicker">ICE Institute · SIMAD University</p>
          <h1>{copy.climateImpact}</h1>
          <p className="story-lede">{hub.lede}</p>
        </div>
      </header>
      <div className="climate-hub-body">
      <h2 className="climate-section-title">{copy.hazardsHeading}</h2>
      <div className="climate-impact-grid">
        {pages.map((item, index) => (
          <button
            key={item.id}
            type="button"
            className={index === 0 ? 'climate-impact-card is-big' : 'climate-impact-card'}
            onClick={() => onSelect(item.id)}
          >
            {item.images[0] ? <img loading="lazy" decoding="async" src={item.images[0]} alt="" /> : null}
            <span className="climate-impact-card-text">
              <h2>{hazardTitle(item.id, copy)}</h2>
              <p>{item.lede}</p>
            </span>
          </button>
        ))}
      </div>
      {onOpenRelated ? <RelatedLinks links={hubLinks} onOpen={onOpenRelated} /> : null}
      <MediaSources
        entries={mediaSourceList(
          pages.flatMap((item) => (item.images[0] ? [item.images[0]] : [])),
          [],
        )}
      />
      <MediaSourceCredit credit={{ text: formatMediaSourceCredit('ICE Institute') }} />
      </div>
    </article>
  );
}

/** Small photo tile linking to another hazard page. */
function HazardTile({
  id,
  image,
  onSelect,
}: {
  id: ClimateHazardId;
  image: string | undefined;
  onSelect: (id: ClimateHazardId) => void;
}) {
  const { copy } = useLocale();
  return (
    <button type="button" className="climate-tile" onClick={() => onSelect(id)}>
      {image ? <img loading="lazy" decoding="async" src={image} alt="" /> : null}
      <span>{hazardTitle(id, copy)}</span>
    </button>
  );
}
