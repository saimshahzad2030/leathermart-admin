import type { Product } from '@/types';
import type { GenerateTranslationResponse, TranslationResourceType } from '@/lib/api/translations';

export const PRODUCT_STRING_FIELDS = [
  'name',
  'tagline',
  'description',
  'editorialQuote',
  'seoTitle',
  'seoDescription',
  'leatherType',
  'hardware',
  'lining',
  'modelInfo',
] as const;

export const PRODUCT_ARRAY_FIELDS = ['specifications', 'careInstructions'] as const;

export const PRODUCT_TRANSLATABLE_FIELDS = [
  ...PRODUCT_STRING_FIELDS,
  ...PRODUCT_ARRAY_FIELDS,
] as const;

export type ProductStringField = (typeof PRODUCT_STRING_FIELDS)[number];
export type ProductArrayField = (typeof PRODUCT_ARRAY_FIELDS)[number];
export type ProductTranslatableField = (typeof PRODUCT_TRANSLATABLE_FIELDS)[number];

export type ProductTranslationStatus = 'translated' | 'not_translated' | 'needs_update';

export type BulkTranslationMode = 'missing_only' | 'missing_and_stale' | 'all';

export interface ProductTranslationFormState {
  name: string;
  tagline: string;
  description: string;
  editorialQuote: string;
  seoTitle: string;
  seoDescription: string;
  leatherType: string;
  hardware: string;
  lining: string;
  modelInfo: string;
  specifications: string[];
  careInstructions: string[];
}

export interface BulkProductProgress {
  total: number;
  processed: number;
  succeeded: number;
  failed: number;
  remaining: number;
  currentProductName: string | null;
}

export interface BulkProductFailure {
  id: string;
  name: string;
  error: string;
}

export interface BulkProductRunResult {
  totalAttempted: number;
  succeededIds: string[];
  failures: BulkProductFailure[];
  cancelled: boolean;
}

/**
 * Extracts all allowlisted human-readable English product fields (matching Backend order).
 * Never includes IDs, slugs, URLs, prices, inventory, variants, images, or codes.
 */
export function extractProductTranslatableFields(
  product: Pick<Product, ProductTranslatableField>
): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const key of PRODUCT_STRING_FIELDS) {
    const val = product[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      out[key] = val.trim().slice(0, 5000);
    }
  }
  for (const key of PRODUCT_ARRAY_FIELDS) {
    const arr = product[key];
    if (Array.isArray(arr) && arr.length > 0) {
      const cleaned = arr
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim().slice(0, 5000));
      if (cleaned.length > 0) {
        out[key] = cleaned;
      }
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
 * Computes the exact SHA-256 hash matching Backend `computeTranslatableSourceHash('product', product)`.
 */
export async function computeProductSourceHashClient(
  product: Pick<Product, ProductTranslatableField>
): Promise<string> {
  const filtered = extractProductTranslatableFields(product);
  return sha256Hex(JSON.stringify(filtered));
}

export function hasExistingProductTranslation(
  product: Pick<Product, 'translationsIt'>
): boolean {
  if (!product.translationsIt || typeof product.translationsIt !== 'object') return false;
  return Object.values(product.translationsIt).some((v) => {
    if (typeof v === 'string') return v.trim().length > 0;
    if (Array.isArray(v)) return v.some((item) => typeof item === 'string' && item.trim().length > 0);
    return false;
  });
}

export function getMissingItalianProductFields(
  englishProduct: Partial<Pick<Product, ProductTranslatableField>> | null | undefined,
  translationsIt: Record<string, unknown> | ProductTranslationFormState | null | undefined
): ProductTranslatableField[] {
  if (!englishProduct) return [];
  const it = translationsIt && typeof translationsIt === 'object' ? translationsIt : {};
  const missing: ProductTranslatableField[] = [];

  for (const key of PRODUCT_STRING_FIELDS) {
    const enVal = englishProduct[key];
    if (typeof enVal === 'string' && enVal.trim().length > 0) {
      const itVal = (it as Record<string, unknown>)[key];
      if (typeof itVal !== 'string' || itVal.trim().length === 0) {
        missing.push(key);
      }
    }
  }

  for (const key of PRODUCT_ARRAY_FIELDS) {
    const enArr = Array.isArray(englishProduct[key])
      ? (englishProduct[key] as unknown[]).filter(
          (item): item is string => typeof item === 'string' && item.trim().length > 0
        )
      : [];
    if (enArr.length > 0) {
      const rawIt = (it as Record<string, unknown>)[key];
      const itArr = Array.isArray(rawIt) ? rawIt : [];
      const hasMissingItem = enArr.some((_, idx) => {
        const val = itArr[idx];
        return typeof val !== 'string' || val.trim().length === 0;
      });
      if (hasMissingItem) {
        missing.push(key);
      }
    }
  }

  return missing;
}

export function resolveProductTranslationStatus(
  product: Pick<Product, 'translationsIt' | 'itSourceHash'> &
    Partial<Pick<Product, ProductTranslatableField>>,
  computedHash?: string
): ProductTranslationStatus {
  if (!hasExistingProductTranslation(product)) {
    return 'not_translated';
  }
  if (!product.itSourceHash) {
    return 'needs_update';
  }
  if (computedHash && product.itSourceHash !== computedHash) {
    return 'needs_update';
  }
  if (getMissingItalianProductFields(product, product.translationsIt).length > 0) {
    return 'needs_update';
  }
  return 'translated';
}

function alignArrayToEnglish(
  itArray: unknown,
  enArray: unknown
): string[] {
  const enLen = Array.isArray(enArray) ? enArray.filter((x) => typeof x === 'string' && x.trim()).length : 0;
  const itList = Array.isArray(itArray)
    ? itArray.map((x) => (typeof x === 'string' ? x : ''))
    : [];
  const targetLen = Math.max(enLen, itList.length);
  return Array.from({ length: targetLen }, (_, idx) => itList[idx] ?? '');
}

export function createInitialProductTranslationDraft(
  product: Pick<Product, 'translationsIt'> & Partial<Pick<Product, 'specifications' | 'careInstructions'>>
): ProductTranslationFormState {
  const it = product.translationsIt || {};
  return {
    name: typeof it.name === 'string' ? it.name : '',
    tagline: typeof it.tagline === 'string' ? it.tagline : '',
    description: typeof it.description === 'string' ? it.description : '',
    editorialQuote: typeof it.editorialQuote === 'string' ? it.editorialQuote : '',
    seoTitle: typeof it.seoTitle === 'string' ? it.seoTitle : '',
    seoDescription: typeof it.seoDescription === 'string' ? it.seoDescription : '',
    leatherType: typeof it.leatherType === 'string' ? it.leatherType : '',
    hardware: typeof it.hardware === 'string' ? it.hardware : '',
    lining: typeof it.lining === 'string' ? it.lining : '',
    modelInfo: typeof it.modelInfo === 'string' ? it.modelInfo : '',
    specifications: alignArrayToEnglish(it.specifications, product.specifications),
    careInstructions: alignArrayToEnglish(it.careInstructions, product.careInstructions),
  };
}

export function buildProductTranslationSavePayload(
  draft: Partial<ProductTranslationFormState>
): Record<string, string | string[]> {
  const payload: Record<string, string | string[]> = {};
  for (const key of PRODUCT_STRING_FIELDS) {
    const val = draft[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      payload[key] = val.trim();
    }
  }
  for (const key of PRODUCT_ARRAY_FIELDS) {
    const arr = draft[key];
    if (Array.isArray(arr) && arr.length > 0) {
      const trimmed = arr.map((s) => (typeof s === 'string' ? s.trim() : ''));
      let lastNonEmpty = -1;
      for (let i = trimmed.length - 1; i >= 0; i--) {
        if (trimmed[i].length > 0) {
          lastNonEmpty = i;
          break;
        }
      }
      if (lastNonEmpty >= 0) {
        payload[key] = trimmed.slice(0, lastNonEmpty + 1);
      }
    }
  }
  return payload;
}

export async function generateProductItalianPreview(
  product: Pick<Product, ProductTranslatableField>,
  generateFn: (payload: {
    resourceType: TranslationResourceType;
    fields: Record<string, any>;
  }) => Promise<GenerateTranslationResponse>
): Promise<{
  translatedFields: Partial<ProductTranslationFormState>;
  sourceHash: string;
}> {
  const fields = extractProductTranslatableFields(product);
  if (Object.keys(fields).length === 0) {
    return { translatedFields: {}, sourceHash: '' };
  }
  const res = await generateFn({ resourceType: 'product', fields });
  const translatedFields: Partial<ProductTranslationFormState> = {};
  for (const key of PRODUCT_STRING_FIELDS) {
    if (typeof res.translatedFields[key] === 'string') {
      translatedFields[key] = res.translatedFields[key];
    }
  }
  for (const key of PRODUCT_ARRAY_FIELDS) {
    if (Array.isArray(res.translatedFields[key])) {
      translatedFields[key] = res.translatedFields[key].map((x: unknown) =>
        typeof x === 'string' ? x : ''
      );
    }
  }
  return {
    translatedFields,
    sourceHash: res.sourceHash || '',
  };
}

export function selectProductsForBulkTranslation(
  products: Product[],
  mode: BulkTranslationMode,
  hashesById: Record<string, string> = {}
): Product[] {
  if (mode === 'all') return [...products];
  return products.filter((p) => {
    const status = resolveProductTranslationStatus(p, hashesById[p.id]);
    if (mode === 'missing_only') return status === 'not_translated';
    return status === 'not_translated' || status === 'needs_update';
  });
}

export const BULK_PRODUCT_TRANSLATION_CONCURRENCY = 2;

export function mergeBulkProductTranslations(opts: {
  product: Pick<Product, 'translationsIt' | 'specifications' | 'careInstructions'>;
  generatedFields: Partial<ProductTranslationFormState>;
  overwrite?: boolean;
}): ProductTranslationFormState {
  const { product, generatedFields, overwrite = false } = opts;
  const existingDraft = createInitialProductTranslationDraft(product);
  const merged: ProductTranslationFormState = {
    ...existingDraft,
    specifications: [...existingDraft.specifications],
    careInstructions: [...existingDraft.careInstructions],
  };

  for (const key of PRODUCT_STRING_FIELDS) {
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

  for (const key of PRODUCT_ARRAY_FIELDS) {
    const existingArr = existingDraft[key];
    const genArr = Array.isArray(generatedFields[key]) ? generatedFields[key]! : [];
    const hasGen = genArr.some((item) => typeof item === 'string' && item.trim().length > 0);
    const maxLen = Math.max(existingArr.length, genArr.length);
    if (maxLen === 0) continue;

    if (overwrite) {
      if (hasGen) {
        merged[key] = Array.from({ length: maxLen }, (_, idx) => {
          const genItem = typeof genArr[idx] === 'string' ? genArr[idx] : '';
          if (genItem.trim().length > 0) return genItem;
          return typeof existingArr[idx] === 'string' ? existingArr[idx] : '';
        });
      }
    } else {
      merged[key] = Array.from({ length: maxLen }, (_, idx) => {
        const existingItem = typeof existingArr[idx] === 'string' ? existingArr[idx] : '';
        if (existingItem.trim().length > 0) return existingItem;
        return typeof genArr[idx] === 'string' ? genArr[idx] : '';
      });
    }
  }

  return merged;
}

export async function runBulkProductTranslation(opts: {
  products: Product[];
  concurrency?: number;
  overwrite?: boolean;
  signal?: AbortSignal;
  generateFn: (payload: {
    resourceType: TranslationResourceType;
    fields: Record<string, any>;
  }) => Promise<GenerateTranslationResponse>;
  saveFn: (productId: string, content: Record<string, string | string[]>) => Promise<any>;
  onProgress?: (progress: BulkProductProgress) => void;
}): Promise<BulkProductRunResult> {
  const {
    products,
    concurrency = BULK_PRODUCT_TRANSLATION_CONCURRENCY,
    overwrite = false,
    signal,
    generateFn,
    saveFn,
    onProgress,
  } = opts;

  const total = products.length;
  const boundedConcurrency = Math.max(1, Math.min(3, concurrency));
  const succeededIds: string[] = [];
  const failures: BulkProductFailure[] = [];
  let cursor = 0;
  let processed = 0;
  let cancelled = false;

  const emitProgress = (currentProductName: string | null) => {
    onProgress?.({
      total,
      processed,
      succeeded: succeededIds.length,
      failed: failures.length,
      remaining: Math.max(0, total - processed),
      currentProductName,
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
      if (idx >= products.length) return;
      const product = products[idx];
      emitProgress(product.name);
      try {
        const preview = await generateProductItalianPreview(product, generateFn);
        const mergedDraft = mergeBulkProductTranslations({
          product,
          generatedFields: preview.translatedFields,
          overwrite,
        });
        const savePayload = buildProductTranslationSavePayload(mergedDraft);
        if (Object.keys(savePayload).length === 0) {
          throw new Error('No translatable English text found.');
        }
        await saveFn(product.id, savePayload);
        succeededIds.push(product.id);
      } catch (err: any) {
        const msg =
          err?.response?.data?.message || err?.message || 'Translation failed';
        failures.push({ id: product.id, name: product.name, error: msg });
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
