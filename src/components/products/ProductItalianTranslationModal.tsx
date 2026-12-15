import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
import { Product } from '@/types';
import { productsApi } from '@/lib/api/products';
import { translationsApi } from '@/lib/api/translations';
import { parseApiError } from '@/lib/apiErrors';
import { useToast } from '@/context/ToastContext';
import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import {
  ProductArrayField,
  ProductStringField,
  ProductTranslationFormState,
  buildProductTranslationSavePayload,
  computeProductSourceHashClient,
  createInitialProductTranslationDraft,
  extractProductTranslatableFields,
  generateProductItalianPreview,
  hasExistingProductTranslation,
  resolveProductTranslationStatus,
} from '@/lib/productTranslationHelpers';

interface ProductItalianTranslationModalProps {
  product: Product | null;
  onClose: () => void;
}

interface StringFieldMeta {
  key: ProductStringField;
  label: string;
  multiline?: boolean;
  rows?: number;
}

const SECTION_GROUPS: Array<{
  title: string;
  fields: StringFieldMeta[];
  arrayFields?: Array<{ key: ProductArrayField; label: string; itemLabel: string }>;
}> = [
  {
    title: 'Identity & Basics',
    fields: [
      { key: 'name', label: 'Product Name' },
      { key: 'tagline', label: 'Tagline' },
    ],
  },
  {
    title: 'Material & Craftsmanship',
    fields: [
      { key: 'leatherType', label: 'Leather Hide / Material' },
      { key: 'hardware', label: 'Hardware' },
      { key: 'lining', label: 'Interior Lining' },
      { key: 'modelInfo', label: 'Model & Fit Info' },
    ],
  },
  {
    title: 'Editorial Narrative & Specifications',
    fields: [
      { key: 'description', label: 'Comprehensive Editorial Description', multiline: true, rows: 3 },
      { key: 'editorialQuote', label: 'Curator / Editorial Quote', multiline: true, rows: 2 },
    ],
    arrayFields: [
      {
        key: 'specifications',
        label: 'Technical & Craft Specifications',
        itemLabel: 'Specification',
      },
      {
        key: 'careInstructions',
        label: 'Leather Care & Presentation Instructions',
        itemLabel: 'Care Instruction',
      },
    ],
  },
  {
    title: 'SEO Metadata',
    fields: [
      { key: 'seoTitle', label: 'SEO Title' },
      { key: 'seoDescription', label: 'SEO Description', multiline: true, rows: 2 },
    ],
  },
];

const EMPTY_DRAFT: ProductTranslationFormState = {
  name: '',
  tagline: '',
  description: '',
  editorialQuote: '',
  seoTitle: '',
  seoDescription: '',
  leatherType: '',
  hardware: '',
  lining: '',
  modelInfo: '',
  specifications: [],
  careInstructions: [],
};

export const ProductItalianTranslationModal: React.FC<ProductItalianTranslationModalProps> = ({
  product,
  onClose,
}) => {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [draft, setDraft] = useState<ProductTranslationFormState>(EMPTY_DRAFT);
  const [computedHash, setComputedHash] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showOverwriteConfirm, setShowOverwriteConfirm] = useState(false);

  const { data: fullProduct, isLoading: isLoadingDetail } = useQuery({
    queryKey: ['admin-product-translation-detail', product?.id],
    queryFn: () => productsApi.getProductById(product!.id),
    enabled: Boolean(product?.id),
  });

  const activeProduct = fullProduct || product;

  useEffect(() => {
    if (!activeProduct) return;
    setDraft(createInitialProductTranslationDraft(activeProduct));
    setErrorMessage(null);
    let cancelled = false;
    computeProductSourceHashClient(activeProduct).then((h) => {
      if (!cancelled) setComputedHash(h);
    });
    return () => {
      cancelled = true;
    };
  }, [activeProduct?.id, activeProduct?.updatedAt, activeProduct?.itSourceHash]);

  const previewMutation = useMutation({
    mutationFn: () => {
      if (!activeProduct) throw new Error('No product selected.');
      return generateProductItalianPreview(activeProduct, translationsApi.generateItalianPreview);
    },
    onMutate: () => setErrorMessage(null),
    onSuccess: (res) => {
      setDraft((prev) => ({
        ...prev,
        ...res.translatedFields,
        specifications: res.translatedFields.specifications ?? prev.specifications,
        careInstructions: res.translatedFields.careInstructions ?? prev.careInstructions,
      }));
      if (res.sourceHash) setComputedHash(res.sourceHash);
      toast.success('Italian preview generated. Review and click Save Italian Translation to persist.');
    },
    onError: (err: any) => {
      const msg = parseApiError(err, 'Failed to generate Italian preview').message;
      setErrorMessage(msg);
      toast.error(msg);
    },
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!activeProduct) throw new Error('No product selected.');
      const payload = buildProductTranslationSavePayload(draft);
      if (Object.keys(payload).length === 0) {
        throw new Error('Enter at least one Italian translation field before saving.');
      }
      return translationsApi.saveProductTranslationIt(activeProduct.id, payload);
    },
    onMutate: () => setErrorMessage(null),
    onSuccess: () => {
      setShowOverwriteConfirm(false);
      toast.success('Product Italian translation saved');
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      if (activeProduct?.id) {
        queryClient.invalidateQueries({
          queryKey: ['admin-product-translation-detail', activeProduct.id],
        });
      }
      onClose();
    },
    onError: (err: any) => {
      const msg = parseApiError(err, 'Failed to save Italian translation').message;
      setErrorMessage(msg);
      toast.error(msg);
    },
  });

  if (!product || !activeProduct) return null;

  const status = resolveProductTranslationStatus(activeProduct, computedHash || undefined);
  const hasExisting = hasExistingProductTranslation(activeProduct);
  const hasAnyEnglish = Object.keys(extractProductTranslatableFields(activeProduct)).length > 0;
  const isBusy = previewMutation.isPending || saveMutation.isPending;

  const handleSaveClick = () => {
    if (hasExisting) {
      setShowOverwriteConfirm(true);
      return;
    }
    saveMutation.mutate();
  };

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Translate ${activeProduct.name} to Italian`}
          className="bg-surface border border-theme rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-theme flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-primary flex items-center gap-2 truncate">
                  <Languages className="w-4 h-4 text-amber-400 shrink-0" />
                  Translate to Italian — {activeProduct.name}
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                    status === 'translated'
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
                      : status === 'needs_update'
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        : 'bg-zinc-500/15 text-zinc-400 border-zinc-500/25'
                  }`}
                >
                  {status === 'translated'
                    ? 'Translated'
                    : status === 'needs_update'
                      ? 'Needs update'
                      : 'Not translated'}
                </span>
              </div>
              <p className="text-xs text-muted mt-0.5">
                English (EN) → Italian (IT) · SKU <span className="font-mono">{activeProduct.sku}</span> · English product data and publication status remain unchanged.
              </p>
            </div>
            <button
              type="button"
              disabled={isBusy}
              onClick={onClose}
              className="p-1.5 rounded-lg text-muted hover:text-primary hover:bg-surface-hover cursor-pointer disabled:opacity-50"
              aria-label="Close product Italian translation modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Stale & Preview Action Bar */}
          <div className="px-6 py-3 border-b border-theme bg-background/50 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs flex items-center gap-2">
              {status === 'needs_update' ? (
                <span className="inline-flex items-center gap-1.5 text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  English source content has changed since the last Italian translation. Regenerate or review below.
                </span>
              ) : status === 'translated' ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Italian translation is up to date with current English source.
                </span>
              ) : (
                <span className="text-muted">
                  Click Generate Italian Preview to translate all English product fields via DeepL, then review and save.
                </span>
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              leftIcon={
                previewMutation.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : hasExisting ? (
                  <RefreshCw className="w-3.5 h-3.5" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                )
              }
              disabled={isBusy || isLoadingDetail || !hasAnyEnglish}
              onClick={() => previewMutation.mutate()}
            >
              {previewMutation.isPending
                ? 'Generating...'
                : hasExisting
                  ? 'Regenerate with DeepL'
                  : 'Generate Italian Preview'}
            </Button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
            {isLoadingDetail && (
              <div className="p-3 rounded-xl bg-background border border-theme text-muted inline-flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading latest product fields...
              </div>
            )}

            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 flex items-center justify-between gap-2">
                <span>{errorMessage}</span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => previewMutation.mutate()}
                >
                  Retry Preview
                </Button>
              </div>
            )}

            {SECTION_GROUPS.map((section) => (
              <div key={section.title} className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-400/90 border-b border-theme pb-1.5">
                  {section.title}
                </h4>

                <div className="space-y-3">
                  {section.fields.map((field) => {
                    const englishValue = activeProduct[field.key];
                    const hasEnglish =
                      typeof englishValue === 'string' && englishValue.trim().length > 0;
                    return (
                      <div
                        key={field.key}
                        className="p-4 rounded-xl bg-background border border-theme space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-primary">{field.label}</span>
                          {!hasEnglish && (
                            <span className="text-[11px] text-muted italic">
                              No English source content
                            </span>
                          )}
                        </div>

                        <div className="p-2.5 rounded-lg bg-surface/60 border border-theme/70 text-muted text-xs whitespace-pre-wrap">
                          <span className="font-mono text-[10px] uppercase text-amber-400/80 mr-1.5">
                            EN:
                          </span>
                          {hasEnglish ? englishValue : <span className="italic">Empty</span>}
                        </div>

                        <div>
                          <label
                            htmlFor={`prod-it-${field.key}`}
                            className="block text-[11px] text-muted mb-1"
                          >
                            Italian Translation (IT)
                          </label>
                          {field.multiline ? (
                            <textarea
                              id={`prod-it-${field.key}`}
                              rows={field.rows || 3}
                              disabled={isBusy}
                              value={draft[field.key]}
                              onChange={(e) =>
                                setDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
                              }
                              placeholder={`Enter Italian ${field.label.toLowerCase()}...`}
                              className="w-full px-3 py-2 rounded-lg bg-surface border border-theme text-sm disabled:opacity-60"
                            />
                          ) : (
                            <input
                              id={`prod-it-${field.key}`}
                              type="text"
                              disabled={isBusy}
                              value={draft[field.key]}
                              onChange={(e) =>
                                setDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
                              }
                              placeholder={`Enter Italian ${field.label.toLowerCase()}...`}
                              className="w-full px-3 py-2 rounded-lg bg-surface border border-theme text-sm disabled:opacity-60"
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {section.arrayFields?.map((arrMeta) => {
                    const enItems = Array.isArray(activeProduct[arrMeta.key])
                      ? activeProduct[arrMeta.key].filter(
                          (x): x is string => typeof x === 'string' && x.trim().length > 0
                        )
                      : [];
                    const itItems = draft[arrMeta.key] || [];
                    const rowCount = Math.max(enItems.length, itItems.length);

                    return (
                      <div
                        key={arrMeta.key}
                        className="p-4 rounded-xl bg-background border border-theme space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-primary">
                            {arrMeta.label} ({rowCount})
                          </span>
                          {rowCount === 0 && (
                            <span className="text-[11px] text-muted italic">
                              No English entries configured
                            </span>
                          )}
                        </div>

                        {rowCount > 0 && (
                          <div className="space-y-2.5">
                            {Array.from({ length: rowCount }).map((_, idx) => {
                              const enText = enItems[idx] || '';
                              const itText = itItems[idx] || '';
                              return (
                                <div
                                  key={`${arrMeta.key}-${idx}`}
                                  className="p-3 rounded-lg bg-surface/50 border border-theme space-y-1.5"
                                >
                                  <div className="text-[11px] text-muted">
                                    <span className="font-mono text-[10px] uppercase text-amber-400/80 mr-1.5">
                                      EN #{idx + 1}:
                                    </span>
                                    {enText || <span className="italic">No English source</span>}
                                  </div>
                                  <input
                                    type="text"
                                    disabled={isBusy}
                                    value={itText}
                                    aria-label={`Italian ${arrMeta.itemLabel} #${idx + 1}`}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setDraft((prev) => {
                                        const nextArr = [...(prev[arrMeta.key] || [])];
                                        while (nextArr.length <= idx) nextArr.push('');
                                        nextArr[idx] = val;
                                        return { ...prev, [arrMeta.key]: nextArr };
                                      });
                                    }}
                                    placeholder={`Enter Italian ${arrMeta.itemLabel.toLowerCase()} #${idx + 1}...`}
                                    className="w-full px-3 py-1.5 rounded-lg bg-surface border border-theme text-xs disabled:opacity-60"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-theme flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-muted">
              Saves Italian fields independently. Prices, SKU, variants, and publish state are never modified.
            </span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={isBusy} onClick={onClose}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Save className="w-3.5 h-3.5" />}
                isLoading={saveMutation.isPending}
                disabled={isBusy}
                onClick={handleSaveClick}
              >
                {saveMutation.isPending ? 'Saving...' : 'Save Italian Translation'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={showOverwriteConfirm}
        onClose={() => !saveMutation.isPending && setShowOverwriteConfirm(false)}
        onConfirm={() => !saveMutation.isPending && saveMutation.mutate()}
        title="Overwrite Existing Italian Translation?"
        message={`"${activeProduct.name}" already has an Italian translation. Saving will replace the existing Italian text while keeping the English product unchanged.`}
        confirmText="Overwrite Italian"
        cancelText="Cancel"
        isDestructive={false}
        icon={<Languages className="w-5 h-5" />}
        isLoading={saveMutation.isPending}
      />
    </>
  );
};
