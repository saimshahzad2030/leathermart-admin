import type { LandingSectionDetail, LandingSectionSummary, LandingSectionType } from './api/landingPage';
import { normalizeCraftsmanshipContent } from './craftsmanshipConfig';
import { normalizeLeatherDetailContent } from './leatherDetailConfig';
import { normalizeTrustSectionContent } from './trustSectionConfig';

export type LandingPublicationState = 'draft' | 'published' | 'unpublished_changes' | 'publishing';

export interface CraftsmanshipPillar {
  number?: string;
  title: string;
  description: string;
  detail?: string;
}

export interface InitializedSectionEditorState {
  id: string;
  sectionKey: string;
  sectionType: LandingSectionDetail['sectionType'];
  title: string;
  isVisible: boolean;
  isPublished: boolean;
  publishedAt: string | null;
  version: number;
  draftEn: Record<string, any>;
  draftIt: Record<string, any>;
  publishedContent: Record<string, any> | null;
  hasUnpublishedChanges: boolean;
  isItStale: boolean;
}

function stableClone<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(stableClone) as unknown as T;
  const out: Record<string, any> = {};
  for (const key of Object.keys(value as Record<string, any>)) {
    out[key] = stableClone((value as Record<string, any>)[key]);
  }
  return out as T;
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`;
}

const IGNORED_COMPARISON_KEYS = new Set([
  'id',
  'createdAt',
  'updatedAt',
  'publishedAt',
  'version',
  'sortOrder',
  'draftSourceHash',
  'itSourceHash',
]);

function stripComparisonMetadata(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(stripComparisonMetadata);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (IGNORED_COMPARISON_KEYS.has(k) || v === undefined) continue;
    out[k] = stripComparisonMetadata(v);
  }
  return out;
}

/**
 * Normalizes section content (including legacy aliases and presentation defaults)
 * so canonical draft-vs-published comparisons do not produce false positives or false negatives.
 */
export function normalizeSectionContentForComparison(
  sectionType: LandingSectionType | string,
  rawContent: unknown
): Record<string, any> {
  const src = rawContent && typeof rawContent === 'object' ? stableClone(rawContent as Record<string, any>) : {};

  if (sectionType === 'trust_section') {
    return stripComparisonMetadata(normalizeTrustSectionContent(src)) as Record<string, any>;
  }
  if (sectionType === 'craftsmanship') {
    return stripComparisonMetadata(normalizeCraftsmanshipContent(src)) as Record<string, any>;
  }
  if (sectionType === 'leather_detail_showcase') {
    return stripComparisonMetadata(normalizeLeatherDetailContent(src)) as Record<string, any>;
  }

  return stripComparisonMetadata(src) as Record<string, any>;
}

/**
 * Returns true only when a published snapshot exists AND the canonical draft differs from it.
 */
export function hasMeaningfulDraftChanges(
  sectionType: LandingSectionType | string,
  draftContent: unknown,
  publishedContent: unknown
): boolean {
  if (!publishedContent || typeof publishedContent !== 'object') {
    return false;
  }
  const normalizedDraft = normalizeSectionContentForComparison(sectionType, draftContent);
  const normalizedPublished = normalizeSectionContentForComparison(sectionType, publishedContent);
  return stableStringify(normalizedDraft) !== stableStringify(normalizedPublished);
}

/**
 * Resolves the authoritative publication state for a landing section row.
 */
export function resolveSectionPublicationState(
  section: Pick<LandingSectionSummary, 'sectionType' | 'isPublished' | 'hasUnpublishedChanges'>,
  options?: {
    detail?: Pick<LandingSectionDetail, 'draftContent' | 'publishedContent'> | null;
    isPublishing?: boolean;
  }
): LandingPublicationState {
  if (options?.isPublishing) {
    return 'publishing';
  }
  if (!section.isPublished) {
    return 'draft';
  }
  if (typeof section.hasUnpublishedChanges === 'boolean') {
    return section.hasUnpublishedChanges ? 'unpublished_changes' : 'published';
  }
  if (options?.detail) {
    return hasMeaningfulDraftChanges(
      section.sectionType,
      options.detail.draftContent,
      options.detail.publishedContent
    )
      ? 'unpublished_changes'
      : 'published';
  }
  return 'published';
}

export function getPublicationBadgeMeta(state: LandingPublicationState): {
  label: string;
  className: string;
} {
  switch (state) {
    case 'publishing':
      return {
        label: 'Publishing...',
        className: 'bg-amber-500/15 text-amber-300 border border-amber-500/30',
      };
    case 'unpublished_changes':
      return {
        label: 'Unpublished Changes',
        className: 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
      };
    case 'published':
      return {
        label: 'Published',
        className: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
      };
    case 'draft':
    default:
      return {
        label: 'Draft',
        className: 'bg-zinc-500/15 text-zinc-300 border border-zinc-500/25',
      };
  }
}

/**
 * Initializes editor state from a backend LandingSectionDetail record.
 * Preserves all properties and array entries in draftContent and draftTranslationsIt
 * without truncating or discarding unrepresented fields, and keeps publishedContent separate.
 */
export function initializeSectionEditorState(detail: LandingSectionDetail): InitializedSectionEditorState {
  const draftEn = detail.draftContent ? stableClone(detail.draftContent) : {};
  const draftIt = detail.draftTranslationsIt ? stableClone(detail.draftTranslationsIt) : {};
  const publishedContent = detail.publishedContent ? stableClone(detail.publishedContent) : null;

  const hasUnpublishedChanges = Boolean(
    detail.isPublished && hasMeaningfulDraftChanges(detail.sectionType, draftEn, publishedContent)
  );

  return {
    id: detail.id,
    sectionKey: detail.sectionKey,
    sectionType: detail.sectionType,
    title: detail.title,
    isVisible: detail.isVisible,
    isPublished: detail.isPublished,
    publishedAt: detail.publishedAt,
    version: detail.version,
    draftEn,
    draftIt,
    publishedContent,
    hasUnpublishedChanges,
    isItStale: detail.translationStatus?.isItStale ?? false,
  };
}

/**
 * Reorders an array item up (-1) or down (+1) without mutating the source array or truncating items.
 */
export function moveArrayItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const targetIndex = index + direction;
  if (index < 0 || index >= items.length || targetIndex < 0 || targetIndex >= items.length) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(index, 1);
  next.splice(targetIndex, 0, moved);
  return next;
}

/**
 * Updates a single item in a localized array while keeping array length aligned
 * with the canonical English array and preserving all existing properties on each item.
 */
export function updateLocalizedItem<T extends Record<string, any>>(
  currentItems: unknown,
  canonicalItems: unknown,
  index: number,
  patch: Partial<T>
): T[] {
  const current = Array.isArray(currentItems) ? currentItems : [];
  const canonical = Array.isArray(canonicalItems) ? canonicalItems : [];
  const targetLength = Math.max(current.length, canonical.length, index + 1);

  const next = Array.from({ length: targetLength }, (_, i) => {
    const existing = current[i];
    const base =
      existing && typeof existing === 'object' ? stableClone(existing as Record<string, any>) : {};
    return {
      title: typeof base.title === 'string' ? base.title : '',
      description: typeof base.description === 'string' ? base.description : '',
      ...base,
    } as unknown as T;
  });

  next[index] = {
    ...next[index],
    ...patch,
  };

  return next;
}

/**
 * Updates a single pillar in a localized pillars array while keeping array length aligned
 * with the canonical English pillars array when needed.
 */
export function updateLocalizedPillar(
  currentPillars: unknown,
  canonicalPillars: unknown,
  index: number,
  patch: Partial<CraftsmanshipPillar>
): CraftsmanshipPillar[] {
  return updateLocalizedItem<CraftsmanshipPillar>(currentPillars, canonicalPillars, index, patch);
}

/**
 * Builds an update payload for draftContent while preserving any existing properties
 * not explicitly modified in the patch.
 */
export function mergeDraftContent(
  existingDraft: Record<string, any>,
  patch: Record<string, any>
): Record<string, any> {
  return {
    ...stableClone(existingDraft),
    ...stableClone(patch),
  };
}

/**
 * Merges localized translation fields over canonical English content for live preview
 * without mutating either source object or losing canonical media/hrefs/ordering.
 */
export function mergeLocalizedSectionPreview(
  draftEn: Record<string, any>,
  draftIt: Record<string, any>,
  locale: 'en' | 'it'
): Record<string, any> {
  const base = stableClone(draftEn || {});
  if (locale === 'en' || !draftIt || typeof draftIt !== 'object') {
    return base;
  }

  for (const [key, val] of Object.entries(draftIt)) {
    if (Array.isArray(val)) {
      const enArr = Array.isArray(base[key]) ? base[key] : [];
      const len = Math.max(enArr.length, val.length);
      base[key] = Array.from({ length: len }, (_, i) => {
        const enItem = enArr[i];
        const itItem = val[i];
        if (typeof enItem === 'string' || typeof itItem === 'string') {
          return typeof itItem === 'string' && itItem.trim() !== '' ? itItem : enItem ?? '';
        }
        if (
          (enItem && typeof enItem === 'object') ||
          (itItem && typeof itItem === 'object')
        ) {
          const mergedItem: Record<string, any> =
            enItem && typeof enItem === 'object' ? stableClone(enItem) : {};
          if (itItem && typeof itItem === 'object') {
            for (const [subKey, subVal] of Object.entries(itItem)) {
              if (typeof subVal === 'string' && subVal.trim() !== '') {
                mergedItem[subKey] = subVal;
              }
            }
          }
          return mergedItem;
        }
        return itItem ?? enItem;
      });
    } else if (typeof val === 'string' && val.trim() !== '') {
      base[key] = val;
    }
  }

  return base;
}
