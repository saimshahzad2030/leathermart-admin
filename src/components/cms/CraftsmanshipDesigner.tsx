import React from 'react';
import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  CRAFTSMANSHIP_ALIGN_OPTIONS,
  CRAFTSMANSHIP_CALLOUT_VARIANT_OPTIONS,
  CRAFTSMANSHIP_COLUMNS_OPTIONS,
  CRAFTSMANSHIP_DESC_VARIANT_OPTIONS,
  CRAFTSMANSHIP_MAX_WIDTH_OPTIONS,
  CRAFTSMANSHIP_PADDING_OPTIONS,
  CRAFTSMANSHIP_SPACING_OPTIONS,
  CRAFTSMANSHIP_SURFACE_OPTIONS,
  CRAFTSMANSHIP_TITLE_VARIANT_OPTIONS,
  CraftsmanshipPresentationConfig,
  DEFAULT_CRAFTSMANSHIP_PRESENTATION,
  normalizeCraftsmanshipPresentation,
} from '@/lib/craftsmanshipConfig';
import { moveArrayItem, updateLocalizedPillar } from '@/lib/landingPageHelpers';
import { getFieldError } from '@/lib/apiErrors';

export interface CraftsmanshipDesignerProps {
  activeLang: 'en' | 'it';
  activeTab: 'content' | 'design';
  draftEn: Record<string, any>;
  draftIt: Record<string, any>;
  currentFields: Record<string, any>;
  setField: (key: string, value: any) => void;
  fieldErrors?: Record<string, string[]>;
}

export const CraftsmanshipDesigner: React.FC<CraftsmanshipDesignerProps> = ({
  activeLang,
  activeTab,
  draftEn,
  currentFields,
  setField,
  fieldErrors = {},
}) => {
  const isItalian = activeLang === 'it';

  if (!isItalian && activeTab === 'design') {
    const pres = normalizeCraftsmanshipPresentation(draftEn.presentation);
    const setPres = <K extends keyof CraftsmanshipPresentationConfig>(
      key: K,
      val: CraftsmanshipPresentationConfig[K]
    ) => {
      setField('presentation', { ...pres, [key]: val });
    };

    return (
      <div className="space-y-4 p-4 rounded-xl bg-background border border-theme">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-theme">
          <div>
            <h3 className="text-xs font-semibold text-primary uppercase tracking-wider">
              Craftsmanship Layout & Visual Controls
            </h3>
            <p className="text-[11px] text-muted">
              Every control maps directly to the Storefront Craftsmanship section contract.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setField('presentation', { ...DEFAULT_CRAFTSMANSHIP_PRESENTATION })}
            className="inline-flex items-center gap-1.5 text-xs text-amber-400 hover:underline"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to Storefront Defaults
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block text-muted mb-1">Pillar Columns (Desktop)</label>
            <select
              aria-label="Craftsmanship Columns"
              value={pres.columns}
              onChange={(e) =>
                setPres('columns', Number(e.target.value) as CraftsmanshipPresentationConfig['columns'])
              }
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
            >
              {CRAFTSMANSHIP_COLUMNS_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c} {c === 1 ? 'Column' : 'Columns'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-muted mb-1">Section Alignment</label>
            <select
              aria-label="Craftsmanship Section Alignment"
              value={pres.sectionAlign}
              onChange={(e) =>
                setPres('sectionAlign', e.target.value as CraftsmanshipPresentationConfig['sectionAlign'])
              }
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
            >
              {CRAFTSMANSHIP_ALIGN_OPTIONS.map((a) => (
                <option key={a} value={a}>
                  {a === 'center' ? 'Center' : 'Left'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-muted mb-1">Pillar Card Alignment</label>
            <select
              aria-label="Craftsmanship Card Alignment"
              value={pres.cardAlign}
              onChange={(e) =>
                setPres('cardAlign', e.target.value as CraftsmanshipPresentationConfig['cardAlign'])
              }
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
            >
              {CRAFTSMANSHIP_ALIGN_OPTIONS.map((a) => (
                <option key={a} value={a}>
                  {a === 'center' ? 'Center' : 'Left'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-muted mb-1">Card Surface Style</label>
            <select
              aria-label="Craftsmanship Card Surface"
              value={pres.cardSurface}
              onChange={(e) =>
                setPres('cardSurface', e.target.value as CraftsmanshipPresentationConfig['cardSurface'])
              }
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
            >
              {CRAFTSMANSHIP_SURFACE_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-muted mb-1">Card Spacing</label>
            <select
              aria-label="Craftsmanship Card Spacing"
              value={pres.cardGap}
              onChange={(e) =>
                setPres('cardGap', e.target.value as CraftsmanshipPresentationConfig['cardGap'])
              }
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
            >
              {CRAFTSMANSHIP_SPACING_OPTIONS.map((g) => (
                <option key={g} value={g}>
                  {g.charAt(0).toUpperCase() + g.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-muted mb-1">Section Vertical Spacing</label>
            <select
              aria-label="Craftsmanship Section Padding"
              value={pres.sectionPadding}
              onChange={(e) =>
                setPres('sectionPadding', e.target.value as CraftsmanshipPresentationConfig['sectionPadding'])
              }
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
            >
              {CRAFTSMANSHIP_PADDING_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-muted mb-1">Content Max Width</label>
            <select
              aria-label="Craftsmanship Max Width"
              value={pres.maxWidth}
              onChange={(e) =>
                setPres('maxWidth', e.target.value as CraftsmanshipPresentationConfig['maxWidth'])
              }
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
            >
              {CRAFTSMANSHIP_MAX_WIDTH_OPTIONS.map((w) => (
                <option key={w} value={w}>
                  {w.toUpperCase()}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-muted mb-1">Pillar Title Typography</label>
            <select
              aria-label="Craftsmanship Title Typography"
              value={pres.titleVariant}
              onChange={(e) =>
                setPres('titleVariant', e.target.value as CraftsmanshipPresentationConfig['titleVariant'])
              }
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
            >
              {CRAFTSMANSHIP_TITLE_VARIANT_OPTIONS.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-muted mb-1">Pillar Description Typography</label>
            <select
              aria-label="Craftsmanship Description Typography"
              value={pres.descriptionVariant}
              onChange={(e) =>
                setPres(
                  'descriptionVariant',
                  e.target.value as CraftsmanshipPresentationConfig['descriptionVariant']
                )
              }
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
            >
              {CRAFTSMANSHIP_DESC_VARIANT_OPTIONS.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-muted mb-1">Editorial Banner Style</label>
            <select
              aria-label="Craftsmanship Callout Variant"
              value={pres.calloutVariant}
              onChange={(e) =>
                setPres('calloutVariant', e.target.value as CraftsmanshipPresentationConfig['calloutVariant'])
              }
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
            >
              {CRAFTSMANSHIP_CALLOUT_VARIANT_OPTIONS.map((v) => (
                <option key={v} value={v}>
                  {v.charAt(0).toUpperCase() + v.slice(1)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-5 pt-3 border-t border-theme text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={pres.showBorders}
              onChange={(e) => setPres('showBorders', e.target.checked)}
            />
            <span>Show Card Borders</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={pres.showNumbers}
              onChange={(e) => setPres('showNumbers', e.target.checked)}
            />
            <span>Show Pillar Numbers</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={pres.showDetail}
              onChange={(e) => setPres('showDetail', e.target.checked)}
            />
            <span>Show Supporting Footer</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={pres.showCallout}
              onChange={(e) => setPres('showCallout', e.target.checked)}
            />
            <span>Show Bottom Editorial Banner</span>
          </label>
        </div>
      </div>
    );
  }

  // Content & Pillars Tab (English or Italian)
  const enPillars: Array<{ number?: string; title?: string; description?: string; detail?: string }> =
    Array.isArray(draftEn.pillars) ? draftEn.pillars : [];
  const currentPillars: Array<{ number?: string; title?: string; description?: string; detail?: string }> =
    Array.isArray(currentFields.pillars) ? currentFields.pillars : [];
  const displayPillars = isItalian
    ? Array.from(
        { length: Math.max(currentPillars.length, enPillars.length) },
        (_, i) => currentPillars[i] || { number: '', title: '', description: '', detail: '' }
      )
    : currentPillars;

  return (
    <div className="space-y-4">
      {/* 1. Section Header & Intro */}
      <div className="p-3.5 rounded-xl bg-background border border-theme space-y-2.5">
        <div className="text-xs font-semibold text-primary uppercase tracking-wider">
          Section Header & Introduction
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] text-muted mb-1">Eyebrow</label>
            <input
              type="text"
              placeholder={isItalian ? `Eyebrow (EN: ${draftEn.eyebrow || ''})` : 'e.g. ITALIAN HERITAGE'}
              value={currentFields.eyebrow || ''}
              onChange={(e) => setField('eyebrow', e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] text-muted mb-1">Heading *</label>
            <input
              type="text"
              placeholder={isItalian ? `Heading (EN: ${draftEn.heading || ''})` : 'Section Heading *'}
              value={currentFields.heading || ''}
              onChange={(e) => setField('heading', e.target.value)}
              className={`w-full px-3 py-2 rounded-lg bg-surface border text-sm ${
                getFieldError(fieldErrors, 'draftContent.heading') || getFieldError(fieldErrors, 'heading')
                  ? 'border-rose-500'
                  : 'border-theme'
              }`}
            />
            {(getFieldError(fieldErrors, 'draftContent.heading') || getFieldError(fieldErrors, 'heading')) && (
              <p className="text-[11px] text-rose-400 mt-1">
                {getFieldError(fieldErrors, 'draftContent.heading') || getFieldError(fieldErrors, 'heading')}
              </p>
            )}
          </div>
        </div>
        <div>
          <label className="block text-[11px] text-muted mb-1">Introductory Paragraph</label>
          <textarea
            placeholder={isItalian ? `Introductory Paragraph (EN: ${draftEn.body || ''})` : 'Describe your craftsmanship philosophy...'}
            value={currentFields.body || ''}
            onChange={(e) => setField('body', e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
            rows={3}
          />
        </div>
      </div>

      {/* 2. Dynamic Craftsmanship Pillars */}
      <div className="p-3.5 rounded-xl bg-background border border-theme space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-primary uppercase tracking-wider">
              Craftsmanship Pillars ({displayPillars.length}/8)
            </span>
            <p className="text-[11px] text-muted">
              Add, reorder, or customize each craftsmanship card, number, and supporting footer.
            </p>
          </div>
          {!isItalian && (
            <button
              type="button"
              disabled={displayPillars.length >= 8}
              onClick={() => {
                if (displayPillars.length >= 8) return;
                const nextNum = String(displayPillars.length + 1).padStart(2, '0');
                setField('pillars', [
                  ...currentPillars,
                  { number: nextNum, title: '', description: '', detail: '' },
                ]);
              }}
              className="inline-flex items-center gap-1 text-xs text-amber-400 hover:underline disabled:opacity-40 disabled:no-underline"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Pillar
            </button>
          )}
        </div>

        {displayPillars.length === 0 ? (
          <p className="text-xs text-muted italic py-2">No craftsmanship pillars configured yet.</p>
        ) : (
          <div className="space-y-2.5">
            {displayPillars.map((p, idx, arr) => {
              const enRef = enPillars[idx];
              return (
                <div key={idx} className="p-3 rounded-lg bg-surface border border-theme space-y-2">
                  <div className="flex items-center gap-2">
                    {!isItalian ? (
                      <input
                        type="text"
                        aria-label={`Pillar ${idx + 1} Number`}
                        placeholder={String(idx + 1).padStart(2, '0')}
                        value={p.number || ''}
                        onChange={(e) => {
                          const next = [...arr];
                          next[idx] = { ...p, number: e.target.value };
                          setField('pillars', next);
                        }}
                        className="w-14 px-2 py-1 rounded bg-background border border-theme text-xs font-mono text-amber-400 text-center shrink-0"
                      />
                    ) : (
                      <span className="text-[11px] font-mono text-muted w-8 shrink-0">
                        {enRef?.number || String(idx + 1).padStart(2, '0')}
                      </span>
                    )}
                    <input
                      type="text"
                      placeholder={
                        isItalian && enRef?.title ? `Pillar Title (EN: ${enRef.title})` : 'Pillar Title *'
                      }
                      value={p.title || ''}
                      onChange={(e) => {
                        if (isItalian) {
                          setField(
                            'pillars',
                            updateLocalizedPillar(currentFields.pillars, draftEn.pillars, idx, {
                              title: e.target.value,
                            })
                          );
                        } else {
                          const next = [...arr];
                          next[idx] = { ...p, title: e.target.value };
                          setField('pillars', next);
                        }
                      }}
                      className="flex-1 px-2.5 py-1.5 rounded bg-background border border-theme text-xs"
                    />
                    {!isItalian && (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => setField('pillars', moveArrayItem(arr, idx, -1))}
                          className="p-1 text-muted hover:text-primary disabled:opacity-30"
                          aria-label="Move pillar up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === arr.length - 1}
                          onClick={() => setField('pillars', moveArrayItem(arr, idx, 1))}
                          className="p-1 text-muted hover:text-primary disabled:opacity-30"
                          aria-label="Move pillar down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setField('pillars', arr.filter((_, i) => i !== idx))}
                          className="p-1 text-rose-400 hover:text-rose-300"
                          aria-label={`Remove pillar ${idx + 1}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                  <textarea
                    placeholder={
                      isItalian && enRef?.description
                        ? `Pillar Description (EN: ${enRef.description})`
                        : 'Pillar Description *'
                    }
                    value={p.description || ''}
                    onChange={(e) => {
                      if (isItalian) {
                        setField(
                          'pillars',
                          updateLocalizedPillar(currentFields.pillars, draftEn.pillars, idx, {
                            description: e.target.value,
                          })
                        );
                      } else {
                        const next = [...arr];
                        next[idx] = { ...p, description: e.target.value };
                        setField('pillars', next);
                      }
                    }}
                    rows={2}
                    className="w-full px-2.5 py-1.5 rounded bg-background border border-theme text-xs"
                  />
                  <input
                    type="text"
                    placeholder={
                      isItalian && enRef?.detail
                        ? `Card Footer / Detail Text (EN: ${enRef.detail})`
                        : 'Card Footer / Supporting Label (e.g. Full-Grain Italian Hide)'
                    }
                    value={p.detail || ''}
                    onChange={(e) => {
                      if (isItalian) {
                        setField(
                          'pillars',
                          updateLocalizedPillar(currentFields.pillars, draftEn.pillars, idx, {
                            detail: e.target.value,
                          })
                        );
                      } else {
                        const next = [...arr];
                        next[idx] = { ...p, detail: e.target.value };
                        setField('pillars', next);
                      }
                    }}
                    className="w-full px-2.5 py-1.5 rounded bg-background border border-theme text-xs font-mono text-amber-400/90"
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Bottom Editorial Banner & CTA */}
      <div className="p-3.5 rounded-xl bg-background border border-theme space-y-2.5">
        <div className="text-xs font-semibold text-primary uppercase tracking-wider">
          Bottom Editorial Banner & CTA
        </div>
        <input
          type="text"
          placeholder={
            isItalian
              ? `Callout Heading (EN: ${draftEn.calloutHeading || ''})`
              : 'Callout Heading (e.g. Every Seam. Every Silhouette. Built to Age.)'
          }
          value={currentFields.calloutHeading || ''}
          onChange={(e) => setField('calloutHeading', e.target.value)}
          className="w-full px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
        />
        <textarea
          placeholder={
            isItalian ? `Callout Description (EN: ${draftEn.calloutDesc || ''})` : 'Callout Description'
          }
          value={currentFields.calloutDesc || ''}
          onChange={(e) => setField('calloutDesc', e.target.value)}
          rows={2}
          className="w-full px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            placeholder={isItalian ? `CTA Label (EN: ${draftEn.ctaLabel || ''})` : 'CTA Label'}
            value={currentFields.ctaLabel || ''}
            onChange={(e) => setField('ctaLabel', e.target.value)}
            className="px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
          />
          {!isItalian && (
            <input
              type="text"
              placeholder="CTA Destination URL (/our-craft)"
              value={currentFields.ctaHref || ''}
              onChange={(e) => setField('ctaHref', e.target.value)}
              className="px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
            />
          )}
        </div>
      </div>
    </div>
  );
};
