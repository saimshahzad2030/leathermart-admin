import React from 'react';
import {
  Truck,
  Sparkles,
  ShieldCheck,
  RotateCcw,
  Award,
  Lock,
  Globe,
  CheckCircle2,
  LucideIcon,
} from 'lucide-react';
import {
  normalizeTrustSectionContent,
  TrustIconName,
  TrustPresentationConfig,
} from '@/lib/trustSectionConfig';

const TRUST_ICON_MAP: Record<TrustIconName, LucideIcon> = {
  Truck,
  Sparkles,
  ShieldCheck,
  RotateCcw,
  Award,
  Lock,
  Globe,
  CheckCircle2,
};

const PADDING_CLASS_MAP: Record<TrustPresentationConfig['sectionPadding'], string> = {
  compact: 'py-10 sm:py-12',
  normal: 'py-14 sm:py-16',
  spacious: 'py-20 sm:py-24',
};

const MAX_WIDTH_CLASS_MAP: Record<TrustPresentationConfig['maxWidth'], string> = {
  '5xl': 'max-w-5xl',
  '6xl': 'max-w-6xl',
  '7xl': 'max-w-7xl',
  full: 'max-w-full',
};

const GAP_CLASS_MAP: Record<TrustPresentationConfig['cardGap'], string> = {
  compact: 'gap-4',
  normal: 'gap-6',
  relaxed: 'gap-8',
};

const SURFACE_CLASS_MAP: Record<TrustPresentationConfig['cardSurface'], string> = {
  obsidian: 'bg-[#12100E]',
  glass: 'bg-white/[0.015]',
  elevated: 'bg-[#171513]',
  minimal: 'bg-transparent',
};

const ICON_CONTAINER_SIZE_MAP: Record<TrustPresentationConfig['iconSize'], string> = {
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-12 h-12',
};

const ICON_SVG_SIZE_MAP: Record<TrustPresentationConfig['iconSize'], string> = {
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-6 h-6',
};

const TITLE_VARIANT_CLASS_MAP: Record<TrustPresentationConfig['titleVariant'], string> = {
  'serif-sm': 'font-serif text-sm uppercase tracking-wider text-[#F7F4EE]',
  'serif-md': 'font-serif text-base uppercase tracking-wider text-[#F7F4EE]',
  'serif-lg': 'font-serif text-lg uppercase tracking-wider text-[#F7F4EE]',
  'sans-bold': 'font-sans text-sm font-semibold uppercase tracking-wide text-[#F7F4EE]',
};

const DESC_VARIANT_CLASS_MAP: Record<TrustPresentationConfig['descriptionVariant'], string> = {
  'xs-muted': 'text-xs text-white/60 font-light leading-relaxed',
  'sm-muted': 'text-sm text-white/65 font-light leading-relaxed',
  'xs-primary': 'text-xs text-[#E7DFD5]/90 font-normal leading-relaxed',
};

function getGridColumnClasses(columns: TrustPresentationConfig['columns'], viewport: 'desktop' | 'mobile'): string {
  if (viewport === 'mobile') return 'grid-cols-1';
  switch (columns) {
    case 1:
      return 'grid-cols-1';
    case 2:
      return 'grid-cols-1 sm:grid-cols-2';
    case 3:
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
    case 4:
    default:
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
  }
}

export interface TrustSectionPreviewProps {
  content: Record<string, any>;
  viewport?: 'desktop' | 'mobile';
}

export const TrustSectionPreview: React.FC<TrustSectionPreviewProps> = ({
  content,
  viewport = 'desktop',
}) => {
  const normalized = normalizeTrustSectionContent(content);
  const pres = normalized.presentation!;
  const isSectionCentered = pres.sectionAlign === 'center';
  const isCardCentered = pres.cardAlign === 'center';

  return (
    <section
      data-testid="trust-section-live-preview"
      className={`bg-[#0A0908] text-[#F7F4EE] px-4 sm:px-6 lg:px-8 border border-white/[0.08] rounded-xl overflow-hidden mx-auto transition-all ${
        PADDING_CLASS_MAP[pres.sectionPadding]
      } ${viewport === 'mobile' ? 'max-w-[375px]' : 'w-full'}`}
    >
      <div className={`${MAX_WIDTH_CLASS_MAP[pres.maxWidth]} mx-auto space-y-10 sm:space-y-12`}>
        {/* Quality & Trust Section Header */}
        <div
          className={`space-y-3 ${
            isSectionCentered ? 'text-center max-w-3xl mx-auto' : 'text-left max-w-3xl'
          }`}
        >
          {normalized.eyebrow && (
            <div
              className={`inline-flex items-center space-x-2 text-[#C5A47E] ${
                isSectionCentered ? 'justify-center' : 'justify-start'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#C5A47E]" />
              <span className="text-[10px] uppercase font-mono tracking-[0.3em]">
                {normalized.eyebrow}
              </span>
            </div>
          )}

          {normalized.heading && (
            <h2 className="font-serif text-2xl sm:text-3xl md:text-4xl tracking-wide text-[#F7F4EE]">
              {normalized.heading}
            </h2>
          )}

          {normalized.description && (
            <p
              className={`text-xs sm:text-sm text-[#E7DFD5]/75 font-light leading-relaxed max-w-2xl ${
                isSectionCentered ? 'mx-auto' : ''
              }`}
            >
              {normalized.description}
            </p>
          )}
        </div>

        {/* Dynamic Trust Cards Grid */}
        {normalized.perks.length === 0 ? (
          <div className="p-6 text-center text-xs text-white/40 border border-dashed border-white/10 rounded-lg">
            No trust cards added yet. Add a card to preview it here.
          </div>
        ) : (
          <div
            className={`grid ${getGridColumnClasses(pres.columns, viewport)} ${GAP_CLASS_MAP[pres.cardGap]}`}
          >
            {normalized.perks.map((item, idx) => {
              const IconComponent = TRUST_ICON_MAP[item.iconName || 'ShieldCheck'] || ShieldCheck;
              return (
                <div
                  key={item.id || idx}
                  data-testid={`trust-preview-card-${idx}`}
                  className={`flex flex-col space-y-3 p-6 ${SURFACE_CLASS_MAP[pres.cardSurface]} ${
                    pres.showBorders
                      ? 'border border-white/[0.08] hover:border-white/[0.2]'
                      : 'border border-transparent'
                  } ${isCardCentered ? 'items-center text-center' : 'items-start text-left'} transition-all`}
                >
                  {pres.showIcons && (
                    <div
                      className={`${ICON_CONTAINER_SIZE_MAP[pres.iconSize]} rounded-full bg-white/[0.04] border border-[#C5A47E]/30 flex items-center justify-center text-[#C5A47E] shrink-0`}
                    >
                      <IconComponent className={ICON_SVG_SIZE_MAP[pres.iconSize]} />
                    </div>
                  )}

                  <h3 className={TITLE_VARIANT_CLASS_MAP[pres.titleVariant]}>
                    {item.title || 'Untitled Card'}
                  </h3>

                  <p className={DESC_VARIANT_CLASS_MAP[pres.descriptionVariant]}>
                    {item.description || 'Card description preview.'}
                  </p>

                  {pres.showFooters && item.subtext && (
                    <span className="text-[10px] uppercase font-mono tracking-widest text-[#C5A47E] pt-2 mt-auto">
                      {item.subtext}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
