/**
 * Shared Trust Section Content & Presentation Configuration Contract
 *
 * Coordinated between `leathermart-admin`, `leathermart-server`, and `leathermart` (Storefront),
 * matching the AuraAdorn luxury visual system (`#0A0908` obsidian, `#C5A47E` champagne gold)
 * and `leathermart-server/src/validators/landingPage.validator.js` (`trustSectionContentSchema`).
 */

export const TRUST_ICON_OPTIONS = [
  'Truck',
  'Sparkles',
  'ShieldCheck',
  'RotateCcw',
  'Award',
  'Lock',
  'Globe',
  'CheckCircle2',
] as const;

export type TrustIconName = (typeof TRUST_ICON_OPTIONS)[number];

export const TRUST_COLUMNS_OPTIONS = [1, 2, 3, 4] as const;
export type TrustColumns = (typeof TRUST_COLUMNS_OPTIONS)[number];

export const TRUST_ALIGN_OPTIONS = ['left', 'center'] as const;
export type TrustAlignment = (typeof TRUST_ALIGN_OPTIONS)[number];

export const TRUST_CARD_SURFACE_OPTIONS = ['obsidian', 'glass', 'elevated', 'minimal'] as const;
export type TrustCardSurface = (typeof TRUST_CARD_SURFACE_OPTIONS)[number];

export const TRUST_SPACING_OPTIONS = ['compact', 'normal', 'relaxed'] as const;
export type TrustSpacing = (typeof TRUST_SPACING_OPTIONS)[number];

export const TRUST_SECTION_PADDING_OPTIONS = ['compact', 'normal', 'spacious'] as const;
export type TrustSectionPadding = (typeof TRUST_SECTION_PADDING_OPTIONS)[number];

export const TRUST_MAX_WIDTH_OPTIONS = ['5xl', '6xl', '7xl', 'full'] as const;
export type TrustMaxWidth = (typeof TRUST_MAX_WIDTH_OPTIONS)[number];

export const TRUST_ICON_SIZE_OPTIONS = ['sm', 'md', 'lg'] as const;
export type TrustIconSize = (typeof TRUST_ICON_SIZE_OPTIONS)[number];

export const TRUST_TITLE_VARIANT_OPTIONS = ['serif-sm', 'serif-md', 'serif-lg', 'sans-bold'] as const;
export type TrustTitleVariant = (typeof TRUST_TITLE_VARIANT_OPTIONS)[number];

export const TRUST_DESCRIPTION_VARIANT_OPTIONS = ['xs-muted', 'sm-muted', 'xs-primary'] as const;
export type TrustDescriptionVariant = (typeof TRUST_DESCRIPTION_VARIANT_OPTIONS)[number];

export interface TrustPresentationConfig {
  columns: TrustColumns;
  sectionAlign: TrustAlignment;
  cardAlign: TrustAlignment;
  showIcons: boolean;
  showFooters: boolean;
  showBorders: boolean;
  cardSurface: TrustCardSurface;
  cardGap: TrustSpacing;
  sectionPadding: TrustSectionPadding;
  maxWidth: TrustMaxWidth;
  iconSize: TrustIconSize;
  titleVariant: TrustTitleVariant;
  descriptionVariant: TrustDescriptionVariant;
}

export interface TrustPerkItem {
  id?: string;
  iconName?: TrustIconName;
  title: string;
  description: string;
  subtext?: string;
}

export interface TrustSectionContent {
  eyebrow?: string;
  heading?: string;
  description?: string;
  perks: TrustPerkItem[];
  presentation: TrustPresentationConfig;
}

export const DEFAULT_TRUST_PRESENTATION: TrustPresentationConfig = {
  columns: 4,
  sectionAlign: 'center',
  cardAlign: 'left',
  showIcons: true,
  showFooters: true,
  showBorders: true,
  cardSurface: 'glass',
  cardGap: 'relaxed',
  sectionPadding: 'spacious',
  maxWidth: '7xl',
  iconSize: 'md',
  titleVariant: 'serif-md',
  descriptionVariant: 'xs-muted',
};

function isOneOf<T extends readonly (string | number)[]>(
  value: unknown,
  allowed: T
): value is T[number] {
  return allowed.includes(value as T[number]);
}

export function normalizeTrustIconName(raw: unknown): TrustIconName {
  if (typeof raw === 'string' && isOneOf(raw, TRUST_ICON_OPTIONS)) {
    return raw;
  }
  return 'ShieldCheck';
}

/**
 * Normalizes any raw presentation object into a safe, enum-validated TrustPresentationConfig.
 * Unknown or invalid values fall back to AuraAdorn Storefront defaults.
 */
export function normalizeTrustPresentation(raw: unknown): TrustPresentationConfig {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const parsedCols = typeof src.columns === 'number' ? src.columns : Number(src.columns);

  return {
    columns: isOneOf(parsedCols, TRUST_COLUMNS_OPTIONS) ? parsedCols : DEFAULT_TRUST_PRESENTATION.columns,
    sectionAlign: isOneOf(src.sectionAlign, TRUST_ALIGN_OPTIONS)
      ? src.sectionAlign
      : DEFAULT_TRUST_PRESENTATION.sectionAlign,
    cardAlign: isOneOf(src.cardAlign, TRUST_ALIGN_OPTIONS)
      ? src.cardAlign
      : DEFAULT_TRUST_PRESENTATION.cardAlign,
    showIcons: typeof src.showIcons === 'boolean' ? src.showIcons : DEFAULT_TRUST_PRESENTATION.showIcons,
    showFooters: typeof src.showFooters === 'boolean' ? src.showFooters : DEFAULT_TRUST_PRESENTATION.showFooters,
    showBorders: typeof src.showBorders === 'boolean' ? src.showBorders : DEFAULT_TRUST_PRESENTATION.showBorders,
    cardSurface: isOneOf(src.cardSurface, TRUST_CARD_SURFACE_OPTIONS)
      ? src.cardSurface
      : DEFAULT_TRUST_PRESENTATION.cardSurface,
    cardGap: isOneOf(src.cardGap, TRUST_SPACING_OPTIONS) ? src.cardGap : DEFAULT_TRUST_PRESENTATION.cardGap,
    sectionPadding: isOneOf(src.sectionPadding, TRUST_SECTION_PADDING_OPTIONS)
      ? src.sectionPadding
      : DEFAULT_TRUST_PRESENTATION.sectionPadding,
    maxWidth: isOneOf(src.maxWidth, TRUST_MAX_WIDTH_OPTIONS)
      ? src.maxWidth
      : DEFAULT_TRUST_PRESENTATION.maxWidth,
    iconSize: isOneOf(src.iconSize, TRUST_ICON_SIZE_OPTIONS)
      ? src.iconSize
      : DEFAULT_TRUST_PRESENTATION.iconSize,
    titleVariant: isOneOf(src.titleVariant, TRUST_TITLE_VARIANT_OPTIONS)
      ? src.titleVariant
      : DEFAULT_TRUST_PRESENTATION.titleVariant,
    descriptionVariant: isOneOf(src.descriptionVariant, TRUST_DESCRIPTION_VARIANT_OPTIONS)
      ? src.descriptionVariant
      : DEFAULT_TRUST_PRESENTATION.descriptionVariant,
  };
}

/**
 * Hydrates a Trust Section content payload directly from authoritative backend data,
 * providing safe defaults for legacy `{ heading, perks }` records.
 */
export function normalizeTrustSectionContent(raw: unknown): TrustSectionContent {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, any>) : {};
  const rawPerks = Array.isArray(src.perks) ? src.perks : [];

  return {
    eyebrow: typeof src.eyebrow === 'string' ? src.eyebrow : '',
    heading: typeof src.heading === 'string' ? src.heading : '',
    description:
      typeof src.description === 'string'
        ? src.description
        : typeof src.body === 'string'
        ? src.body
        : '',
    perks: rawPerks.map((item: any) => ({
      ...(typeof item?.id === 'string' && item.id.trim() ? { id: item.id.trim() } : {}),
      iconName: normalizeTrustIconName(item?.iconName),
      title: typeof item?.title === 'string' ? item.title : '',
      description: typeof item?.description === 'string' ? item.description : '',
      subtext: typeof item?.subtext === 'string' ? item.subtext : '',
    })),
    presentation: normalizeTrustPresentation(src.presentation),
  };
}

/**
 * Builds the complete, strict-schema-compliant backend payload for `POST /admin/content/homepage`
 * and `PATCH /admin/content/homepage/:id` (`trustSectionContentSchema`).
 */
export function buildTrustSectionBackendPayload(content: Record<string, any>): TrustSectionContent {
  const perks = Array.isArray(content?.perks) ? content.perks : [];

  return {
    eyebrow: typeof content?.eyebrow === 'string' ? content.eyebrow : '',
    heading: typeof content?.heading === 'string' ? content.heading : '',
    description: typeof content?.description === 'string' ? content.description : '',
    perks: perks.map((p: any) => ({
      ...(typeof p?.id === 'string' && p.id.trim() ? { id: p.id.trim() } : {}),
      iconName: normalizeTrustIconName(p?.iconName),
      title: typeof p?.title === 'string' ? p.title : '',
      description: typeof p?.description === 'string' ? p.description : '',
      subtext: typeof p?.subtext === 'string' ? p.subtext : '',
    })),
    presentation: normalizeTrustPresentation(content?.presentation),
  };
}

/**
 * Builds the Italian translation payload for `PATCH /admin/content/homepage/:id/translations/it`,
 * excluding canonical presentation/layout settings and icon identifiers so Italian edits
 * never overwrite English content or presentation configuration.
 */
export function buildTrustTranslationItPayload(
  draftIt: Record<string, any>,
  draftEn: Record<string, any>
): Record<string, any> {
  const payload: Record<string, any> = {};

  if (typeof draftIt?.eyebrow === 'string' && draftIt.eyebrow.trim()) {
    payload.eyebrow = draftIt.eyebrow;
  }
  if (typeof draftIt?.heading === 'string' && draftIt.heading.trim()) {
    payload.heading = draftIt.heading;
  }
  if (typeof draftIt?.description === 'string' && draftIt.description.trim()) {
    payload.description = draftIt.description;
  }

  const itPerks = Array.isArray(draftIt?.perks) ? draftIt.perks : [];
  const enPerks = Array.isArray(draftEn?.perks) ? draftEn.perks : [];

  if (itPerks.length > 0) {
    const hasAnyTranslatedPerkText = itPerks.some(
      (p: any) =>
        (typeof p?.title === 'string' && p.title.trim().length > 0) ||
        (typeof p?.description === 'string' && p.description.trim().length > 0) ||
        (typeof p?.subtext === 'string' && p.subtext.trim().length > 0)
    );

    if (hasAnyTranslatedPerkText) {
      const length = Math.max(itPerks.length, enPerks.length);
      payload.perks = Array.from({ length }, (_, idx) => {
        const itItem = itPerks[idx] || {};
        const enItem = enPerks[idx] || {};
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
        const subtext =
          typeof itItem.subtext === 'string' && itItem.subtext.trim()
            ? itItem.subtext
            : typeof enItem.subtext === 'string'
            ? enItem.subtext
            : '';

        return {
          title,
          description,
          ...(subtext ? { subtext } : {}),
        };
      }).filter((p) => p.title.trim().length > 0 && p.description.trim().length > 0);
    }
  }

  return payload;
}

/**
 * Merges canonical English content + presentation with localized Italian text for live preview,
 * always preserving English presentation settings and icon identifiers.
 */
export function mergeTrustPreviewContent(
  draftEn: Record<string, any>,
  draftIt: Record<string, any> | null | undefined,
  locale: 'en' | 'it'
): TrustSectionContent {
  const base = normalizeTrustSectionContent(draftEn);
  if (locale !== 'it' || !draftIt || typeof draftIt !== 'object') {
    return base;
  }

  const itPerks = Array.isArray(draftIt.perks) ? draftIt.perks : [];
  return {
    ...base,
    eyebrow: typeof draftIt.eyebrow === 'string' && draftIt.eyebrow.trim() ? draftIt.eyebrow : base.eyebrow,
    heading: typeof draftIt.heading === 'string' && draftIt.heading.trim() ? draftIt.heading : base.heading,
    description:
      typeof draftIt.description === 'string' && draftIt.description.trim()
        ? draftIt.description
        : base.description,
    perks: base.perks.map((perk, idx) => {
      const itPerk = itPerks[idx];
      if (!itPerk || typeof itPerk !== 'object') return perk;
      return {
        ...perk,
        title: typeof itPerk.title === 'string' && itPerk.title.trim() ? itPerk.title : perk.title,
        description:
          typeof itPerk.description === 'string' && itPerk.description.trim()
            ? itPerk.description
            : perk.description,
        subtext: typeof itPerk.subtext === 'string' && itPerk.subtext.trim() ? itPerk.subtext : perk.subtext,
      };
    }),
    presentation: base.presentation,
  };
}
