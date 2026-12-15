import React from 'react';
import { ArrowRight } from 'lucide-react';
import {
  CraftsmanshipPresentationConfig,
  normalizeCraftsmanshipContent,
} from '@/lib/craftsmanshipConfig';

const PADDING_CLASS_MAP: Record<CraftsmanshipPresentationConfig['sectionPadding'], string> = {
  compact: 'py-10 sm:py-12',
  normal: 'py-14 sm:py-16',
  spacious: 'py-20 sm:py-24',
};

const MAX_WIDTH_CLASS_MAP: Record<CraftsmanshipPresentationConfig['maxWidth'], string> = {
  '5xl': 'max-w-5xl',
  '6xl': 'max-w-6xl',
  '7xl': 'max-w-7xl',
  full: 'max-w-full',
};

const GAP_CLASS_MAP: Record<CraftsmanshipPresentationConfig['cardGap'], string> = {
  compact: 'gap-4',
  normal: 'gap-6',
  relaxed: 'gap-8',
};

const SURFACE_CLASS_MAP: Record<CraftsmanshipPresentationConfig['cardSurface'], string> = {
  obsidian: 'bg-[#161412]',
  glass: 'bg-white/[0.015]',
  elevated: 'bg-[#1B1815]',
  minimal: 'bg-transparent',
};

const TITLE_CLASS_MAP: Record<CraftsmanshipPresentationConfig['titleVariant'], string> = {
  'serif-sm': 'font-serif text-base tracking-wide uppercase text-[#F7F4EE]',
  'serif-md': 'font-serif text-lg tracking-wide uppercase text-[#F7F4EE]',
  'serif-lg': 'font-serif text-xl tracking-wide uppercase text-[#F7F4EE]',
};

const DESC_CLASS_MAP: Record<CraftsmanshipPresentationConfig['descriptionVariant'], string> = {
  'xs-muted': 'text-xs text-white/60 font-light leading-relaxed',
  'sm-muted': 'text-sm text-white/65 font-light leading-relaxed',
  'xs-primary': 'text-xs text-[#E7DFD5]/90 font-normal leading-relaxed',
};

const CALLOUT_CLASS_MAP: Record<CraftsmanshipPresentationConfig['calloutVariant'], string> = {
  gradient: 'bg-gradient-to-r from-[#171513] via-[#1E1916] to-[#171513] border border-white/[0.08]',
  solid: 'bg-[#161412] border border-white/[0.08]',
  minimal: 'bg-transparent border border-white/[0.06]',
};

function getGridColsClass(
  columns: CraftsmanshipPresentationConfig['columns'],
  itemCount: number,
  viewport: 'desktop' | 'mobile'
): string {
  if (viewport === 'mobile') return 'grid-cols-1';
  const effectiveCols = itemCount > 0 ? Math.min(columns, itemCount) : columns;
  if (effectiveCols <= 1) return 'grid-cols-1 max-w-xl';
  if (effectiveCols === 2) return 'grid-cols-1 md:grid-cols-2';
  if (effectiveCols === 3) return 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';
  return 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4';
}

export interface CraftsmanshipPreviewProps {
  content: Record<string, any>;
  viewport?: 'desktop' | 'mobile';
  fallbackTitle?: string;
}

export const CraftsmanshipPreview: React.FC<CraftsmanshipPreviewProps> = ({
  content,
  viewport = 'desktop',
  fallbackTitle = '',
}) => {
  const normalized = normalizeCraftsmanshipContent(content);
  const pres = normalized.presentation;
  const isSectionCentered = pres.sectionAlign === 'center';
  const isCardCentered = pres.cardAlign === 'center';
  const hasCalloutText = Boolean(normalized.calloutHeading || normalized.calloutDesc);

  return (
    <section
      data-testid="landing-preview-craftsmanship"
      className={`bg-[#11100F] text-[#F7F4EE] px-4 sm:px-6 lg:px-8 border border-white/[0.08] rounded-xl overflow-hidden mx-auto transition-all ${
        PADDING_CLASS_MAP[pres.sectionPadding]
      } ${viewport === 'mobile' ? 'max-w-[375px]' : 'w-full'}`}
    >
      <div className={`${MAX_WIDTH_CLASS_MAP[pres.maxWidth]} mx-auto space-y-12`}>
        {/* Section Header */}
        <div className={`max-w-3xl space-y-3 ${isSectionCentered ? 'mx-auto text-center' : 'text-left'}`}>
          {normalized.eyebrow && (
            <div className={`inline-flex items-center space-x-2 text-[#C5A47E] ${isSectionCentered ? 'justify-center' : ''}`}>
              <span className="w-1.5 h-1.5 rounded-full bg-[#C5A47E]" />
              <span className="text-[10px] uppercase font-mono tracking-[0.3em]">{normalized.eyebrow}</span>
            </div>
          )}
          <h2 className="font-serif text-2xl sm:text-3xl md:text-4xl tracking-wide uppercase leading-tight">
            {normalized.heading || fallbackTitle || 'Craftsmanship & Heritage'}
          </h2>
          {normalized.body && (
            <p className={`text-xs sm:text-sm text-white/60 font-light max-w-xl ${isSectionCentered ? 'mx-auto' : ''}`}>
              {normalized.body}
            </p>
          )}
        </div>

        {/* Pillars Grid */}
        {normalized.pillars.length === 0 ? (
          <div className="p-6 text-center text-xs text-white/40 border border-dashed border-white/10 rounded-lg">
            No craftsmanship pillars added yet. Add a pillar to preview it here.
          </div>
        ) : (
          <div
            className={`grid ${getGridColsClass(pres.columns, normalized.pillars.length, viewport)} ${
              GAP_CLASS_MAP[pres.cardGap]
            }`}
          >
            {normalized.pillars.map((pillar, idx) => (
              <div
                key={idx}
                data-testid={`craftsmanship-preview-pillar-${idx}`}
                className={`relative p-7 ${SURFACE_CLASS_MAP[pres.cardSurface]} ${
                  pres.showBorders
                    ? 'border border-white/[0.06] hover:border-[#C5A47E]/40'
                    : 'border border-transparent'
                } transition-all flex flex-col justify-between space-y-6 ${
                  isCardCentered ? 'text-center items-center' : 'text-left'
                }`}
              >
                <div className="space-y-3">
                  {pres.showNumbers && pillar.number && (
                    <span className="block font-serif text-3xl text-[#C5A47E] font-light">{pillar.number}</span>
                  )}
                  <h3 className={TITLE_CLASS_MAP[pres.titleVariant]}>
                    {pillar.title || 'Untitled Pillar'}
                  </h3>
                  <p className={DESC_CLASS_MAP[pres.descriptionVariant]}>
                    {pillar.description || ''}
                  </p>
                </div>

                {pres.showDetail && pillar.detail && (
                  <div className="pt-3 border-t border-white/[0.05] text-[11px] text-[#C5A47E]/80 font-mono tracking-wider w-full">
                    {pillar.detail}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Bottom Editorial CTA Banner */}
        {pres.showCallout && (hasCalloutText || normalized.ctaLabel) && (
          hasCalloutText ? (
            <div
              data-testid="craftsmanship-preview-callout"
              className={`flex flex-col sm:flex-row items-center justify-between gap-6 p-7 ${
                CALLOUT_CLASS_MAP[pres.calloutVariant]
              }`}
            >
              <div className="space-y-1 text-center sm:text-left">
                {normalized.calloutHeading && (
                  <h4 className="font-serif text-base sm:text-lg tracking-wide uppercase text-white">
                    {normalized.calloutHeading}
                  </h4>
                )}
                {normalized.calloutDesc && (
                  <p className="text-xs text-white/50 font-light">{normalized.calloutDesc}</p>
                )}
              </div>
              {normalized.ctaLabel && (
                <span className="inline-flex items-center space-x-2 bg-[#C5A47E] text-[#0D0C0B] px-5 py-2.5 text-xs font-medium uppercase tracking-[0.2em] shrink-0">
                  <span>{normalized.ctaLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              )}
            </div>
          ) : (
            <div className="pt-1 text-left">
              <span className="inline-flex items-center space-x-2 bg-[#C5A47E] text-[#0D0C0B] px-5 py-2.5 text-xs font-medium uppercase tracking-[0.2em]">
                <span>{normalized.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          )
        )}
      </div>
    </section>
  );
};
