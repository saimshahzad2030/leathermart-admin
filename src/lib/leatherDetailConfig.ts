/**
 * Shared Leather Detail Showcase Content and Presentation Contract
 *
 * Coordinated between `leathermart-admin`, `leathermart-server`, and `leathermart` (Storefront),
 * matching `..\leathermart\src\sections\LeatherDetailShowcase.tsx` and
 * `..\leathermart-server\src\validators\landingPage.validator.js` (`leatherDetailContentSchema`).
 */

export const LEATHER_DETAIL_ALIGN_OPTIONS = ['left', 'center'] as const;
export type LeatherDetailAlignment = (typeof LEATHER_DETAIL_ALIGN_OPTIONS)[number];

export const LEATHER_DETAIL_LAYOUT_OPTIONS = ['image-left', 'image-right'] as const;
export type LeatherDetailLayoutDirection = (typeof LEATHER_DETAIL_LAYOUT_OPTIONS)[number];

export const LEATHER_DETAIL_PADDING_OPTIONS = ['compact', 'normal', 'spacious'] as const;
export type LeatherDetailPadding = (typeof LEATHER_DETAIL_PADDING_OPTIONS)[number];

export const LEATHER_DETAIL_MAX_WIDTH_OPTIONS = ['5xl', '6xl', '7xl', 'full'] as const;
export type LeatherDetailMaxWidth = (typeof LEATHER_DETAIL_MAX_WIDTH_OPTIONS)[number];

export const LEATHER_DETAIL_FEATURE_COLS_OPTIONS = ['auto', 1, 2, 3, 4] as const;
export type LeatherDetailFeatureColumns = (typeof LEATHER_DETAIL_FEATURE_COLS_OPTIONS)[number];

export const LEATHER_DETAIL_SURFACE_OPTIONS = ['obsidian', 'glass', 'elevated', 'minimal'] as const;
export type LeatherDetailCardSurface = (typeof LEATHER_DETAIL_SURFACE_OPTIONS)[number];

export const LEATHER_DETAIL_ICON_OPTIONS = [
  'Sparkles',
  'Feather',
  'Shield',
  'Layers',
  'ShieldCheck',
  'Award',
  'CheckCircle2',
  'Lock',
  'Globe',
  'Truck',
  'RotateCcw',
] as const;
export type LeatherDetailIconName = (typeof LEATHER_DETAIL_ICON_OPTIONS)[number];

export interface LeatherDetailPresentationConfig {
  sectionAlign: LeatherDetailAlignment;
  layoutDirection: LeatherDetailLayoutDirection;
  sectionPadding: LeatherDetailPadding;
  maxWidth: LeatherDetailMaxWidth;
  showImageOverlay: boolean;
  showSpecsPanel: boolean;
  featureColumns: LeatherDetailFeatureColumns;
  cardSurface: LeatherDetailCardSurface;
  showCardIcons: boolean;
  showBorders: boolean;
}

export interface LeatherSpecItem {
  label: string;
  value: string;
}

export interface LeatherFeatureCardItem {
  title: string;
  description: string;
  iconName?: string;
}

export interface LeatherDetailContent {
  eyebrow?: string;
  heading: string;
  subheading?: string;
  body?: string;
  grainImage?: string;
  grainImageAlt?: string;
  imageEyebrow?: string;
  imageTitle?: string;
  imageCaption?: string;
  specsTitle?: string;
  specsDescription?: string;
  specs: LeatherSpecItem[];
  features: LeatherFeatureCardItem[];
  ctaLabel?: string;
  ctaHref?: string;
  presentation: LeatherDetailPresentationConfig;
}

export const DEFAULT_LEATHER_DETAIL_PRESENTATION: LeatherDetailPresentationConfig = {
  sectionAlign: 'center',
  layoutDirection: 'image-left',
  sectionPadding: 'spacious',
  maxWidth: '7xl',
  showImageOverlay: true,
  showSpecsPanel: true,
  featureColumns: 'auto',
  cardSurface: 'glass',
  showCardIcons: true,
  showBorders: true,
};

function isOneOf<T extends readonly (string | number)[]>(value: unknown, allowed: T): value is T[number] {
  return allowed.includes(value as T[number]);
}

export function normalizeLeatherDetailPresentation(raw: unknown): LeatherDetailPresentationConfig {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawCols =
    src.featureColumns === 'auto'
      ? 'auto'
      : typeof src.featureColumns === 'number'
        ? src.featureColumns
        : Number(src.featureColumns);

  return {
    sectionAlign: isOneOf(src.sectionAlign, LEATHER_DETAIL_ALIGN_OPTIONS)
      ? src.sectionAlign
      : DEFAULT_LEATHER_DETAIL_PRESENTATION.sectionAlign,
    layoutDirection: isOneOf(src.layoutDirection, LEATHER_DETAIL_LAYOUT_OPTIONS)
      ? src.layoutDirection
      : DEFAULT_LEATHER_DETAIL_PRESENTATION.layoutDirection,
    sectionPadding: isOneOf(src.sectionPadding, LEATHER_DETAIL_PADDING_OPTIONS)
      ? src.sectionPadding
      : DEFAULT_LEATHER_DETAIL_PRESENTATION.sectionPadding,
    maxWidth: isOneOf(src.maxWidth, LEATHER_DETAIL_MAX_WIDTH_OPTIONS)
      ? src.maxWidth
      : DEFAULT_LEATHER_DETAIL_PRESENTATION.maxWidth,
    showImageOverlay:
      typeof src.showImageOverlay === 'boolean'
        ? src.showImageOverlay
        : DEFAULT_LEATHER_DETAIL_PRESENTATION.showImageOverlay,
    showSpecsPanel:
      typeof src.showSpecsPanel === 'boolean'
        ? src.showSpecsPanel
        : DEFAULT_LEATHER_DETAIL_PRESENTATION.showSpecsPanel,
    featureColumns: isOneOf(rawCols, LEATHER_DETAIL_FEATURE_COLS_OPTIONS)
      ? rawCols
      : DEFAULT_LEATHER_DETAIL_PRESENTATION.featureColumns,
    cardSurface: isOneOf(src.cardSurface, LEATHER_DETAIL_SURFACE_OPTIONS)
      ? src.cardSurface
      : DEFAULT_LEATHER_DETAIL_PRESENTATION.cardSurface,
    showCardIcons:
      typeof src.showCardIcons === 'boolean'
        ? src.showCardIcons
        : DEFAULT_LEATHER_DETAIL_PRESENTATION.showCardIcons,
    showBorders:
      typeof src.showBorders === 'boolean'
        ? src.showBorders
        : DEFAULT_LEATHER_DETAIL_PRESENTATION.showBorders,
  };
}

export function normalizeLeatherDetailContent(raw: unknown): LeatherDetailContent {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, any>) : {};

  const rawSpecs = Array.isArray(src.specs) && src.specs.length > 0
    ? src.specs
    : Array.isArray(src.detailBullets)
      ? src.detailBullets
      : [];

  const rawFeatures = Array.isArray(src.features) && src.features.length > 0
    ? src.features
    : Array.isArray(src.highlights) && src.highlights.length > 0
      ? src.highlights
      : Array.isArray(src.cards)
        ? src.cards
        : [];

  return {
    eyebrow: typeof src.eyebrow === 'string' ? src.eyebrow : '',
    heading: typeof src.heading === 'string' ? src.heading : typeof src.title === 'string' ? src.title : '',
    subheading: typeof src.subheading === 'string' ? src.subheading : '',
    body:
      typeof src.body === 'string'
        ? src.body
        : typeof src.description === 'string'
          ? src.description
          : '',
    grainImage:
      typeof src.grainImage === 'string'
        ? src.grainImage
        : typeof src.image === 'string'
          ? src.image
          : '',
    grainImageAlt: typeof src.grainImageAlt === 'string' ? src.grainImageAlt : '',
    imageEyebrow: typeof src.imageEyebrow === 'string' ? src.imageEyebrow : '',
    imageTitle: typeof src.imageTitle === 'string' ? src.imageTitle : '',
    imageCaption: typeof src.imageCaption === 'string' ? src.imageCaption : '',
    specsTitle:
      typeof src.specsTitle === 'string'
        ? src.specsTitle
        : typeof src.anatomyTitle === 'string'
          ? src.anatomyTitle
          : '',
    specsDescription:
      typeof src.specsDescription === 'string'
        ? src.specsDescription
        : typeof src.anatomyDesc === 'string'
          ? src.anatomyDesc
          : '',
    specs: rawSpecs
      .filter((s: unknown): s is Record<string, any> => Boolean(s && typeof s === 'object'))
      .map((s: Record<string, any>) => ({
        label: typeof s.label === 'string' ? s.label : '',
        value: typeof s.value === 'string' ? s.value : '',
      })),
    features: rawFeatures
      .filter((f: unknown): f is Record<string, any> => Boolean(f && typeof f === 'object'))
      .map((f: Record<string, any>) => ({
        title: typeof f.title === 'string' ? f.title : '',
        description: typeof f.description === 'string' ? f.description : '',
        iconName: typeof f.iconName === 'string' && f.iconName.trim() ? f.iconName.trim() : 'Sparkles',
      })),
    ctaLabel: typeof src.ctaLabel === 'string' ? src.ctaLabel : '',
    ctaHref: typeof src.ctaHref === 'string' ? src.ctaHref : '/shop',
    presentation: normalizeLeatherDetailPresentation(src.presentation),
  };
}

export function buildLeatherDetailBackendPayload(draftEn: Record<string, any>): Record<string, any> {
  const normalized = normalizeLeatherDetailContent(draftEn);

  const specs = normalized.specs
    .filter((s) => s.label.trim().length > 0 && s.value.trim().length > 0)
    .slice(0, 12)
    .map((s) => ({
      label: s.label.trim(),
      value: s.value.trim(),
    }));

  const features = normalized.features
    .filter((f) => f.title.trim().length > 0 && f.description.trim().length > 0)
    .slice(0, 8)
    .map((f) => ({
      title: f.title.trim(),
      description: f.description.trim(),
      ...(f.iconName ? { iconName: f.iconName } : {}),
    }));

  return {
    eyebrow: normalized.eyebrow || '',
    heading: normalized.heading || '',
    ...(normalized.subheading ? { subheading: normalized.subheading } : {}),
    body: normalized.body || '',
    grainImage: normalized.grainImage || '',
    grainImageAlt: normalized.grainImageAlt || '',
    imageEyebrow: normalized.imageEyebrow || '',
    imageTitle: normalized.imageTitle || '',
    imageCaption: normalized.imageCaption || '',
    specsTitle: normalized.specsTitle || '',
    specsDescription: normalized.specsDescription || '',
    specs,
    features,
    ctaLabel: normalized.ctaLabel || '',
    ctaHref: normalized.ctaHref || '',
    presentation: normalizeLeatherDetailPresentation(normalized.presentation),
  };
}

export function buildLeatherDetailTranslationItPayload(
  draftIt: Record<string, any>,
  draftEn: Record<string, any>
): Record<string, any> {
  const payload: Record<string, any> = {};
  const scalarKeys = [
    'eyebrow',
    'heading',
    'subheading',
    'body',
    'grainImageAlt',
    'imageEyebrow',
    'imageTitle',
    'imageCaption',
    'specsTitle',
    'specsDescription',
    'ctaLabel',
  ] as const;

  for (const key of scalarKeys) {
    if (typeof draftIt?.[key] === 'string' && draftIt[key].trim().length > 0) {
      payload[key] = draftIt[key];
    }
  }

  const itSpecs = Array.isArray(draftIt?.specs) ? draftIt.specs : [];
  const enSpecs = Array.isArray(draftEn?.specs) ? draftEn.specs : [];
  if (itSpecs.length > 0) {
    const hasAnySpecText = itSpecs.some(
      (s: any) =>
        (typeof s?.label === 'string' && s.label.trim().length > 0) ||
        (typeof s?.value === 'string' && s.value.trim().length > 0)
    );
    if (hasAnySpecText) {
      const length = Math.max(itSpecs.length, enSpecs.length);
      payload.specs = Array.from({ length }, (_, idx) => {
        const itItem = itSpecs[idx] || {};
        const enItem = enSpecs[idx] || {};
        const label =
          typeof itItem.label === 'string' && itItem.label.trim()
            ? itItem.label
            : typeof enItem.label === 'string'
              ? enItem.label
              : '';
        const value =
          typeof itItem.value === 'string' && itItem.value.trim()
            ? itItem.value
            : typeof enItem.value === 'string'
              ? enItem.value
              : '';
        return { label, value };
      }).filter((s) => s.label.trim().length > 0 && s.value.trim().length > 0);
    }
  }

  const itFeatures = Array.isArray(draftIt?.features) ? draftIt.features : [];
  const enFeatures = Array.isArray(draftEn?.features) ? draftEn.features : [];
  if (itFeatures.length > 0) {
    const hasAnyFeatureText = itFeatures.some(
      (f: any) =>
        (typeof f?.title === 'string' && f.title.trim().length > 0) ||
        (typeof f?.description === 'string' && f.description.trim().length > 0)
    );
    if (hasAnyFeatureText) {
      const length = Math.max(itFeatures.length, enFeatures.length);
      payload.features = Array.from({ length }, (_, idx) => {
        const itItem = itFeatures[idx] || {};
        const enItem = enFeatures[idx] || {};
        const title =
          typeof itItem.title === 'string' && itItem.title.trim()
            ? itItem.title
            : typeof enItem.title === 'string'
              ? enItem.title
              : '';
        const description =
          typeof itItem.description === 'string' && itItem.description.trim()
            ? itItem.description
            : typeof enItem.description === 'string'
              ? enItem.description
              : '';
        const iconName = typeof enItem.iconName === 'string' ? enItem.iconName : undefined;
        return {
          title,
          description,
          ...(iconName ? { iconName } : {}),
        };
      }).filter((f) => f.title.trim().length > 0 && f.description.trim().length > 0);
    }
  }

  return payload;
}

export function mergeLeatherDetailPreviewContent(
  draftEn: Record<string, any>,
  draftIt: Record<string, any>,
  locale: 'en' | 'it'
): LeatherDetailContent {
  const en = normalizeLeatherDetailContent(draftEn);
  if (locale === 'en') {
    return en;
  }

  const it = draftIt && typeof draftIt === 'object' ? draftIt : {};
  const itSpecs = Array.isArray(it.specs) ? it.specs : [];
  const itFeatures = Array.isArray(it.features) ? it.features : [];

  return {
    ...en,
    eyebrow: typeof it.eyebrow === 'string' && it.eyebrow.trim() ? it.eyebrow : en.eyebrow,
    heading: typeof it.heading === 'string' && it.heading.trim() ? it.heading : en.heading,
    subheading:
      typeof it.subheading === 'string' && it.subheading.trim() ? it.subheading : en.subheading,
    body: typeof it.body === 'string' && it.body.trim() ? it.body : en.body,
    grainImageAlt:
      typeof it.grainImageAlt === 'string' && it.grainImageAlt.trim()
        ? it.grainImageAlt
        : en.grainImageAlt,
    imageEyebrow:
      typeof it.imageEyebrow === 'string' && it.imageEyebrow.trim()
        ? it.imageEyebrow
        : en.imageEyebrow,
    imageTitle:
      typeof it.imageTitle === 'string' && it.imageTitle.trim() ? it.imageTitle : en.imageTitle,
    imageCaption:
      typeof it.imageCaption === 'string' && it.imageCaption.trim()
        ? it.imageCaption
        : en.imageCaption,
    specsTitle:
      typeof it.specsTitle === 'string' && it.specsTitle.trim() ? it.specsTitle : en.specsTitle,
    specsDescription:
      typeof it.specsDescription === 'string' && it.specsDescription.trim()
        ? it.specsDescription
        : en.specsDescription,
    ctaLabel: typeof it.ctaLabel === 'string' && it.ctaLabel.trim() ? it.ctaLabel : en.ctaLabel,
    specs: en.specs.map((s, idx) => {
      const itItem = itSpecs[idx];
      return {
        label:
          itItem && typeof itItem.label === 'string' && itItem.label.trim()
            ? itItem.label
            : s.label,
        value:
          itItem && typeof itItem.value === 'string' && itItem.value.trim()
            ? itItem.value
            : s.value,
      };
    }),
    features: en.features.map((f, idx) => {
      const itItem = itFeatures[idx];
      return {
        ...f,
        title:
          itItem && typeof itItem.title === 'string' && itItem.title.trim()
            ? itItem.title
            : f.title,
        description:
          itItem && typeof itItem.description === 'string' && itItem.description.trim()
            ? itItem.description
            : f.description,
      };
    }),
    presentation: en.presentation,
  };
}
