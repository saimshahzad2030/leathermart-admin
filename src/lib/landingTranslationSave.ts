import type {
  LandingSectionDetail,
  LandingSectionSummary,
  LandingSectionType,
} from '@/lib/api/landingPage';
import type { GenerateTranslationResponse, TranslationResourceType } from '@/lib/api/translations';
import {
  buildTrustSectionBackendPayload,
  buildTrustTranslationItPayload,
} from '@/lib/trustSectionConfig';
import {
  buildCraftsmanshipBackendPayload,
  buildCraftsmanshipTranslationItPayload,
} from '@/lib/craftsmanshipConfig';
import {
  buildLeatherDetailBackendPayload,
  buildLeatherDetailTranslationItPayload,
} from '@/lib/leatherDetailConfig';

export type BulkLandingTranslationMode = 'missing_only' | 'missing_and_stale' | 'all';

export interface BulkLandingProgress {
  total: number;
  processed: number;
  succeeded: number;
  failed: number;
  remaining: number;
  currentSectionTitle: string | null;
}

export interface BulkLandingFailure {
  id: string;
  title: string;
  sectionType: LandingSectionType;
  error: string;
}

export interface BulkLandingRunResult {
  totalAttempted: number;
  succeededIds: string[];
  failures: BulkLandingFailure[];
  cancelled: boolean;
}

export function buildLandingEnglishPayload(
  sectionType: LandingSectionType,
  draftEn: Record<string, any>
): Record<string, any> {
  if (sectionType === 'trust_section') {
    return buildTrustSectionBackendPayload(draftEn);
  }
  if (sectionType === 'craftsmanship') {
    return buildCraftsmanshipBackendPayload(draftEn);
  }
  if (sectionType === 'leather_detail_showcase') {
    return buildLeatherDetailBackendPayload(draftEn);
  }
  return draftEn;
}

export function buildLandingItPayload(
  sectionType: LandingSectionType,
  draftIt: Record<string, any>,
  draftEn: Record<string, any>
): Record<string, any> {
  if (sectionType === 'trust_section') {
    return buildTrustTranslationItPayload(draftIt, draftEn);
  }
  if (sectionType === 'craftsmanship') {
    return buildCraftsmanshipTranslationItPayload(draftIt, draftEn);
  }
  if (sectionType === 'leather_detail_showcase') {
    return buildLeatherDetailTranslationItPayload(draftIt, draftEn);
  }
  return draftIt;
}

function hasAnyNonEmptyValue(obj: unknown): boolean {
  if (!obj || typeof obj !== 'object') return false;
  for (const val of Object.values(obj as Record<string, unknown>)) {
    if (typeof val === 'string' && val.trim().length > 0) return true;
    if (Array.isArray(val) && val.some((item) => hasAnyNonEmptyValue(item) || (typeof item === 'string' && item.trim().length > 0))) {
      return true;
    }
  }
  return false;
}

/**
 * Merges DeepL-generated fields into existing Italian content while protecting
 * manually edited or existing Italian values when `overwrite` is false, and never
 * erasing valid existing translations with empty DeepL strings/arrays.
 */
export function mergeLandingItalianDraft(opts: {
  existingIt: Record<string, any> | null | undefined;
  initialIt?: Record<string, any> | null | undefined;
  generatedFields: Record<string, any> | null | undefined;
  overwrite?: boolean;
}): Record<string, any> {
  const existing = opts.existingIt && typeof opts.existingIt === 'object' ? opts.existingIt : {};
  const initial = opts.initialIt && typeof opts.initialIt === 'object' ? opts.initialIt : {};
  const generated = opts.generatedFields && typeof opts.generatedFields === 'object' ? opts.generatedFields : {};
  const overwrite = Boolean(opts.overwrite);

  const merged: Record<string, any> = { ...existing };

  for (const [key, genVal] of Object.entries(generated)) {
    const prevVal = existing[key];
    const initVal = initial[key];
    const manuallyEditedInSession =
      opts.initialIt !== undefined && JSON.stringify(prevVal ?? '') !== JSON.stringify(initVal ?? '');

    if (typeof genVal === 'string') {
      const genTrimmed = genVal.trim();
      const prevStr = typeof prevVal === 'string' ? prevVal.trim() : '';
      if (overwrite) {
        if (genTrimmed.length > 0) merged[key] = genVal;
      } else if (!manuallyEditedInSession && (prevStr.length === 0 || opts.initialIt !== undefined)) {
        if (genTrimmed.length > 0) merged[key] = genVal;
      }
      continue;
    }

    if (Array.isArray(genVal)) {
      const prevArr = Array.isArray(prevVal) ? prevVal : [];
      if (genVal.length === 0) continue;
      if (overwrite) {
        merged[key] = genVal.map((item, idx) => {
          const existingItem = prevArr[idx];
          if (item && typeof item === 'object' && existingItem && typeof existingItem === 'object') {
            return mergeLandingItalianDraft({
              existingIt: existingItem,
              generatedFields: item,
              overwrite: true,
            });
          }
          if (typeof item === 'string' && item.trim().length === 0 && typeof existingItem === 'string') {
            return existingItem;
          }
          return item;
        });
      } else if (!manuallyEditedInSession) {
        merged[key] = genVal.map((item, idx) => {
          const existingItem = prevArr[idx];
          if (item && typeof item === 'object') {
            return mergeLandingItalianDraft({
              existingIt: existingItem && typeof existingItem === 'object' ? existingItem : {},
              generatedFields: item,
              overwrite: opts.initialIt !== undefined,
            });
          }
          if (typeof existingItem === 'string' && existingItem.trim().length > 0 && opts.initialIt === undefined) {
            return existingItem;
          }
          return typeof item === 'string' && item.trim().length > 0 ? item : (existingItem ?? item);
        });
      }
    }
  }

  return merged;
}

export interface LandingSaveWithTranslationResult {
  savedSection: LandingSectionDetail;
  translationSynced: boolean;
  translationSkipped: boolean;
  translationFailed: boolean;
  translationError?: string;
}

/**
 * Coordinates Landing Section save (create or update) with automatic Italian translation:
 * 1. Saves English/source content first (using persisted section ID for newly created sections).
 * 2. Skips DeepL if English content is unchanged, no manual IT edits exist, and IT is already current.
 * 3. Saves manual IT edits directly if English did not change.
 * 4. On DeepL/IT-save failure, preserves the saved English section and returns `translationFailed: true`
 *    so the editor can offer Retry without re-entering English content.
 */
export async function executeLandingSaveWithTranslation(opts: {
  isCreating: boolean;
  sectionType: LandingSectionType;
  payloadDraftContent: Record<string, any>;
  draftIt: Record<string, any>;
  initialDraftEn?: Record<string, any> | null;
  initialDraftIt?: Record<string, any> | null;
  wasItStale?: boolean;
  saveSourceFn: () => Promise<LandingSectionDetail>;
  generatePreviewFn: (payload: {
    resourceType: TranslationResourceType;
    fields: Record<string, any>;
  }) => Promise<GenerateTranslationResponse>;
  saveItFn: (id: string, content: Record<string, any>) => Promise<LandingSectionDetail>;
}): Promise<LandingSaveWithTranslationResult> {
  const {
    isCreating,
    sectionType,
    payloadDraftContent,
    draftIt,
    initialDraftEn,
    initialDraftIt,
    wasItStale = false,
    saveSourceFn,
    generatePreviewFn,
    saveItFn,
  } = opts;

  const savedSection = await saveSourceFn();

  const englishChanged =
    isCreating ||
    !initialDraftEn ||
    JSON.stringify(buildLandingEnglishPayload(sectionType, initialDraftEn)) !==
      JSON.stringify(payloadDraftContent);
  const hasExistingIt =
    !isCreating &&
    (Boolean(savedSection.translationStatus?.hasIt) || hasAnyNonEmptyValue(initialDraftIt));
  const manualItChanged =
    Boolean(initialDraftIt) && JSON.stringify(draftIt || {}) !== JSON.stringify(initialDraftIt || {});

  const needsDeepL = isCreating || !hasExistingIt || englishChanged || wasItStale;
  const needsItSave = needsDeepL || manualItChanged;

  if (!needsItSave) {
    return {
      savedSection,
      translationSynced: false,
      translationSkipped: true,
      translationFailed: false,
    };
  }

  try {
    let nextIt = draftIt || {};
    if (needsDeepL) {
      const preview = await generatePreviewFn({
        resourceType: 'landing_section',
        fields: payloadDraftContent,
      });
      nextIt = mergeLandingItalianDraft({
        existingIt: draftIt,
        initialIt: isCreating ? undefined : initialDraftIt,
        generatedFields: preview.translatedFields,
        overwrite: false,
      });
    }

    const itPayload = buildLandingItPayload(sectionType, nextIt, payloadDraftContent);
    if (!hasAnyNonEmptyValue(itPayload)) {
      return {
        savedSection,
        translationSynced: false,
        translationSkipped: true,
        translationFailed: false,
      };
    }

    const updatedWithIt = await saveItFn(savedSection.id, itPayload);
    return {
      savedSection: updatedWithIt,
      translationSynced: true,
      translationSkipped: false,
      translationFailed: false,
    };
  } catch (err: any) {
    const msg =
      err?.response?.data?.message || err?.message || 'Failed to generate/save Italian translation';
    return {
      savedSection,
      translationSynced: false,
      translationSkipped: false,
      translationFailed: true,
      translationError: msg,
    };
  }
}

export function selectSectionsForBulkTranslation(
  sections: LandingSectionSummary[],
  mode: BulkLandingTranslationMode
): LandingSectionSummary[] {
  if (mode === 'all') return [...sections];
  return sections.filter((s) => {
    if (mode === 'missing_only') return !s.translationStatus?.hasIt;
    return !s.translationStatus?.hasIt || Boolean(s.translationStatus?.isItStale);
  });
}

export const BULK_LANDING_TRANSLATION_CONCURRENCY = 2;

export async function runBulkLandingTranslation(opts: {
  sections: LandingSectionSummary[];
  concurrency?: number;
  overwrite?: boolean;
  signal?: AbortSignal;
  getSectionFn: (id: string) => Promise<LandingSectionDetail>;
  generateFn: (payload: {
    resourceType: TranslationResourceType;
    fields: Record<string, any>;
  }) => Promise<GenerateTranslationResponse>;
  saveItFn: (id: string, content: Record<string, any>) => Promise<LandingSectionDetail>;
  onProgress?: (progress: BulkLandingProgress) => void;
}): Promise<BulkLandingRunResult> {
  const {
    sections,
    concurrency = BULK_LANDING_TRANSLATION_CONCURRENCY,
    overwrite = false,
    signal,
    getSectionFn,
    generateFn,
    saveItFn,
    onProgress,
  } = opts;

  const total = sections.length;
  const boundedConcurrency = Math.max(1, Math.min(3, concurrency));
  const succeededIds: string[] = [];
  const failures: BulkLandingFailure[] = [];
  let cursor = 0;
  let processed = 0;
  let cancelled = false;

  const emitProgress = (currentSectionTitle: string | null) => {
    onProgress?.({
      total,
      processed,
      succeeded: succeededIds.length,
      failed: failures.length,
      remaining: Math.max(0, total - processed),
      currentSectionTitle,
    });
  };

  emitProgress(null);

  const worker = async () => {
    while (true) {
      if (signal?.aborted) {
        cancelled = true;
        return;
      }
      const idx = cursor++;
      if (idx >= sections.length) return;
      const summary = sections[idx];
      emitProgress(summary.title);
      try {
        const detail = await getSectionFn(summary.id);
        const englishPayload = buildLandingEnglishPayload(
          detail.sectionType,
          detail.draftContent || {}
        );
        const preview = await generateFn({
          resourceType: 'landing_section',
          fields: englishPayload,
        });
        const merged = mergeLandingItalianDraft({
          existingIt: detail.draftTranslationsIt,
          generatedFields: preview.translatedFields,
          overwrite,
        });
        const itPayload = buildLandingItPayload(detail.sectionType, merged, englishPayload);
        if (!hasAnyNonEmptyValue(itPayload)) {
          throw new Error('No translatable English content found.');
        }
        await saveItFn(detail.id, itPayload);
        succeededIds.push(detail.id);
      } catch (err: any) {
        const msg =
          err?.response?.data?.message || err?.message || 'Translation failed';
        failures.push({
          id: summary.id,
          title: summary.title,
          sectionType: summary.sectionType,
          error: msg,
        });
      } finally {
        processed++;
        emitProgress(null);
      }
    }
  };

  const workers = Array.from(
    { length: Math.min(boundedConcurrency, Math.max(1, total)) },
    () => worker()
  );
  await Promise.all(workers);

  return {
    totalAttempted: processed,
    succeededIds,
    failures,
    cancelled,
  };
}
