import type { Product } from '@/types';
import type { GenerateTranslationResponse, TranslationResourceType } from '@/lib/api/translations';
import {
  PRODUCT_ARRAY_FIELDS,
  PRODUCT_STRING_FIELDS,
  ProductTranslatableField,
  ProductTranslationFormState,
  buildProductTranslationSavePayload,
  extractProductTranslatableFields,
  generateProductItalianPreview,
  getMissingItalianProductFields,
  hasExistingProductTranslation,
} from '@/lib/productTranslationHelpers';

export type ProductSaveTranslationPhase =
  | 'idle'
  | 'saving_product'
  | 'translating_italian'
  | 'saved'
  | 'translation_failed';

export function getChangedEnglishProductFields(
  previousProduct: Partial<Pick<Product, ProductTranslatableField>> | null | undefined,
  nextProduct: Pick<Product, ProductTranslatableField>
): ProductTranslatableField[] {
  const nextFields = extractProductTranslatableFields(nextProduct);
  if (!previousProduct) {
    return Object.keys(nextFields) as ProductTranslatableField[];
  }
  const prevFields = extractProductTranslatableFields({
    name: previousProduct.name || '',
    tagline: previousProduct.tagline || '',
    description: previousProduct.description || '',
    editorialQuote: previousProduct.editorialQuote || '',
    seoTitle: previousProduct.seoTitle || '',
    seoDescription: previousProduct.seoDescription || '',
    leatherType: previousProduct.leatherType || '',
    hardware: previousProduct.hardware || '',
    lining: previousProduct.lining || '',
    modelInfo: previousProduct.modelInfo || '',
    specifications: previousProduct.specifications || [],
    careInstructions: previousProduct.careInstructions || [],
  });

  const changed: ProductTranslatableField[] = [];
  for (const key of PRODUCT_STRING_FIELDS) {
    if ((prevFields[key] || '') !== (nextFields[key] || '')) {
      changed.push(key);
    }
  }
  for (const key of PRODUCT_ARRAY_FIELDS) {
    const a = JSON.stringify(prevFields[key] || []);
    const b = JSON.stringify(nextFields[key] || []);
    if (a !== b) {
      changed.push(key);
    }
  }
  return changed;
}

export function hasManualItalianDraftChanges(
  persistedTranslationsIt: Record<string, string | string[]> | null | undefined,
  currentDraft: ProductTranslationFormState
): boolean {
  const persisted = persistedTranslationsIt || {};
  for (const key of PRODUCT_STRING_FIELDS) {
    const prevVal = typeof persisted[key] === 'string' ? persisted[key].trim() : '';
    const currVal = (currentDraft[key] || '').trim();
    if (prevVal !== currVal) return true;
  }
  for (const key of PRODUCT_ARRAY_FIELDS) {
    const prevArr = Array.isArray(persisted[key])
      ? persisted[key].map((x) => (typeof x === 'string' ? x.trim() : '')).filter(Boolean)
      : [];
    const currArr = (currentDraft[key] || []).map((x) => x.trim()).filter(Boolean);
    if (JSON.stringify(prevArr) !== JSON.stringify(currArr)) return true;
  }
  return false;
}

/**
 * Merges fresh DeepL translations for changed English fields (or missing Italian fields)
 * while preserving manually edited Italian content for fields whose English source did not change.
 */
export function mergeAutoTranslatedWithManualDraft(opts: {
  changedEnglishFields: ProductTranslatableField[];
  generatedPreview: Partial<ProductTranslationFormState>;
  currentDraft: ProductTranslationFormState;
  hadExistingTranslation: boolean;
}): ProductTranslationFormState {
  const { changedEnglishFields, generatedPreview, currentDraft, hadExistingTranslation } = opts;
  const changedSet = new Set<ProductTranslatableField>(changedEnglishFields);

  const merged: ProductTranslationFormState = {
    ...currentDraft,
    specifications: [...(currentDraft.specifications || [])],
    careInstructions: [...(currentDraft.careInstructions || [])],
  };

  for (const key of PRODUCT_STRING_FIELDS) {
    const genVal = generatedPreview[key];
    const currVal = (currentDraft[key] || '').trim();
    if (!hadExistingTranslation || changedSet.has(key) || !currVal) {
      if (typeof genVal === 'string') {
        merged[key] = genVal;
      }
    }
  }

  for (const key of PRODUCT_ARRAY_FIELDS) {
    const genArr = generatedPreview[key];
    const currArr = currentDraft[key] || [];
    const hasAnyCurr = currArr.some((x) => x.trim().length > 0);
    if (!hadExistingTranslation || changedSet.has(key) || !hasAnyCurr) {
      if (Array.isArray(genArr)) {
        merged[key] = [...genArr];
      }
    } else if (Array.isArray(genArr)) {
      const maxLen = Math.max(currArr.length, genArr.length);
      merged[key] = Array.from({ length: maxLen }, (_, idx) => {
        const existingItem = typeof currArr[idx] === 'string' ? currArr[idx] : '';
        if (existingItem.trim().length > 0) return existingItem;
        return typeof genArr[idx] === 'string' ? genArr[idx] : '';
      });
    }
  }

  return merged;
}

export interface ProductSaveWithTranslationResult {
  savedProduct: Product;
  translationSynced: boolean;
  translationSkipped: boolean;
  translationFailed: boolean;
  translationError?: string;
  updatedTranslationsIt?: Record<string, string | string[]>;
  updatedItSourceHash?: string;
}

/**
 * Coordinates Product save (create or update) with automatic Italian translation:
 * 1. Persists English product first.
 * 2. Translates via DeepL ONLY when translatable English fields changed or no Italian translation exists.
 * 3. Preserves manual Italian edits when English source is unchanged.
 * 4. On DeepL/translation-save failure, preserves the saved English product and returns `translationFailed: true`
 *    so the caller can display recovery/retry UI without duplicating the product.
 */
export async function executeProductSaveWithTranslation(opts: {
  isEdit: boolean;
  previousProduct: Product | null;
  payload: Partial<Product>;
  englishSnapshotForHash: Pick<Product, ProductTranslatableField>;
  itDraft: ProductTranslationFormState;
  saveEnglishFn: (payload: Partial<Product>) => Promise<Product>;
  generatePreviewFn: (payload: {
    resourceType: TranslationResourceType;
    fields: Record<string, any>;
  }) => Promise<GenerateTranslationResponse>;
  saveItalianFn: (
    productId: string,
    content: Record<string, string | string[]>
  ) => Promise<{ id: string; translationsIt: Record<string, string | string[]>; itSourceHash: string }>;
  onPhaseChange?: (phase: ProductSaveTranslationPhase) => void;
}): Promise<ProductSaveWithTranslationResult> {
  const {
    isEdit,
    previousProduct,
    payload,
    englishSnapshotForHash,
    itDraft,
    saveEnglishFn,
    generatePreviewFn,
    saveItalianFn,
    onPhaseChange,
  } = opts;

  onPhaseChange?.('saving_product');
  const savedProduct = await saveEnglishFn(payload);

  const changedFields = isEdit
    ? getChangedEnglishProductFields(previousProduct, englishSnapshotForHash)
    : (Object.keys(extractProductTranslatableFields(englishSnapshotForHash)) as ProductTranslatableField[]);
  const hadExistingIt = isEdit && previousProduct ? hasExistingProductTranslation(previousProduct) : false;
  const missingItFields = getMissingItalianProductFields(englishSnapshotForHash, itDraft);
  const hasManualIt = hasManualItalianDraftChanges(previousProduct?.translationsIt, itDraft);

  const needsDeepL = !hadExistingIt || changedFields.length > 0 || missingItFields.length > 0;
  const needsItalianSave = needsDeepL || hasManualIt;

  if (!needsItalianSave) {
    onPhaseChange?.('saved');
    return {
      savedProduct,
      translationSynced: false,
      translationSkipped: true,
      translationFailed: false,
    };
  }

  onPhaseChange?.('translating_italian');
  try {
    let nextDraft = itDraft;
    if (needsDeepL) {
      const preview = await generateProductItalianPreview(englishSnapshotForHash, generatePreviewFn);
      nextDraft = mergeAutoTranslatedWithManualDraft({
        changedEnglishFields: changedFields,
        generatedPreview: preview.translatedFields,
        currentDraft: itDraft,
        hadExistingTranslation: hadExistingIt,
      });
    }

    const saveItPayload = buildProductTranslationSavePayload(nextDraft);
    // Guard: never overwrite populated DB translation arrays with empty arrays when English source is non-empty
    if (previousProduct?.translationsIt) {
      for (const key of PRODUCT_ARRAY_FIELDS) {
        const enArr = englishSnapshotForHash[key];
        const prevArr = previousProduct.translationsIt[key];
        if (
          Array.isArray(enArr) &&
          enArr.some((s) => typeof s === 'string' && s.trim().length > 0) &&
          Array.isArray(prevArr) &&
          prevArr.some((s) => typeof s === 'string' && s.trim().length > 0) &&
          (!Array.isArray(saveItPayload[key]) || saveItPayload[key].length === 0)
        ) {
          saveItPayload[key] = prevArr;
        }
      }
    }
    if (Object.keys(saveItPayload).length === 0) {
      onPhaseChange?.('saved');
      return {
        savedProduct,
        translationSynced: false,
        translationSkipped: true,
        translationFailed: false,
      };
    }

    const savedIt = await saveItalianFn(savedProduct.id, saveItPayload);
    onPhaseChange?.('saved');
    return {
      savedProduct,
      translationSynced: true,
      translationSkipped: false,
      translationFailed: false,
      updatedTranslationsIt: savedIt.translationsIt,
      updatedItSourceHash: savedIt.itSourceHash,
    };
  } catch (err: any) {
    const msg =
      err?.response?.data?.message || err?.message || 'Failed to translate/save Italian version';
    onPhaseChange?.('translation_failed');
    return {
      savedProduct,
      translationSynced: false,
      translationSkipped: false,
      translationFailed: true,
      translationError: msg,
    };
  }
}
