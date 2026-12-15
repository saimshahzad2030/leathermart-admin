import React from 'react';
import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { ImageUploader } from '@/components/forms/ImageUploader';
import { getFieldError } from '@/lib/apiErrors';
import { moveArrayItem, updateLocalizedItem } from '@/lib/landingPageHelpers';
import {
  DEFAULT_LEATHER_DETAIL_PRESENTATION,
  LEATHER_DETAIL_ALIGN_OPTIONS,
  LEATHER_DETAIL_FEATURE_COLS_OPTIONS,
  LEATHER_DETAIL_ICON_OPTIONS,
  LEATHER_DETAIL_LAYOUT_OPTIONS,
  LEATHER_DETAIL_MAX_WIDTH_OPTIONS,
  LEATHER_DETAIL_PADDING_OPTIONS,
  LEATHER_DETAIL_SURFACE_OPTIONS,
  LeatherDetailPresentationConfig,
  normalizeLeatherDetailPresentation,
} from '@/lib/leatherDetailConfig';

export interface LeatherDetailDesignerProps {
  activeLang: 'en' | 'it';
  activeTab: 'content' | 'design';
  draftEn: Record<string, any>;
  draftIt: Record<string, any>;
  currentFields: Record<string, any>;
  setField: (key: string, value: any) => void;
  fieldErrors?: Record<string, string[]>;
}

export const LeatherDetailDesigner: React.FC<LeatherDetailDesignerProps> = ({
  activeLang,
  activeTab,
  draftEn,
  currentFields,
  setField,
  fieldErrors = {},
}) => {
  const isItalian = activeLang === 'it';

  if (!isItalian && activeTab === 'design') {
    const pres = normalizeLeatherDetailPresentation(draftEn.presentation);
    const setPres = <K extends keyof LeatherDetailPresentationConfig>(
      key: K,
      val: LeatherDetailPresentationConfig[K]
    ) => {
      setField('presentation', { ...pres, [key]: val });
    };

    return (
      <div className="space-y-4 p-4 rounded-xl bg-background border border-theme">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-theme">
          <div>
            <h3 className="text-xs font-semibold text-primary uppercase tracking-wider">
              Leather Detail Layout & Visual Controls
            </h3>
            <p className="text-[11px] text-muted">
              Every control maps directly to the Storefront LeatherDetailShowcase section contract.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setField('presentation', { ...DEFAULT_LEATHER_DETAIL_PRESENTATION })}
            className="inline-flex items-center gap-1.5 text-xs text-amber-400 hover:underline"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to Storefront Defaults
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block text-muted mb-1">Header Alignment</label>
            <select
              aria-label="Leather Detail Section Alignment"
              value={pres.sectionAlign}
              onChange={(e) =>
                setPres('sectionAlign', e.target.value as LeatherDetailPresentationConfig['sectionAlign'])
              }
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
            >
              {LEATHER_DETAIL_ALIGN_OPTIONS.map((a) => (
                <option key={a} value={a}>
                  {a === 'center' ? 'Center' : 'Left'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-muted mb-1">Image / Anatomy Position</label>
            <select
              aria-label="Leather Detail Layout Direction"
              value={pres.layoutDirection}
              onChange={(e) =>
                setPres(
                  'layoutDirection',
                  e.target.value as LeatherDetailPresentationConfig['layoutDirection']
                )
              }
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
            >
              {LEATHER_DETAIL_LAYOUT_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d === 'image-left' ? 'Image Left / Anatomy Right' : 'Anatomy Left / Image Right'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-muted mb-1">Section Vertical Spacing</label>
            <select
              aria-label="Leather Detail Section Padding"
              value={pres.sectionPadding}
              onChange={(e) =>
                setPres(
                  'sectionPadding',
                  e.target.value as LeatherDetailPresentationConfig['sectionPadding']
                )
              }
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
            >
              {LEATHER_DETAIL_PADDING_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-muted mb-1">Section Max Width</label>
            <select
              aria-label="Leather Detail Max Width"
              value={pres.maxWidth}
              onChange={(e) =>
                setPres('maxWidth', e.target.value as LeatherDetailPresentationConfig['maxWidth'])
              }
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
            >
              {LEATHER_DETAIL_MAX_WIDTH_OPTIONS.map((w) => (
                <option key={w} value={w}>
                  {w.toUpperCase()}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-muted mb-1">Feature Card Columns</label>
            <select
              aria-label="Leather Detail Feature Columns"
              value={pres.featureColumns}
              onChange={(e) => {
                const v = e.target.value;
                setPres(
                  'featureColumns',
                  (v === 'auto' ? 'auto' : Number(v)) as LeatherDetailPresentationConfig['featureColumns']
                );
              }}
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
            >
              {LEATHER_DETAIL_FEATURE_COLS_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c === 'auto' ? 'Auto (Match Card Count)' : `${c} ${c === 1 ? 'Column' : 'Columns'}`}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-muted mb-1">Feature Card Surface</label>
            <select
              aria-label="Leather Detail Card Surface"
              value={pres.cardSurface}
              onChange={(e) =>
                setPres('cardSurface', e.target.value as LeatherDetailPresentationConfig['cardSurface'])
              }
              className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
            >
              {LEATHER_DETAIL_SURFACE_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-5 pt-3 border-t border-theme text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={pres.showImageOverlay}
              onChange={(e) => setPres('showImageOverlay', e.target.checked)}
            />
            <span>Show Image Caption Overlay</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={pres.showSpecsPanel}
              onChange={(e) => setPres('showSpecsPanel', e.target.checked)}
            />
            <span>Show Material Anatomy Panel</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={pres.showCardIcons}
              onChange={(e) => setPres('showCardIcons', e.target.checked)}
            />
            <span>Show Feature Card Icons</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={pres.showBorders}
              onChange={(e) => setPres('showBorders', e.target.checked)}
            />
            <span>Show Card & Panel Borders</span>
          </label>
        </div>
      </div>
    );
  }

  const enSpecs: Array<{ label?: string; value?: string }> = Array.isArray(draftEn.specs)
    ? draftEn.specs
    : [];
  const currentSpecs: Array<{ label?: string; value?: string }> = Array.isArray(currentFields.specs)
    ? currentFields.specs
    : [];
  const displaySpecs = isItalian
    ? Array.from(
        { length: Math.max(currentSpecs.length, enSpecs.length) },
        (_, i) => currentSpecs[i] || { label: '', value: '' }
      )
    : currentSpecs;

  const enFeatures: Array<{ title?: string; description?: string; iconName?: string }> =
    Array.isArray(draftEn.features) ? draftEn.features : [];
  const currentFeatures: Array<{ title?: string; description?: string; iconName?: string }> =
    Array.isArray(currentFields.features) ? currentFields.features : [];
  const displayFeatures = isItalian
    ? Array.from(
        { length: Math.max(currentFeatures.length, enFeatures.length) },
        (_, i) => currentFeatures[i] || { title: '', description: '', iconName: 'Sparkles' }
      )
    : currentFeatures;

  const headingErr = getFieldError(fieldErrors, 'draftContent.heading') || getFieldError(fieldErrors, 'heading');
  const grainImageErr =
    getFieldError(fieldErrors, 'draftContent.grainImage') || getFieldError(fieldErrors, 'grainImage');
  const ctaHrefErr = getFieldError(fieldErrors, 'draftContent.ctaHref') || getFieldError(fieldErrors, 'ctaHref');

  return (
    <div className="space-y-4">
      {/* 1. Section Header */}
      <div className="p-3.5 rounded-xl bg-background border border-theme space-y-2.5">
        <div className="text-xs font-semibold text-primary uppercase tracking-wider">
          Section Header
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] text-muted mb-1">Eyebrow</label>
            <input
              type="text"
              placeholder={isItalian ? `Eyebrow (EN: ${draftEn.eyebrow || ''})` : 'e.g. TACTILE EXPERIENCE'}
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
                headingErr ? 'border-rose-500' : 'border-theme'
              }`}
            />
            {headingErr && <p className="text-[11px] text-rose-400 mt-1">{headingErr}</p>}
          </div>
        </div>
        <div>
          <label className="block text-[11px] text-muted mb-1">Subheading</label>
          <input
            type="text"
            placeholder={isItalian ? `Subheading (EN: ${draftEn.subheading || ''})` : 'Optional subheading'}
            value={currentFields.subheading || ''}
            onChange={(e) => setField('subheading', e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
          />
        </div>
        <div>
          <label className="block text-[11px] text-muted mb-1">Body / Description</label>
          <textarea
            placeholder={
              isItalian
                ? `Body (EN: ${draftEn.body || ''})`
                : 'Describe the tactile grain, patina, and leather character...'
            }
            value={currentFields.body || ''}
            onChange={(e) => setField('body', e.target.value)}
            rows={2}
            className="w-full px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
          />
        </div>
      </div>

      {/* 2. Image / Editorial Panel */}
      <div className="p-3.5 rounded-xl bg-background border border-theme space-y-2.5">
        <div className="text-xs font-semibold text-primary uppercase tracking-wider">
          Image & Editorial Overlay
        </div>
        {!isItalian && (
          <div>
            <ImageUploader
              folder="editorial"
              value={currentFields.grainImage || ''}
              onChange={(url: string) => setField('grainImage', url)}
              label="Grain Image"
            />
            {grainImageErr && <p className="text-[11px] text-rose-400 mt-1">{grainImageErr}</p>}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            placeholder={
              isItalian
                ? `Grain Image Alt Text (EN: ${draftEn.grainImageAlt || ''})`
                : 'Grain Image Alt Text'
            }
            value={currentFields.grainImageAlt || ''}
            onChange={(e) => setField('grainImageAlt', e.target.value)}
            className="px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
          />
          <input
            type="text"
            placeholder={
              isItalian
                ? `Image Eyebrow (EN: ${draftEn.imageEyebrow || ''})`
                : 'Image Eyebrow (e.g. AZO-FREE NATURAL LEATHER)'
            }
            value={currentFields.imageEyebrow || ''}
            onChange={(e) => setField('imageEyebrow', e.target.value)}
            className="px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
          />
          <input
            type="text"
            placeholder={
              isItalian
                ? `Image Title (EN: ${draftEn.imageTitle || ''})`
                : 'Image Title (e.g. 100% Top-Grain Sheep Nappa)'
            }
            value={currentFields.imageTitle || ''}
            onChange={(e) => setField('imageTitle', e.target.value)}
            className="px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
          />
          <input
            type="text"
            placeholder={
              isItalian
                ? `Image Caption (EN: ${draftEn.imageCaption || ''})`
                : 'Image Caption (e.g. MACRO 1:1 CAPTURE)'
            }
            value={currentFields.imageCaption || ''}
            onChange={(e) => setField('imageCaption', e.target.value)}
            className="px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
          />
        </div>
      </div>

      {/* 3. Material Anatomy & Specifications */}
      <div className="p-3.5 rounded-xl bg-background border border-theme space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-primary uppercase tracking-wider">
              Material Anatomy & Specifications ({displaySpecs.length}/12)
            </span>
            <p className="text-[11px] text-muted">
              Right-hand anatomy panel title, description, and key/value leather specifications.
            </p>
          </div>
          {!isItalian && (
            <button
              type="button"
              disabled={displaySpecs.length >= 12}
              onClick={() => {
                if (displaySpecs.length >= 12) return;
                setField('specs', [...currentSpecs, { label: '', value: '' }]);
              }}
              className="inline-flex items-center gap-1 text-xs text-amber-400 hover:underline disabled:opacity-40 disabled:no-underline"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Specification
            </button>
          )}
        </div>

        <input
          type="text"
          placeholder={
            isItalian
              ? `Anatomy Heading (EN: ${draftEn.specsTitle || ''})`
              : 'Anatomy Heading (e.g. MATERIAL ANATOMY)'
          }
          value={currentFields.specsTitle || ''}
          onChange={(e) => setField('specsTitle', e.target.value)}
          className="w-full px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
        />
        <textarea
          placeholder={
            isItalian
              ? `Anatomy Description (EN: ${draftEn.specsDescription || ''})`
              : 'Anatomy Description'
          }
          value={currentFields.specsDescription || ''}
          onChange={(e) => setField('specsDescription', e.target.value)}
          rows={2}
          className="w-full px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
        />

        {displaySpecs.length === 0 ? (
          <p className="text-xs text-muted italic py-1">No specifications added yet.</p>
        ) : (
          <div className="space-y-2">
            {displaySpecs.map((spec, idx, arr) => {
              const enRef = enSpecs[idx];
              return (
                <div key={idx} className="p-2.5 rounded-lg bg-surface border border-theme flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="text"
                    placeholder={
                      isItalian && enRef?.label
                        ? `Label (EN: ${enRef.label})`
                        : 'Spec Label (e.g. HIDE SELECTION) *'
                    }
                    value={spec.label || ''}
                    onChange={(e) => {
                      if (isItalian) {
                        setField(
                          'specs',
                          updateLocalizedItem(currentFields.specs, draftEn.specs, idx, {
                            label: e.target.value,
                          })
                        );
                      } else {
                        const next = [...arr];
                        next[idx] = { ...spec, label: e.target.value };
                        setField('specs', next);
                      }
                    }}
                    className="sm:w-1/3 px-2.5 py-1.5 rounded bg-background border border-theme text-xs font-mono"
                  />
                  <input
                    type="text"
                    placeholder={
                      isItalian && enRef?.value
                        ? `Value (EN: ${enRef.value})`
                        : 'Spec Value (e.g. 100% Top-Grain Sheep Nappa) *'
                    }
                    value={spec.value || ''}
                    onChange={(e) => {
                      if (isItalian) {
                        setField(
                          'specs',
                          updateLocalizedItem(currentFields.specs, draftEn.specs, idx, {
                            value: e.target.value,
                          })
                        );
                      } else {
                        const next = [...arr];
                        next[idx] = { ...spec, value: e.target.value };
                        setField('specs', next);
                      }
                    }}
                    className="flex-1 px-2.5 py-1.5 rounded bg-background border border-theme text-xs"
                  />
                  {!isItalian && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => setField('specs', moveArrayItem(arr, idx, -1))}
                        className="p-1 text-muted hover:text-primary disabled:opacity-30"
                        aria-label="Move specification up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === arr.length - 1}
                        onClick={() => setField('specs', moveArrayItem(arr, idx, 1))}
                        className="p-1 text-muted hover:text-primary disabled:opacity-30"
                        aria-label="Move specification down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setField('specs', arr.filter((_, i) => i !== idx))}
                        className="p-1 text-rose-400 hover:text-rose-300"
                        aria-label={`Remove specification ${idx + 1}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Call To Action */}
      <div className="p-3.5 rounded-xl bg-background border border-theme space-y-2.5">
        <div className="text-xs font-semibold text-primary uppercase tracking-wider">Call to Action</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            placeholder={
              isItalian
                ? `CTA Label (EN: ${draftEn.ctaLabel || ''})`
                : 'CTA Label (e.g. EXPLORE FINISHED GARMENTS)'
            }
            value={currentFields.ctaLabel || ''}
            onChange={(e) => setField('ctaLabel', e.target.value)}
            className="px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
          />
          {!isItalian && (
            <div>
              <input
                type="text"
                placeholder="CTA Destination URL (/shop)"
                value={currentFields.ctaHref || ''}
                onChange={(e) => setField('ctaHref', e.target.value)}
                className={`w-full px-3 py-2 rounded-lg bg-surface border text-sm ${
                  ctaHrefErr ? 'border-rose-500' : 'border-theme'
                }`}
              />
              {ctaHrefErr && <p className="text-[11px] text-rose-400 mt-1">{ctaHrefErr}</p>}
            </div>
          )}
        </div>
      </div>

      {/* 5. Bottom Feature Cards */}
      <div className="p-3.5 rounded-xl bg-background border border-theme space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-primary uppercase tracking-wider">
              Bottom Feature Cards ({displayFeatures.length}/8)
            </span>
            <p className="text-[11px] text-muted">
              Highlight cards displayed below the visual showcase (icon, title, and description).
            </p>
          </div>
          {!isItalian && (
            <button
              type="button"
              disabled={displayFeatures.length >= 8}
              onClick={() => {
                if (displayFeatures.length >= 8) return;
                setField('features', [
                  ...currentFeatures,
                  { title: '', description: '', iconName: 'Sparkles' },
                ]);
              }}
              className="inline-flex items-center gap-1 text-xs text-amber-400 hover:underline disabled:opacity-40 disabled:no-underline"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Feature Card
            </button>
          )}
        </div>

        {displayFeatures.length === 0 ? (
          <p className="text-xs text-muted italic py-1">No feature cards added yet.</p>
        ) : (
          <div className="space-y-2.5">
            {displayFeatures.map((feat, idx, arr) => {
              const enRef = enFeatures[idx];
              return (
                <div key={idx} className="p-3 rounded-lg bg-surface border border-theme space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {!isItalian && (
                      <select
                        aria-label={`Feature ${idx + 1} Icon`}
                        value={feat.iconName || 'Sparkles'}
                        onChange={(e) => {
                          const next = [...arr];
                          next[idx] = { ...feat, iconName: e.target.value };
                          setField('features', next);
                        }}
                        className="px-2 py-1.5 rounded bg-background border border-theme text-xs"
                      >
                        {LEATHER_DETAIL_ICON_OPTIONS.map((icon) => (
                          <option key={icon} value={icon}>
                            {icon}
                          </option>
                        ))}
                      </select>
                    )}
                    <input
                      type="text"
                      placeholder={
                        isItalian && enRef?.title
                          ? `Card Title (EN: ${enRef.title})`
                          : 'Card Title (e.g. ORGANIC PATINA) *'
                      }
                      value={feat.title || ''}
                      onChange={(e) => {
                        if (isItalian) {
                          setField(
                            'features',
                            updateLocalizedItem(currentFields.features, draftEn.features, idx, {
                              title: e.target.value,
                            })
                          );
                        } else {
                          const next = [...arr];
                          next[idx] = { ...feat, title: e.target.value };
                          setField('features', next);
                        }
                      }}
                      className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded bg-background border border-theme text-xs"
                    />
                    {!isItalian && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => setField('features', moveArrayItem(arr, idx, -1))}
                          className="p-1 text-muted hover:text-primary disabled:opacity-30"
                          aria-label="Move feature card up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === arr.length - 1}
                          onClick={() => setField('features', moveArrayItem(arr, idx, 1))}
                          className="p-1 text-muted hover:text-primary disabled:opacity-30"
                          aria-label="Move feature card down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setField('features', arr.filter((_, i) => i !== idx))}
                          className="p-1 text-rose-400 hover:text-rose-300"
                          aria-label={`Remove feature card ${idx + 1}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder={
                      isItalian && enRef?.description
                        ? `Card Description (EN: ${enRef.description})`
                        : 'Card Description *'
                    }
                    value={feat.description || ''}
                    onChange={(e) => {
                      if (isItalian) {
                        setField(
                          'features',
                          updateLocalizedItem(currentFields.features, draftEn.features, idx, {
                            description: e.target.value,
                          })
                        );
                      } else {
                        const next = [...arr];
                        next[idx] = { ...feat, description: e.target.value };
                        setField('features', next);
                      }
                    }}
                    className="w-full px-2.5 py-1.5 rounded bg-background border border-theme text-xs"
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
