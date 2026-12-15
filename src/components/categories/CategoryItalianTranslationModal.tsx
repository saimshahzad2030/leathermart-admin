import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Languages,
  Loader2,
  RefreshCw,
  Save,
  Sparkles,
  X,
} from 'lucide-react';
import { Category } from '@/types';
import { translationsApi } from '@/lib/api/translations';
import { parseApiError } from '@/lib/apiErrors';
import { useToast } from '@/context/ToastContext';
import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import {
  CategoryTranslatableField,
  CategoryTranslationFormState,
  buildCategoryTranslationSavePayload,
  computeCategorySourceHashClient,
  createInitialCategoryTranslationDraft,
  extractCategoryTranslatableFields,
  generateCategoryItalianPreview,
  hasExistingCategoryTranslation,
  resolveCategoryTranslationStatus,
} from '@/lib/categoryTranslationHelpers';

interface CategoryItalianTranslationModalProps {
  category: Category | null;
  onClose: () => void;
  onSaved?: (saved: {
    id: string;
    translationsIt: Record<string, string>;
    itSourceHash: string;
  }) => void;
}

const FIELD_META: Array<{
  key: CategoryTranslatableField;
  label: string;
  multiline?: boolean;
  rows?: number;
}> = [
  { key: 'name', label: 'Category Name' },
  { key: 'subtitle', label: 'Subtitle' },
  { key: 'description', label: 'Description', multiline: true, rows: 3 },
  { key: 'seoTitle', label: 'SEO Title' },
  { key: 'seoDescription', label: 'SEO Description', multiline: true, rows: 2 },
];

const EMPTY_DRAFT: CategoryTranslationFormState = {
  name: '',
  subtitle: '',
  description: '',
  seoTitle: '',
  seoDescription: '',
};

export const CategoryItalianTranslationModal: React.FC<CategoryItalianTranslationModalProps> = ({
  category,
  onClose,
  onSaved,
}) => {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [draft, setDraft] = useState<CategoryTranslationFormState>(EMPTY_DRAFT);
  const [computedHash, setComputedHash] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showOverwriteConfirm, setShowOverwriteConfirm] = useState(false);

  useEffect(() => {
    if (!category) {
      setDraft(EMPTY_DRAFT);
      setComputedHash('');
      setErrorMessage(null);
      setShowOverwriteConfirm(false);
      return;
    }

    setDraft(createInitialCategoryTranslationDraft(category));
    setErrorMessage(null);

    let cancelled = false;
    computeCategorySourceHashClient(category).then((hash) => {
      if (!cancelled) setComputedHash(hash);
    });
    return () => {
      cancelled = true;
    };
  }, [category]);

  const generateMutation = useMutation({
    mutationFn: async () => {
      if (!category) throw new Error('Category not loaded');
      return generateCategoryItalianPreview(category, translationsApi.generateItalianPreview);
    },
    onSuccess: ({ translatedFields }) => {
      setErrorMessage(null);
      setDraft((prev) => ({
        ...prev,
        ...translatedFields,
      }));
      toast.success('Italian translation preview generated. Review and save to persist.');
    },
    onError: (err: any) => {
      const msg = parseApiError(err, 'Failed to generate Italian translation').message;
      setErrorMessage(msg);
      toast.error(msg);
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!category) throw new Error('Category not selected');
      const payload = buildCategoryTranslationSavePayload(draft);
      if (Object.keys(payload).length === 0) {
        throw new Error('Enter or generate at least one Italian translation field before saving.');
      }
      return translationsApi.saveCategoryTranslationIt(category.id, payload);
    },
    onSuccess: (saved) => {
      setErrorMessage(null);
      onSaved?.(saved);
      queryClient.invalidateQueries({ queryKey: ['admin-categories-paginated'] });
      queryClient.invalidateQueries({ queryKey: ['admin-categories-full'] });
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
      toast.success(`Italian translation saved for "${category?.name}"`);
      onClose();
    },
    onError: (err: any) => {
      const msg = parseApiError(err, 'Failed to save Italian translation').message;
      setErrorMessage(msg);
      toast.error(msg);
    },
  });

  if (!category) return null;

  const status = resolveCategoryTranslationStatus(category, computedHash || undefined);
  const hasExisting =
    hasExistingCategoryTranslation(category) ||
    Object.values(draft).some((v) => v.trim().length > 0);
  const hasTranslatableEnglish =
    Object.keys(extractCategoryTranslatableFields(category)).length > 0;
  const isBusy = generateMutation.isPending || saveMutation.isPending;

  const handleGenerateClick = () => {
    if (hasExisting) {
      setShowOverwriteConfirm(true);
      return;
    }
    generateMutation.mutate();
  };

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Translate ${category.name} to Italian`}
          className="bg-surface border border-theme rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-theme flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Languages className="w-4 h-4 text-amber-400 shrink-0" />
                <h3 className="text-base font-semibold text-primary truncate">
                  {category.name}
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                    status === 'translated'
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
                      : status === 'needs_update'
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        : status === 'unverified'
                          ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                          : 'bg-zinc-500/15 text-zinc-400 border-zinc-500/25'
                  }`}
                >
                  {status === 'translated'
                    ? 'Translated'
                    : status === 'needs_update'
                      ? 'Needs update'
                      : status === 'unverified'
                        ? 'Status unverified'
                        : 'Not translated'}
                </span>
              </div>
              <p className="text-xs text-muted mt-1">
                DeepL EN → IT translation. Slugs, display order, hero images, and publication state remain untouched.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              className="p-1.5 rounded-lg text-muted hover:text-primary hover:bg-surface-hover cursor-pointer disabled:opacity-50"
              aria-label="Close translation modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {status === 'needs_update' && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  English source content has changed or Italian fields are incomplete. Regenerate or review below before saving.
                </span>
              </div>
            )}

            {status === 'unverified' && (
              <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/25 text-sky-300 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  The category list API does not return saved Italian values or source hashes. Generate or enter Italian text below and save to persist.
                </span>
              </div>
            )}

            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs">
                {errorMessage}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                isLoading={generateMutation.isPending}
                disabled={isBusy || !hasTranslatableEnglish}
                onClick={handleGenerateClick}
                leftIcon={
                  hasExisting ? (
                    <RefreshCw className="w-3.5 h-3.5" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )
                }
              >
                {hasExisting ? 'Regenerate with DeepL' : 'Translate to Italian'}
              </Button>
              <span className="text-[11px] text-muted">
                Preview edits are not saved until you click Save Italian Translation.
              </span>
            </div>

            <div className="space-y-3">
              {FIELD_META.map((field) => {
                const enVal = category[field.key] || '';
                return (
                  <div key={field.key} className="space-y-1">
                    <label
                      htmlFor={`category-it-${field.key}`}
                      className="block text-xs text-muted"
                    >
                      {field.label}{' '}
                      <span className="text-[11px] opacity-65">
                        (EN: {enVal ? enVal.slice(0, 80) + (enVal.length > 80 ? '…' : '') : '—'})
                      </span>
                    </label>
                    {field.multiline ? (
                      <textarea
                        id={`category-it-${field.key}`}
                        rows={field.rows || 3}
                        disabled={isBusy}
                        value={draft[field.key]}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        placeholder={`Italian ${field.label.toLowerCase()}...`}
                        className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm text-primary"
                      />
                    ) : (
                      <input
                        id={`category-it-${field.key}`}
                        type="text"
                        disabled={isBusy}
                        value={draft[field.key]}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        placeholder={`Italian ${field.label.toLowerCase()}...`}
                        className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm text-primary"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-theme flex items-center justify-between gap-3">
            <span className="text-[11px] text-muted inline-flex items-center gap-1.5">
              {saveMutation.isPending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> English source preserved
                </>
              )}
            </span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={onClose} disabled={isBusy}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={saveMutation.isPending}
                disabled={isBusy}
                onClick={() => saveMutation.mutate()}
                leftIcon={<Save className="w-3.5 h-3.5" />}
              >
                Save Italian Translation
              </Button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={showOverwriteConfirm}
        onClose={() => setShowOverwriteConfirm(false)}
        onConfirm={() => {
          setShowOverwriteConfirm(false);
          generateMutation.mutate();
        }}
        title="Overwrite Existing Italian Translation?"
        message="This will replace your current Italian preview values with fresh DeepL translations. English category fields and slugs will remain unchanged."
        confirmText="Regenerate Preview"
        cancelText="Cancel"
        isDestructive={false}
        icon={<Languages className="w-5 h-5" />}
      />
    </>
  );
};
