import type { Category } from '@/types';
import type { GenerateTranslationResponse, TranslationResourceType } from '@/lib/api/translations';

export const CATEGORY_TRANSLATABLE_FIELDS = [
  'name',
  'subtitle',
  'description',
  'seoTitle',
  'seoDescription',
] as const;

export type CategoryTranslatableField = (typeof CATEGORY_TRANSLATABLE_FIELDS)[number];

export type CategoryTranslationStatus =
  | 'translated'
  | 'not_translated'
  | 'needs_update'
  | 'unverified';

export type BulkCategoryTranslationMode = 'missing_only' | 'missing_and_stale' | 'all';

export interface CategoryTranslationFormState {
  name: string;
  subtitle: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
}

export interface BulkCategoryProgress {
  total: number;
  processed: number;
  succeeded: number;
  failed: number;
  remaining: number;
  currentCategoryName: string | null;
}

export interface BulkCategoryFailure {
  id: string;
  name: string;
  error: string;
}

export interface BulkCategoryRunResult {
  totalAttempted: number;
  succeededIds: string[];
  failures: BulkCategoryFailure[];
  cancelled: boolean;
}

/**
 * Extracts all allowlisted human-readable English category fields (matching Backend order).
 * Never includes id, slug, parentId, heroImage, featuredOrder, or isPublished.
 */
export function extractCategoryTranslatableFields(
  category: Pick<Category, 'name' | 'subtitle' | 'description' | 'seoTitle' | 'seoDescription'>
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of CATEGORY_TRANSLATABLE_FIELDS) {
    const val = category[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      out[key] = val.trim().slice(0, 5000);
    }
  }
  return out;
}

async function sha256Hex(input: string): Promise<string> {
  if (!globalThis.crypto?.subtle) return '';
  const data = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Computes the exact SHA-256 hash matching Backend `computeTranslatableSourceHash('category', category)`.
 */
export async function computeCategorySourceHashClient(
  category: Pick<Category, 'name' | 'subtitle' | 'description' | 'seoTitle' | 'seoDescription'>
): Promise<string> {
  const filtered = extractCategoryTranslatableFields(category);
  return sha256Hex(JSON.stringify(filtered));
}

export function hasExistingCategoryTranslation(
  category: Pick<Category, 'translationsIt'>
): boolean {
  if (!category.translationsIt || typeof category.translationsIt !== 'object') return false;
  return Object.values(category.translationsIt).some(
    (v) => typeof v === 'string' && v.trim().length > 0
  );
}

export function getMissingItalianCategoryFields(
  englishCategory: Partial<Pick<Category, CategoryTranslatableField>> | null | undefined,
  translationsIt: Record<string, unknown> | CategoryTranslationFormState | null | undefined
): CategoryTranslatableField[] {
  if (!englishCategory) return [];
  const it = translationsIt && typeof translationsIt === 'object' ? translationsIt : {};
  const missing: CategoryTranslatableField[] = [];
  for (const key of CATEGORY_TRANSLATABLE_FIELDS) {
    const enVal = englishCategory[key];
    if (typeof enVal === 'string' && enVal.trim().length > 0) {
      const itVal = (it as Record<string, unknown>)[key];
      if (typeof itVal !== 'string' || itVal.trim().length === 0) {
        missing.push(key);
      }
    }
  }
  return missing;
}

/**
 * Resolves Italian translation status for a Category.
 * Never claims 'translated' when `translationsIt` is omitted by the API or `itSourceHash` cannot be verified.
 */
export function resolveCategoryTranslationStatus(
  category: Pick<Category, 'translationsIt' | 'itSourceHash'> &
    Partial<Pick<Category, CategoryTranslatableField>>,
  computedHash?: string
): CategoryTranslationStatus {
  if (category.translationsIt === undefined) {
    return 'unverified';
  }
  if (!hasExistingCategoryTranslation(category)) {
    return 'not_translated';
  }
  if (!category.itSourceHash) {
    return 'needs_update';
  }
  if (computedHash && category.itSourceHash !== computedHash) {
    return 'needs_update';
  }
  if (getMissingItalianCategoryFields(category, category.translationsIt).length > 0) {
    return 'needs_update';
  }
  return 'translated';
}

export function createInitialCategoryTranslationDraft(
  category: Pick<Category, 'translationsIt'>
): CategoryTranslationFormState {
  const it = category.translationsIt || {};
  return {
    name: typeof it.name === 'string' ? it.name : '',
    subtitle: typeof it.subtitle === 'string' ? it.subtitle : '',
    description: typeof it.description === 'string' ? it.description : '',
    seoTitle: typeof it.seoTitle === 'string' ? it.seoTitle : '',
    seoDescription: typeof it.seoDescription === 'string' ? it.seoDescription : '',
  };
}

export function buildCategoryTranslationSavePayload(
  draft: Partial<CategoryTranslationFormState>
): Record<string, string> {
  const payload: Record<string, string> = {};
  for (const key of CATEGORY_TRANSLATABLE_FIELDS) {
    const val = draft[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      payload[key] = val.trim();
    }
  }
  return payload;
}

export async function generateCategoryItalianPreview(
  category: Pick<Category, 'name' | 'subtitle' | 'description' | 'seoTitle' | 'seoDescription'>,
  generateFn: (payload: {
    resourceType: TranslationResourceType;
    fields: Record<string, any>;
  }) => Promise<GenerateTranslationResponse>
): Promise<{
  translatedFields: Partial<CategoryTranslationFormState>;
  sourceHash: string;
}> {
  const fields = extractCategoryTranslatableFields(category);
  if (Object.keys(fields).length === 0) {
    return { translatedFields: {}, sourceHash: '' };
  }
  const res = await generateFn({ resourceType: 'category', fields });
  const translatedFields: Partial<CategoryTranslationFormState> = {};
  for (const key of CATEGORY_TRANSLATABLE_FIELDS) {
    if (typeof res.translatedFields[key] === 'string') {
      translatedFields[key] = res.translatedFields[key];
    }
  }
  return {
    translatedFields,
    sourceHash: res.sourceHash || '',
  };
}

export function mergeBulkCategoryTranslations(opts: {
  category: Pick<Category, 'translationsIt'>;
  generatedFields: Partial<CategoryTranslationFormState>;
  overwrite?: boolean;
}): CategoryTranslationFormState {
  const { category, generatedFields, overwrite = false } = opts;
  const existingDraft = createInitialCategoryTranslationDraft(category);
  const merged: CategoryTranslationFormState = { ...existingDraft };

  for (const key of CATEGORY_TRANSLATABLE_FIELDS) {
    const existingVal = existingDraft[key].trim();
    const genVal = typeof generatedFields[key] === 'string' ? generatedFields[key]!.trim() : '';
    if (overwrite) {
      if (genVal.length > 0) {
        merged[key] = generatedFields[key] as string;
      }
    } else if (existingVal.length === 0 && genVal.length > 0) {
      merged[key] = generatedFields[key] as string;
    }
  }

  return merged;
}

export function selectCategoriesForBulkTranslation(
  categories: Category[],
  mode: BulkCategoryTranslationMode,
  hashesById: Record<string, string> = {}
): Category[] {
  if (mode === 'all') return [...categories];
  return categories.filter((c) => {
    const status = resolveCategoryTranslationStatus(c, hashesById[c.id]);
    if (mode === 'missing_only') {
      return status === 'not_translated' || status === 'unverified';
    }
    return status === 'not_translated' || status === 'needs_update' || status === 'unverified';
  });
}

export const BULK_CATEGORY_TRANSLATION_CONCURRENCY = 2;

export async function runBulkCategoryTranslation(opts: {
  categories: Category[];
  concurrency?: number;
  overwrite?: boolean;
  signal?: AbortSignal;
  generateFn: (payload: {
    resourceType: TranslationResourceType;
    fields: Record<string, any>;
  }) => Promise<GenerateTranslationResponse>;
  saveFn: (
    categoryId: string,
    content: Record<string, string>
  ) => Promise<{ id: string; translationsIt: Record<string, string>; itSourceHash: string }>;
  onProgress?: (progress: BulkCategoryProgress) => void;
}): Promise<BulkCategoryRunResult> {
  const {
    categories,
    concurrency = BULK_CATEGORY_TRANSLATION_CONCURRENCY,
    overwrite = false,
    signal,
    generateFn,
    saveFn,
    onProgress,
  } = opts;

  const total = categories.length;
  const boundedConcurrency = Math.max(1, Math.min(3, concurrency));
  const succeededIds: string[] = [];
  const failures: BulkCategoryFailure[] = [];
  let cursor = 0;
  let processed = 0;
  let cancelled = false;

  const emitProgress = (currentCategoryName: string | null) => {
    onProgress?.({
      total,
      processed,
      succeeded: succeededIds.length,
      failed: failures.length,
      remaining: Math.max(0, total - processed),
      currentCategoryName,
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
      if (idx >= categories.length) return;
      const category = categories[idx];
      emitProgress(category.name);
      try {
        const preview = await generateCategoryItalianPreview(category, generateFn);
        const mergedDraft = mergeBulkCategoryTranslations({
          category,
          generatedFields: preview.translatedFields,
          overwrite,
        });
        const savePayload = buildCategoryTranslationSavePayload(mergedDraft);
        if (Object.keys(savePayload).length === 0) {
          throw new Error('No translatable English text found.');
        }
        await saveFn(category.id, savePayload);
        succeededIds.push(category.id);
      } catch (err: any) {
        const msg =
          err?.response?.data?.message || err?.message || 'Translation failed';
        failures.push({ id: category.id, name: category.name, error: msg });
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
