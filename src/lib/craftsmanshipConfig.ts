/**
 * Shared Craftsmanship & Heritage Content and Presentation Contract
 *
 * Coordinated between `leathermart-admin`, `leathermart-server`, and `leathermart` (Storefront),
 * matching `..\leathermart\src\sections\Craftsmanship.tsx` and
 * `..\leathermart-server\src\validators\landingPage.validator.js` (`craftsmanshipContentSchema`).
 */

export const CRAFTSMANSHIP_COLUMNS_OPTIONS = [1, 2, 3, 4] as const;
export type CraftsmanshipColumns = (typeof CRAFTSMANSHIP_COLUMNS_OPTIONS)[number];

export const CRAFTSMANSHIP_ALIGN_OPTIONS = ['left', 'center'] as const;
export type CraftsmanshipAlignment = (typeof CRAFTSMANSHIP_ALIGN_OPTIONS)[number];

export const CRAFTSMANSHIP_SPACING_OPTIONS = ['compact', 'normal', 'relaxed'] as const;
export type CraftsmanshipSpacing = (typeof CRAFTSMANSHIP_SPACING_OPTIONS)[number];

export const CRAFTSMANSHIP_PADDING_OPTIONS = ['compact', 'normal', 'spacious'] as const;
export type CraftsmanshipPadding = (typeof CRAFTSMANSHIP_PADDING_OPTIONS)[number];

export const CRAFTSMANSHIP_MAX_WIDTH_OPTIONS = ['5xl', '6xl', '7xl', 'full'] as const;
export type CraftsmanshipMaxWidth = (typeof CRAFTSMANSHIP_MAX_WIDTH_OPTIONS)[number];

export const CRAFTSMANSHIP_SURFACE_OPTIONS = ['obsidian', 'glass', 'elevated', 'minimal'] as const;
export type CraftsmanshipCardSurface = (typeof CRAFTSMANSHIP_SURFACE_OPTIONS)[number];

export const CRAFTSMANSHIP_TITLE_VARIANT_OPTIONS = ['serif-sm', 'serif-md', 'serif-lg'] as const;
export type CraftsmanshipTitleVariant = (typeof CRAFTSMANSHIP_TITLE_VARIANT_OPTIONS)[number];

export const CRAFTSMANSHIP_DESC_VARIANT_OPTIONS = ['xs-muted', 'sm-muted', 'xs-primary'] as const;
export type CraftsmanshipDescVariant = (typeof CRAFTSMANSHIP_DESC_VARIANT_OPTIONS)[number];

export const CRAFTSMANSHIP_CALLOUT_VARIANT_OPTIONS = ['gradient', 'solid', 'minimal'] as const;
export type CraftsmanshipCalloutVariant = (typeof CRAFTSMANSHIP_CALLOUT_VARIANT_OPTIONS)[number];

export interface CraftsmanshipPresentationConfig {
  columns: CraftsmanshipColumns;
  sectionAlign: CraftsmanshipAlignment;
  cardAlign: CraftsmanshipAlignment;
  cardGap: CraftsmanshipSpacing;
  sectionPadding: CraftsmanshipPadding;
  maxWidth: CraftsmanshipMaxWidth;
  showBorders: boolean;
  showNumbers: boolean;
  showDetail: boolean;
  cardSurface: CraftsmanshipCardSurface;
  titleVariant: CraftsmanshipTitleVariant;
  descriptionVariant: CraftsmanshipDescVariant;
  showCallout: boolean;
  calloutVariant: CraftsmanshipCalloutVariant;
}

export interface CraftsmanshipPillarItem {
  number?: string;
  title: string;
  description: string;
  detail?: string;
}

export interface CraftsmanshipContent {
  eyebrow?: string;
  heading: string;
  body?: string;
  pillars: CraftsmanshipPillarItem[];
  calloutHeading?: string;
  calloutDesc?: string;
  ctaLabel?: string;
  ctaHref?: string;
  presentation: CraftsmanshipPresentationConfig;
}

export const DEFAULT_CRAFTSMANSHIP_PRESENTATION: CraftsmanshipPresentationConfig = {
  columns: 4,
  sectionAlign: 'left',
  cardAlign: 'left',
  cardGap: 'relaxed',
  sectionPadding: 'spacious',
  maxWidth: '7xl',
  showBorders: true,
  showNumbers: true,
  showDetail: true,
  cardSurface: 'obsidian',
  titleVariant: 'serif-lg',
  descriptionVariant: 'xs-muted',
  showCallout: true,
  calloutVariant: 'gradient',
};

function isOneOf<T extends readonly (string | number)[]>(value: unknown, allowed: T): value is T[number] {
  return allowed.includes(value as T[number]);
}

export function normalizeCraftsmanshipPresentation(raw: unknown): CraftsmanshipPresentationConfig {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const parsedCols = typeof src.columns === 'number' ? src.columns : Number(src.columns);

  return {
    columns: isOneOf(parsedCols, CRAFTSMANSHIP_COLUMNS_OPTIONS)
      ? parsedCols
      : DEFAULT_CRAFTSMANSHIP_PRESENTATION.columns,
    sectionAlign: isOneOf(src.sectionAlign, CRAFTSMANSHIP_ALIGN_OPTIONS)
      ? src.sectionAlign
      : DEFAULT_CRAFTSMANSHIP_PRESENTATION.sectionAlign,
    cardAlign: isOneOf(src.cardAlign, CRAFTSMANSHIP_ALIGN_OPTIONS)
      ? src.cardAlign
      : DEFAULT_CRAFTSMANSHIP_PRESENTATION.cardAlign,
    cardGap: isOneOf(src.cardGap, CRAFTSMANSHIP_SPACING_OPTIONS)
      ? src.cardGap
      : DEFAULT_CRAFTSMANSHIP_PRESENTATION.cardGap,
    sectionPadding: isOneOf(src.sectionPadding, CRAFTSMANSHIP_PADDING_OPTIONS)
      ? src.sectionPadding
      : DEFAULT_CRAFTSMANSHIP_PRESENTATION.sectionPadding,
    maxWidth: isOneOf(src.maxWidth, CRAFTSMANSHIP_MAX_WIDTH_OPTIONS)
      ? src.maxWidth
      : DEFAULT_CRAFTSMANSHIP_PRESENTATION.maxWidth,
    showBorders:
      typeof src.showBorders === 'boolean' ? src.showBorders : DEFAULT_CRAFTSMANSHIP_PRESENTATION.showBorders,
    showNumbers:
      typeof src.showNumbers === 'boolean' ? src.showNumbers : DEFAULT_CRAFTSMANSHIP_PRESENTATION.showNumbers,
    showDetail:
      typeof src.showDetail === 'boolean' ? src.showDetail : DEFAULT_CRAFTSMANSHIP_PRESENTATION.showDetail,
    cardSurface: isOneOf(src.cardSurface, CRAFTSMANSHIP_SURFACE_OPTIONS)
      ? src.cardSurface
      : DEFAULT_CRAFTSMANSHIP_PRESENTATION.cardSurface,
    titleVariant: isOneOf(src.titleVariant, CRAFTSMANSHIP_TITLE_VARIANT_OPTIONS)
      ? src.titleVariant
      : DEFAULT_CRAFTSMANSHIP_PRESENTATION.titleVariant,
    descriptionVariant: isOneOf(src.descriptionVariant, CRAFTSMANSHIP_DESC_VARIANT_OPTIONS)
      ? src.descriptionVariant
      : DEFAULT_CRAFTSMANSHIP_PRESENTATION.descriptionVariant,
    showCallout:
      typeof src.showCallout === 'boolean' ? src.showCallout : DEFAULT_CRAFTSMANSHIP_PRESENTATION.showCallout,
    calloutVariant: isOneOf(src.calloutVariant, CRAFTSMANSHIP_CALLOUT_VARIANT_OPTIONS)
      ? src.calloutVariant
      : DEFAULT_CRAFTSMANSHIP_PRESENTATION.calloutVariant,
  };
}

export function normalizeCraftsmanshipContent(raw: unknown): CraftsmanshipContent {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, any>) : {};
  const rawPillars = Array.isArray(src.pillars)
    ? src.pillars
    : Array.isArray(src.principles)
    ? src.principles
    : [];

  return {
    eyebrow: typeof src.eyebrow === 'string' ? src.eyebrow : '',
    heading: typeof src.heading === 'string' ? src.heading : typeof src.title === 'string' ? src.title : '',
    body:
      typeof src.body === 'string'
        ? src.body
        : typeof src.description === 'string'
        ? src.description
        : typeof src.subheading === 'string'
        ? src.subheading
        : '',
    pillars: rawPillars.map((item: any) => ({
      number: typeof item?.number === 'string' ? item.number : '',
      title: typeof item?.title === 'string' ? item.title : '',
      description: typeof item?.description === 'string' ? item.description : '',
      detail: typeof item?.detail === 'string' ? item.detail : '',
    })),
    calloutHeading: typeof src.calloutHeading === 'string' ? src.calloutHeading : '',
    calloutDesc: typeof src.calloutDesc === 'string' ? src.calloutDesc : '',
    ctaLabel: typeof src.ctaLabel === 'string' ? src.ctaLabel : '',
    ctaHref: typeof src.ctaHref === 'string' ? src.ctaHref : '',
    presentation: normalizeCraftsmanshipPresentation(src.presentation),
  };
}

export function buildCraftsmanshipBackendPayload(content: Record<string, any>): CraftsmanshipContent {
  const pillars = Array.isArray(content?.pillars) ? content.pillars : [];

  return {
    eyebrow: typeof content?.eyebrow === 'string' ? content.eyebrow : '',
    heading: typeof content?.heading === 'string' ? content.heading : '',
    body: typeof content?.body === 'string' ? content.body : '',
    pillars: pillars.map((p: any) => ({
      ...(typeof p?.number === 'string' && p.number.trim() ? { number: p.number.trim() } : {}),
      title: typeof p?.title === 'string' ? p.title : '',
      description: typeof p?.description === 'string' ? p.description : '',
      ...(typeof p?.detail === 'string' && p.detail.trim() ? { detail: p.detail.trim() } : {}),
    })),
    calloutHeading: typeof content?.calloutHeading === 'string' ? content.calloutHeading : '',
    calloutDesc: typeof content?.calloutDesc === 'string' ? content.calloutDesc : '',
    ctaLabel: typeof content?.ctaLabel === 'string' ? content.ctaLabel : '',
    ctaHref: typeof content?.ctaHref === 'string' ? content.ctaHref : '',
    presentation: normalizeCraftsmanshipPresentation(content?.presentation),
  };
}

export function buildCraftsmanshipTranslationItPayload(
  draftIt: Record<string, any>,
  draftEn: Record<string, any>
): Record<string, any> {
  const payload: Record<string, any> = {};

  for (const key of ['eyebrow', 'heading', 'body', 'calloutHeading', 'calloutDesc', 'ctaLabel'] as const) {
    if (typeof draftIt?.[key] === 'string' && draftIt[key].trim()) {
      payload[key] = draftIt[key];
    }
  }

  const itPillars = Array.isArray(draftIt?.pillars) ? draftIt.pillars : [];
  const enPillars = Array.isArray(draftEn?.pillars) ? draftEn.pillars : [];

  if (itPillars.length > 0) {
    const hasAnyTranslatedText = itPillars.some(
      (p: any) =>
        (typeof p?.title === 'string' && p.title.trim().length > 0) ||
        (typeof p?.description === 'string' && p.description.trim().length > 0) ||
        (typeof p?.detail === 'string' && p.detail.trim().length > 0)
    );

    if (hasAnyTranslatedText) {
      const length = Math.max(itPillars.length, enPillars.length);
      payload.pillars = Array.from({ length }, (_, idx) => {
        const itItem = itPillars[idx] || {};
        const enItem = enPillars[idx] || {};
        const number =
          typeof itItem.number === 'string' && itItem.number.trim()
            ? itItem.number
            : typeof enItem.number === 'string'
            ? enItem.number
            : '';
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
        const detail =
          typeof itItem.detail === 'string' && itItem.detail.trim()
            ? itItem.detail
            : typeof enItem.detail === 'string'
            ? enItem.detail
            : '';

        return {
          ...(number ? { number } : {}),
          title,
          description,
          ...(detail ? { detail } : {}),
        };
      }).filter((p) => p.title.trim().length > 0 && p.description.trim().length > 0);
    }
  }

  return payload;
}

export function mergeCraftsmanshipPreviewContent(
  draftEn: Record<string, any>,
  draftIt: Record<string, any> | null | undefined,
  locale: 'en' | 'it'
): CraftsmanshipContent {
  const base = normalizeCraftsmanshipContent(draftEn);
  if (locale !== 'it' || !draftIt || typeof draftIt !== 'object') {
    return base;
  }

  const itPillars = Array.isArray(draftIt.pillars) ? draftIt.pillars : [];
  return {
    ...base,
    eyebrow: typeof draftIt.eyebrow === 'string' && draftIt.eyebrow.trim() ? draftIt.eyebrow : base.eyebrow,
    heading: typeof draftIt.heading === 'string' && draftIt.heading.trim() ? draftIt.heading : base.heading,
    body: typeof draftIt.body === 'string' && draftIt.body.trim() ? draftIt.body : base.body,
    calloutHeading:
      typeof draftIt.calloutHeading === 'string' && draftIt.calloutHeading.trim()
        ? draftIt.calloutHeading
        : base.calloutHeading,
    calloutDesc:
      typeof draftIt.calloutDesc === 'string' && draftIt.calloutDesc.trim()
        ? draftIt.calloutDesc
        : base.calloutDesc,
    ctaLabel: typeof draftIt.ctaLabel === 'string' && draftIt.ctaLabel.trim() ? draftIt.ctaLabel : base.ctaLabel,
    pillars: base.pillars.map((pillar, idx) => {
      const itPillar = itPillars[idx];
      if (!itPillar || typeof itPillar !== 'object') return pillar;
      return {
        ...pillar,
        number: typeof itPillar.number === 'string' && itPillar.number.trim() ? itPillar.number : pillar.number,
        title: typeof itPillar.title === 'string' && itPillar.title.trim() ? itPillar.title : pillar.title,
        description:
          typeof itPillar.description === 'string' && itPillar.description.trim()
            ? itPillar.description
            : pillar.description,
        detail: typeof itPillar.detail === 'string' && itPillar.detail.trim() ? itPillar.detail : pillar.detail,
      };
    }),
    presentation: base.presentation,
  };
}
