import { useState } from 'react';
import { Pane, TileLayer } from 'react-leaflet';
import type { Feature, FeatureCollection } from 'geojson';
import {
  FOREST_LAYERS,
  LOSS_YEARS,
  lossByUnit,
  type ForestLoss,
} from '../../application/forest-watch';
import type { AdminLevel } from '../../application/flood-history';
import { useLocale } from '../chrome/LocaleContext';
import { ADMIN_FILE, AdminBoundaries } from '../map/AdminBoundaries';
import { ClipToOutline } from '../map/ClipToOutline';
import { LossTrend } from './LossTrend';
import { AreaPanel } from './AreaPanel';
import { CHARCOAL_COLORS, charcoalRanking, type CharcoalByAdmin } from '../../application/charcoal';
import { MapDialog, MapToggleButton } from '../map/MapToggleButton';
import { CharcoalLayer } from './CharcoalLayer';
import { CHARCOAL_KINDS, ForestLayerList, ForestLegend, charcoalOn, type ForestLayerState } from './ForestLayers';
import { useWatchFile } from '../useWatchData';
import { WatchMap } from './WatchMap';
import { WatchSources, type WatchSource } from './WatchSources';
import { STATE_FLAG_SOURCES } from './stateFlags';

const YEARS = Array.from({ length: LOSS_YEARS.last - LOSS_YEARS.first + 1 }, (_, i) => LOSS_YEARS.first + i);

const SOURCES: WatchSource[] = [
  ...FOREST_LAYERS.map((layer) => ({ text: `${layer.source} ${layer.licence}.`, url: layer.sourceUrl })),
  {
    text: 'Charcoal production areas (potential export, proposed local consumption, study area 2011–2017): FAO SWALIM, PROSCAL, 2018. Areas by place: ICE calculation (equal-area projection, UNOCHA boundaries).',
    url: 'https://spatial.faoswalim.org/layers/geonode:SOM_Proposed_Charcoal_Production_Areas',
  },
  ...STATE_FLAG_SOURCES,
  {
    text: 'Map tiles: Global Forest Watch, World Resources Institute.',
    url: 'https://www.globalforestwatch.org/',
  },
  {
    text: 'Administrative boundaries (states, regions, districts): UNOCHA Somalia, via FAO SWALIM. Loss by place and year: ICE calculation from Hansen/UMD v1.13 (tree cover in 2000 above 30%), inside Somalia only.',
    url: 'https://spatial.faoswalim.org/',
  },
];

/**
 * Forest Watch, after Global Forest Watch: tree cover loss for a chosen range
 * of years, tree cover in 2000 and gain, and charcoal production areas on a
 * Somalia map. The layers button lists every layer; the chart button opens
 * the side panel (loss or charcoal by state, region or district).
 */
export function ForestWatchPage() {
  const { copy } = useLocale();
  const [from, setFrom] = useState<number>(LOSS_YEARS.first);
  const [to, setTo] = useState<number>(LOSS_YEARS.last);
  const [on, setOn] = useState<ForestLayerState>({
    loss: true,
    cover: true,
    gain: false,
    export: false,
    local: false,
    studied: false,
  });
  const [boundary, setBoundary] = useState<AdminLevel | null>('state');
  // The panel's level follows the boundaries on the map (state when none).
  const [level, setLevel] = useState<AdminLevel>('state');
  const [place, setPlace] = useState<string | null>(null);
  // Side panel: tree cover loss or charcoal areas (one map button each), or closed.
  const [panel, setPanel] = useState<'loss' | 'charcoal' | null>('loss');
  const [layersOpen, setLayersOpen] = useState(false);

  const { data: lossData } = useWatchFile<ForestLoss>('forest-loss.json');
  const { data: charcoal } = useWatchFile<CharcoalByAdmin>('charcoal-by-admin.json');
  const { data: outline } = useWatchFile<FeatureCollection>('somalia-outline.geojson');
  const { data: admin } = useWatchFile<FeatureCollection & { features: Feature[] }>(
    boundary ? ADMIN_FILE[boundary] : null,
  );

  const years = `${Math.min(from, to)}–${Math.max(from, to)}`;
  const pickLevel = (next: AdminLevel) => {
    setLevel(next);
    setBoundary(next);
    setPlace(null);
  };
  const pickBoundary = (next: AdminLevel | null) => {
    setBoundary(next);
    if (next) {
      setLevel(next);
      setPlace(null);
    }
  };
  // Turning charcoal on opens its panel; all charcoal off goes back to tree cover loss.
  const toggleLayer = (id: keyof ForestLayerState) => {
    const next = { ...on, [id]: !on[id] };
    setOn(next);
    if ((CHARCOAL_KINDS as string[]).includes(id) && charcoalOn(next) !== charcoalOn(on)) {
      setPanel((current) => (charcoalOn(next) ? 'charcoal' : current === 'charcoal' ? 'loss' : current));
    }
  };
  // A panel button opens its panel, or closes it when it is already open.
  const togglePanel = (which: 'loss' | 'charcoal') => {
    setPanel((current) => (current === which ? null : which));
    if (which === 'charcoal' && panel !== 'charcoal' && !charcoalOn(on)) {
      setOn((current) => ({ ...current, export: true, local: true }));
    }
  };
  const panelCommon = { level, onLevel: pickLevel, onClose: () => setPanel(null) };
  const year = (value: number, set: (next: number) => void, text: string) => (
    <label>
      <span>{text}</span>
      <select value={value} onChange={(event) => set(Number(event.target.value))}>
        {YEARS.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </label>
  );

  // Headline figures for the chosen years: total loss, most affected state, worst year.
  const [startYear, endYear] = [Math.min(from, to), Math.max(from, to)];
  const inRange = lossData
    ? lossData.total
        .map((ha, i) => ({ year: lossData.firstYear + i, ha }))
        .filter((point) => point.year >= startYear && point.year <= endYear)
    : [];
  const totalKm2 = inRange.reduce((sum, point) => sum + point.ha, 0) / 100;
  const worst = inRange.reduce<{ year: number; ha: number } | null>(
    (top, point) => (top === null || point.ha > top.ha ? point : top),
    null,
  );
  const topState = lossData ? lossByUnit(lossData, 'state', from, to)[0] : undefined;
  const km2 = (value: number) => `${value.toLocaleString('en', { maximumFractionDigits: 1 })} ${copy.km2}`;

  return (
    <article className="watch-page watch-page-wide" aria-label={copy.forestWatch}>
      <header className="split-hero">
        <div className="split-hero-text">
          <p className="watch-kicker">{copy.forestKicker}</p>
          <h1>{copy.forestWatch}</h1>
          <p className="watch-intro">{copy.forestWatchIntro}</p>
          {lossData ? (
            <ul className="watch-summary" aria-label={copy.forestLoss}>
              {topState ? (
                <li>
                  {copy.forestMostLoss}: <strong>{topState.name}</strong> ({km2(topState.ha / 100)})
                </li>
              ) : null}
              {worst && worst.ha > 0 ? (
                <li>
                  {copy.forestWorstYear}: <strong>{worst.year}</strong> ({km2(worst.ha / 100)})
                </li>
              ) : null}
            </ul>
          ) : null}
        </div>
        {lossData ? (
          <div className="split-hero-visual">
            <p>
              <strong>{km2(totalKm2)}</strong> {copy.forestLostWord} · {years}
            </p>
            {/* Loss per year in the chosen range; the full chart is in the side panel. */}
            <div className="split-hero-bars" aria-hidden="true">
              {inRange.map((point) => (
                <span
                  key={point.year}
                  title={`${point.year}: ${km2(point.ha / 100)}`}
                  style={{ height: `${worst && worst.ha > 0 ? Math.max(3, (point.ha / worst.ha) * 100) : 3}%` }}
                />
              ))}
            </div>
            <div className="split-hero-years" aria-hidden="true">
              <span>{startYear}</span>
              <span>{endYear}</span>
            </div>
          </div>
        ) : null}
      </header>
      <div className="watch-body">
      <WatchMap
        points={[]}
        label={copy.forestWatch}
        controls={
          <div className="station-selects station-selects-overlay">
            {year(from, setFrom, copy.forestFrom)}
            {year(to, setTo, copy.forestTo)}
          </div>
        }
        tools={
          <>
            <MapToggleButton icon="forest" on={panel === 'loss'} onToggle={() => togglePanel('loss')} label={copy.forestLoss} />
            <MapToggleButton icon="charcoal" on={panel === 'charcoal'} onToggle={() => togglePanel('charcoal')} label={copy.charcoalLayer} />
            <MapToggleButton icon="layers" on={layersOpen} onToggle={() => setLayersOpen((open) => !open)} label={copy.mapLayers} />
          </>
        }
        overlay={
          layersOpen ? (
            <MapDialog title={copy.mapLayers} closeLabel={copy.mapClose} onClose={() => setLayersOpen(false)}>
              <ForestLayerList on={on} onToggle={toggleLayer} years={years} boundary={boundary} onBoundary={pickBoundary} />
            </MapDialog>
          ) : null
        }
        legend={<ForestLegend on={on} years={years} />}
        sideBeside
        side={
          panel === 'charcoal' && charcoal ? (
            <AreaPanel
              {...panelCommon}
              title={copy.charcoalLayer}
              subtitle="FAO SWALIM, 2018"
              sections={[
                { title: copy.charcoalExport, color: CHARCOAL_COLORS.export, rows: charcoalRanking(charcoal, level, 'export') },
                { title: copy.charcoalLocal, color: CHARCOAL_COLORS.local, rows: charcoalRanking(charcoal, level, 'local') },
              ]}
            />
          ) : panel === 'loss' && lossData ? (
            <AreaPanel
              {...panelCommon}
              title={copy.forestLoss}
              color={FOREST_LAYERS[0]!.color}
              rows={lossByUnit(lossData, level, from, to)}
              subtitle={years}
              onPick={(id) => setPlace((current) => (current === id ? null : id))}
              selectedId={place}
            >
              <LossTrend data={lossData} level={level} place={place} />
            </AreaPanel>
          ) : null
        }
      >
        {/* Forest layers only inside Somalia: their pane is clipped to its outline. */}
        <Pane name="forest" style={{ zIndex: 250 }}>
          {[...FOREST_LAYERS].reverse().map((layer) =>
            on[layer.id] ? (
              <TileLayer
                key={`${layer.id}-${layer.url(from, to)}`}
                pane="forest"
                url={layer.url(from, to)}
                attribution='<a href="https://www.globalforestwatch.org/">Global Forest Watch</a>'
                opacity={layer.id === 'cover' ? 0.7 : 1}
                zIndex={layer.id === 'loss' ? 30 : 20}
              />
            ) : null,
          )}
        </Pane>
        {outline ? <ClipToOutline pane="forest" outline={outline} /> : null}
        {charcoalOn(on) ? <CharcoalLayer kinds={on} /> : null}
        {boundary && admin ? <AdminBoundaries key={boundary} level={boundary} data={admin} /> : null}
      </WatchMap>
      <WatchSources sources={SOURCES} />
      </div>
    </article>
  );
}
