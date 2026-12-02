export type ContentType = 'ice-story' | 'global-stage' | 'research-story';

/** Whether the featured entity on a story is a person or an institution/organization. */
export type FeaturedKind = 'person' | 'institution';

export type SdgNumber =
  | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17;

export type GeoLocation = {
  name: string;
  lat: number;
  lng: number;
};

export type Story = {
  id: string;
  title: string;
  type: ContentType;
  date: string;
  themes: string[];
  sdgs: SdgNumber[];
  region: string;
  district: string;
  location: GeoLocation;
  summary: string;
  body: string;
  images: string[];
  /** Photo for catalog cards when the first image is not a good cover (e.g. a scanned statement). */
  cover?: string;
  country: string;
  website: string;
  featuredPerson?: string;
  featuredKind?: FeaturedKind;
  placeLabel?: string;
  mapTitle?: string;
  videoTitle?: string;
  videoUrl?: string;
  videos?: { title: string; url: string }[];
  sourceCard?: {
    place: string;
    city: string;
    regionLabel: string;
    country: string;
    category: string;
    impactAreas: string[];
    featuredPerson: string;
    primarySource: string;
    extras?: { label: string; value: string }[];
  };
  stats?: { label: string; value: string }[];
  chapters?: { heading: string; paragraphs: string[]; images?: string[]; imagesAfter?: string[][] }[];
  tourStops?: { region: string; place?: string; title: string; description: string; images: string[] }[];
};

export type SortKey = 'newest' | 'oldest' | 'title' | 'keywords';

export type FilterCriteria = {
  query: string;
  region: string;
  district: string;
  themes: string[];
  year: number | 'all';
  sdgs: SdgNumber[];
  sort: SortKey;
};

export const defaultFilterCriteria = (): FilterCriteria => ({
  query: '',
  region: 'all',
  district: 'all',
  themes: [],
  year: 'all',
  sdgs: [],
  sort: 'newest',
});
