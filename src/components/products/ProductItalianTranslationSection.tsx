import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Globe,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import type {
  ProductArrayField,
  ProductStringField,
  ProductTranslationFormState,
  ProductTranslationStatus,
} from '@/lib/productTranslationHelpers';
import type { ProductSaveTranslationPhase } from '@/lib/productSaveWithTranslation';

interface ProductItalianTranslationSectionProps {
  isEdit: boolean;
  englishValues: {
    name: string;
    tagline: string;
    leatherType: string;
    hardware: string;
    lining: string;
    modelInfo: string;
    description: string;
    editorialQuote: string;
    specifications: string[];
    careInstructions: string[];
    seoTitle: string;
    seoDescription: string;
  };
  itDraft: ProductTranslationFormState;
  onChangeItDraft: React.Dispatch<React.SetStateAction<ProductTranslationFormState>>;
  translationStatus: ProductTranslationStatus;
  phase: ProductSaveTranslationPhase;
  errorMessage?: string | null;
  onRetryTranslation?: () => void;
  isRetrying?: boolean;
}

const STRING_SECTIONS: Array<{
  title: string;
  fields: Array<{ key: ProductStringField; label: string; multiline?: boolean; rows?: number }>;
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

export const ProductItalianTranslationSection: React.FC<ProductItalianTranslationSectionProps> = ({
  isEdit,
  englishValues,
  itDraft,
  onChangeItDraft,
  translationStatus,
  phase,
  errorMessage,
  onRetryTranslation,
  isRetrying = false,
}) => {
  const isBusy = phase === 'saving_product' || phase === 'translating_italian' || isRetrying;

  return (
    <div className="p-6 rounded-2xl bg-surface border border-theme space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-theme pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Globe className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-semibold text-primary">Italian Translation (IT)</h3>

            {phase === 'translating_italian' ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <Loader2 className="w-3 h-3 animate-spin" /> Translating Italian...
              </span>
            ) : phase === 'translation_failed' ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-rose-500/15 text-rose-300 border border-rose-500/30">
                <AlertTriangle className="w-3 h-3" /> Italian translation failed
              </span>
            ) : phase === 'saved' ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                <CheckCircle2 className="w-3 h-3" /> Saved successfully
              </span>
            ) : (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                  translationStatus === 'translated'
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
                    : translationStatus === 'needs_update'
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      : 'bg-zinc-500/15 text-zinc-400 border-zinc-500/25'
                }`}
              >
                {translationStatus === 'translated'
                  ? 'Translated'
                  : translationStatus === 'needs_update'
                    ? 'Needs update'
                    : 'Not translated'}
              </span>
            )}
          </div>
          <p className="text-xs text-muted mt-1">
            {isEdit
              ? 'Italian translations update automatically when you click Save Changes (only when English text changes or you edit Italian fields below).'
              : 'Italian translations will be generated and saved automatically when you publish this product.'}
          </p>
        </div>
      </div>

      {phase === 'translation_failed' && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-200 text-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>
              <strong>English changes were saved,</strong> but Italian translation failed:{' '}
              {errorMessage || 'DeepL request failed'}.
            </span>
          </div>
          {onRetryTranslation && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              isLoading={isRetrying}
              disabled={isBusy}
              onClick={onRetryTranslation}
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
            >
              Retry Italian Translation
            </Button>
          )}
        </div>
      )}

      {translationStatus === 'needs_update' && phase !== 'translation_failed' && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            English source content has changed since the last Italian translation. Clicking Save Changes will refresh affected Italian fields.
          </span>
        </div>
      )}

      <div className="space-y-6">
        {STRING_SECTIONS.map((section) => (
          <div key={section.title} className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-400/90 border-b border-theme pb-1.5">
              {section.title}
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {section.fields.map((field) => {
                const enVal = englishValues[field.key] || '';
                return (
                  <div
                    key={field.key}
                    className={field.multiline ? 'md:col-span-2 space-y-1' : 'space-y-1'}
                  >
                    <label
                      htmlFor={`product-it-section-${field.key}`}
                      className="block text-xs text-muted"
                    >
                      {field.label}{' '}
                      <span className="text-[11px] opacity-65">
                        (EN: {enVal ? enVal.slice(0, 80) + (enVal.length > 80 ? '…' : '') : '—'})
                      </span>
                    </label>
                    {field.multiline ? (
                      <textarea
                        id={`product-it-section-${field.key}`}
                        rows={field.rows || 3}
                        disabled={isBusy}
                        value={itDraft[field.key]}
                        onChange={(e) =>
                          onChangeItDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        placeholder={`Italian ${field.label.toLowerCase()}...`}
                        className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm text-primary disabled:opacity-60"
                      />
                    ) : (
                      <input
                        id={`product-it-section-${field.key}`}
                        type="text"
                        disabled={isBusy}
                        value={itDraft[field.key]}
                        onChange={(e) =>
                          onChangeItDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        placeholder={`Italian ${field.label.toLowerCase()}...`}
                        className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm text-primary disabled:opacity-60"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {section.arrayFields?.map((arrMeta) => {
              const enItems = (englishValues[arrMeta.key] || []).filter((s) => s.trim().length > 0);
              const itItems = itDraft[arrMeta.key] || [];
              const rowCount = Math.max(enItems.length, itItems.length);
              if (rowCount === 0) return null;

              return (
                <div key={arrMeta.key} className="p-3.5 rounded-xl bg-background/60 border border-theme space-y-2.5">
                  <div className="text-xs font-medium text-primary">
                    {arrMeta.label} ({rowCount})
                  </div>
                  <div className="space-y-2">
                    {Array.from({ length: rowCount }).map((_, idx) => (
                      <div key={`${arrMeta.key}-${idx}`} className="space-y-1">
                        <div className="text-[11px] text-muted">
                          EN #{idx + 1}: {enItems[idx] || <span className="italic">—</span>}
                        </div>
                        <input
                          type="text"
                          disabled={isBusy}
                          value={itItems[idx] || ''}
                          aria-label={`Italian ${arrMeta.itemLabel} #${idx + 1}`}
                          onChange={(e) => {
                            const val = e.target.value;
                            onChangeItDraft((prev) => {
                              const nextArr = [...(prev[arrMeta.key] || [])];
                              while (nextArr.length <= idx) nextArr.push('');
                              nextArr[idx] = val;
                              return { ...prev, [arrMeta.key]: nextArr };
                            });
                          }}
                          placeholder={`Italian ${arrMeta.itemLabel.toLowerCase()} #${idx + 1}...`}
                          className="w-full px-3 py-1.5 rounded-lg bg-surface border border-theme text-xs text-primary disabled:opacity-60"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
