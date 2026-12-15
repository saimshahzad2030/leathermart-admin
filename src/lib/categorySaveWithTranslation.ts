import type { Category } from '@/types';
import type { GenerateTranslationResponse, TranslationResourceType } from '@/lib/api/translations';
import {
  CATEGORY_TRANSLATABLE_FIELDS,
  CategoryTranslatableField,
  CategoryTranslationFormState,
  buildCategoryTranslationSavePayload,
  createInitialCategoryTranslationDraft,
  extractCategoryTranslatableFields,
  generateCategoryItalianPreview,
  getMissingItalianCategoryFields,
  hasExistingCategoryTranslation,
} from '@/lib/categoryTranslationHelpers';

export function getChangedEnglishCategoryFields(
  previousCategory: Partial<Pick<Category, CategoryTranslatableField>> | null | undefined,
  nextCategory: Pick<Category, CategoryTranslatableField>
): CategoryTranslatableField[] {
  const nextFields = extractCategoryTranslatableFields(nextCategory);
  if (!previousCategory) {
    return Object.keys(nextFields) as CategoryTranslatableField[];
  }
  const prevFields = extractCategoryTranslatableFields({
    name: previousCategory.name || '',
    subtitle: previousCategory.subtitle || '',
    description: previousCategory.description || '',
    seoTitle: previousCategory.seoTitle || '',
    seoDescription: previousCategory.seoDescription || '',
  });

  const changed: CategoryTranslatableField[] = [];
  for (const key of CATEGORY_TRANSLATABLE_FIELDS) {
    if ((prevFields[key] || '') !== (nextFields[key] || '')) {
      changed.push(key);
    }
  }
  return changed;
}

/**
 * Merges fresh DeepL translations only for changed English fields (or missing Italian fields)
 * while preserving existing/manually maintained Italian translations for unchanged English fields.
 */
export function mergeCategoryAutoTranslatedWithExisting(opts: {
  changedEnglishFields: CategoryTranslatableField[];
  generatedPreview: Partial<CategoryTranslationFormState>;
  existingTranslationsIt: Record<string, string> | null | undefined;
  hadExistingTranslation: boolean;
}): CategoryTranslationFormState {
  const {
    changedEnglishFields,
    generatedPreview,
    existingTranslationsIt,
    hadExistingTranslation,
  } = opts;
  const changedSet = new Set<CategoryTranslatableField>(changedEnglishFields);
  const existingDraft = createInitialCategoryTranslationDraft({
    translationsIt: existingTranslationsIt || null,
  });
  const merged: CategoryTranslationFormState = { ...existingDraft };

  for (const key of CATEGORY_TRANSLATABLE_FIELDS) {
    const genVal = generatedPreview[key];
    const currVal = existingDraft[key].trim();
    if (!hadExistingTranslation || changedSet.has(key) || !currVal) {
      if (typeof genVal === 'string' && genVal.trim().length > 0) {
        merged[key] = genVal;
      }
    }
  }

  return merged;
}

export interface CategorySaveWithTranslationResult {
  savedCategory: Category;
  translationSynced: boolean;
  translationSkipped: boolean;
  translationFailed: boolean;
  translationError?: string;
  updatedTranslationsIt?: Record<string, string>;
  updatedItSourceHash?: string;
}

/**
 * Coordinates Category save (create or update) with automatic Italian translation:
 * 1. Persists English category first (using persisted ID for newly created categories).
 * 2. Skips DeepL when editing an already-translated category with no English text changes.
 * 3. Preserves existing Italian translations for unchanged English fields.
 * 4. On DeepL/translation-save failure, preserves the saved category and returns `translationFailed: true`
 *    for non-blocking retry or Bulk recovery.
 */
export async function executeCategorySaveWithTranslation(opts: {
  isEdit: boolean;
  previousCategory: Category | null;
  payload: Partial<Category>;
  englishSnapshotForHash: Pick<Category, CategoryTranslatableField>;
  saveEnglishFn: (payload: Partial<Category>) => Promise<Category>;
  generatePreviewFn: (payload: {
    resourceType: TranslationResourceType;
    fields: Record<string, any>;
  }) => Promise<GenerateTranslationResponse>;
  saveItalianFn: (
    categoryId: string,
    content: Record<string, string>
  ) => Promise<{ id: string; translationsIt: Record<string, string>; itSourceHash: string }>;
}): Promise<CategorySaveWithTranslationResult> {
  const {
    isEdit,
    previousCategory,
    payload,
    englishSnapshotForHash,
    saveEnglishFn,
    generatePreviewFn,
    saveItalianFn,
  } = opts;

  const savedCategory = await saveEnglishFn(payload);

  const sourceForTranslation = previousCategory
    ? {
        ...previousCategory,
        translationsIt: savedCategory.translationsIt ?? previousCategory.translationsIt,
        itSourceHash: savedCategory.itSourceHash ?? previousCategory.itSourceHash,
      }
    : savedCategory;

  const changedFields = isEdit
    ? getChangedEnglishCategoryFields(previousCategory, englishSnapshotForHash)
    : (Object.keys(
        extractCategoryTranslatableFields(englishSnapshotForHash)
      ) as CategoryTranslatableField[]);
  const hadExistingIt = isEdit ? hasExistingCategoryTranslation(sourceForTranslation) : false;
  const missingItFields = getMissingItalianCategoryFields(
    englishSnapshotForHash,
    sourceForTranslation.translationsIt
  );

  const needsDeepL = !hadExistingIt || changedFields.length > 0 || missingItFields.length > 0;
  if (!needsDeepL) {
    return {
      savedCategory,
      translationSynced: false,
      translationSkipped: true,
      translationFailed: false,
    };
  }

  try {
    const preview = await generateCategoryItalianPreview(englishSnapshotForHash, generatePreviewFn);
    const mergedDraft = mergeCategoryAutoTranslatedWithExisting({
      changedEnglishFields: changedFields,
      generatedPreview: preview.translatedFields,
      existingTranslationsIt: sourceForTranslation.translationsIt,
      hadExistingTranslation: hadExistingIt,
    });
    const saveItPayload = buildCategoryTranslationSavePayload(mergedDraft);
    if (Object.keys(saveItPayload).length === 0) {
      return {
        savedCategory,
        translationSynced: false,
        translationSkipped: true,
        translationFailed: false,
      };
    }

    const savedIt = await saveItalianFn(savedCategory.id, saveItPayload);
    return {
      savedCategory,
      translationSynced: true,
      translationSkipped: false,
      translationFailed: false,
      updatedTranslationsIt: savedIt.translationsIt,
      updatedItSourceHash: savedIt.itSourceHash,
    };
  } catch (err: any) {
    const msg =
      err?.response?.data?.message || err?.message || 'Failed to translate/save Italian version';
    return {
      savedCategory,
      translationSynced: false,
      translationSkipped: false,
      translationFailed: true,
      translationError: msg,
    };
  }
}
