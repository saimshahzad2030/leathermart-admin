import React from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Feather,
  Globe,
  ImageIcon,
  Layers,
  Lock,
  RotateCcw,
  Shield,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import {
  LeatherDetailCardSurface,
  LeatherDetailFeatureColumns,
  LeatherDetailMaxWidth,
  LeatherDetailPadding,
  normalizeLeatherDetailContent,
} from '@/lib/leatherDetailConfig';

export interface LeatherDetailPreviewProps {
  content: Record<string, any>;
  viewport?: 'desktop' | 'mobile';
  fallbackTitle?: string;
}

const FEATURE_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  sparkles: Sparkles,
  feather: Feather,
  shield: Shield,
  shieldcheck: ShieldCheck,
  layers: Layers,
  award: Award,
  checkcircle2: CheckCircle2,
  lock: Lock,
  globe: Globe,
  truck: Truck,
  rotateccw: RotateCcw,
};

const PADDING_CLASS_MAP: Record<LeatherDetailPadding, string> = {
  compact: 'py-8 px-4',
  normal: 'py-12 px-6',
  spacious: 'py-16 px-6',
};

const MAX_WIDTH_CLASS_MAP: Record<LeatherDetailMaxWidth, string> = {
  '5xl': 'max-w-5xl',
  '6xl': 'max-w-6xl',
  '7xl': 'max-w-7xl',
  full: 'max-w-full',
};

const SURFACE_CLASS_MAP: Record<LeatherDetailCardSurface, string> = {
  obsidian: 'bg-[#141210]',
  glass: 'bg-white/[0.02]',
  elevated: 'bg-[#1A1714]',
  minimal: 'bg-transparent',
};

function getFeatureColsClass(
  setting: LeatherDetailFeatureColumns,
  count: number,
  isMobile: boolean
): string {
  if (isMobile) return 'grid-cols-1';
  if (setting === 1) return 'grid-cols-1 max-w-sm mx-auto';
  if (setting === 2) return 'grid-cols-1 sm:grid-cols-2 max-w-2xl mx-auto';
  if (setting === 3) return 'grid-cols-1 sm:grid-cols-3';
  if (setting === 4) return 'grid-cols-2 md:grid-cols-4';
  if (count === 1) return 'grid-cols-1 max-w-sm mx-auto';
  if (count === 2) return 'grid-cols-1 sm:grid-cols-2 max-w-2xl mx-auto';
  if (count === 3) return 'grid-cols-1 sm:grid-cols-3';
  return 'grid-cols-2 md:grid-cols-4';
}

export const LeatherDetailPreview: React.FC<LeatherDetailPreviewProps> = ({
  content,
  viewport = 'desktop',
  fallbackTitle = '',
}) => {
  const normalized = normalizeLeatherDetailContent(content);
  const pres = normalized.presentation;
  const isMobile = viewport === 'mobile';
  const isSectionLeft = pres.sectionAlign === 'left';
  const isImageRight = pres.layoutDirection === 'image-right';

  const specs = normalized.specs.filter((s) => s.label.trim() || s.value.trim());
  const features = normalized.features.filter((f) => f.title.trim() || f.description.trim());
  const hasSpecsPanel =
    pres.showSpecsPanel &&
    Boolean(normalized.specsTitle?.trim() || normalized.specsDescription?.trim() || specs.length > 0);
  const description = normalized.body?.trim() || normalized.subheading?.trim() || '';

  return (
    <section
      data-testid="landing-preview-leather_detail_showcase"
      className={`rounded-xl overflow-hidden border border-white/[0.08] mx-auto transition-all bg-[#0A0908] text-[#F7F4EE] ${
        isMobile ? 'max-w-[375px] py-8 px-4' : PADDING_CLASS_MAP[pres.sectionPadding]
      }`}
    >
      <div className={`${MAX_WIDTH_CLASS_MAP[pres.maxWidth]} mx-auto space-y-10`}>
        {/* Section Header */}
        <div
          className={`max-w-3xl space-y-2.5 ${
            isSectionLeft ? 'text-left' : 'text-center mx-auto'
          }`}
        >
          {normalized.eyebrow && (
            <span className="block text-[10px] uppercase font-mono tracking-[0.3em] text-[#C5A47E]">
              {normalized.eyebrow}
            </span>
          )}
          <h2
            className={`font-serif tracking-wide uppercase leading-tight ${
              isMobile ? 'text-2xl' : 'text-3xl sm:text-4xl'
            }`}
          >
            {normalized.heading || fallbackTitle || 'Leather Detail Showcase'}
          </h2>
          {description && (
            <p className="text-xs sm:text-sm text-white/60 font-light leading-relaxed">
              {description}
            </p>
          )}
        </div>

        {/* Main Image + Material Anatomy Split */}
        <div
          className={
            !isMobile && hasSpecsPanel
              ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch'
              : 'space-y-6'
          }
        >
          <div
            className={`${
              !isMobile && hasSpecsPanel
                ? `lg:col-span-8 ${isImageRight ? 'lg:order-2' : 'lg:order-1'}`
                : ''
            } relative aspect-[16/10] overflow-hidden bg-[#161412] ${
              pres.showBorders ? 'border border-white/[0.08]' : 'border border-transparent'
            }`}
          >
            {normalized.grainImage ? (
              <img
                src={normalized.grainImage}
                alt={normalized.grainImageAlt || normalized.heading || 'Leather detail'}
                className="w-full h-full object-cover"
              />
            ) : (
              <div
                data-testid="preview-image-placeholder"
                className="w-full h-full flex flex-col items-center justify-center gap-1.5 border border-dashed border-[#C5A47E]/30 text-white/45 p-4 text-center"
              >
                <ImageIcon className="w-5 h-5 text-[#C5A47E]/60" />
                <span className="text-[10px] font-mono uppercase tracking-widest">
                  Placeholder Image — Grain Image
                </span>
              </div>
            )}
            {pres.showImageOverlay &&
              (normalized.imageEyebrow || normalized.imageTitle || normalized.imageCaption) && (
                <>
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A0908] via-transparent to-transparent opacity-80" />
                  <div className="absolute bottom-4 left-4 right-4 flex flex-col sm:flex-row justify-between sm:items-end gap-2">
                    {(normalized.imageEyebrow || normalized.imageTitle) && (
                      <div className="space-y-0.5">
                        {normalized.imageEyebrow && (
                          <span className="text-[10px] font-mono uppercase tracking-widest text-[#C5A47E]">
                            {normalized.imageEyebrow}
                          </span>
                        )}
                        {normalized.imageTitle && (
                          <p className="font-serif text-base sm:text-xl text-white">
                            {normalized.imageTitle}
                          </p>
                        )}
                      </div>
                    )}
                    {normalized.imageCaption && (
                      <span className="text-[10px] font-mono text-white/55 uppercase tracking-widest">
                        {normalized.imageCaption}
                      </span>
                    )}
                  </div>
                </>
              )}
          </div>

          {hasSpecsPanel && (
            <div
              data-testid="leather-preview-specs-panel"
              className={`${
                !isMobile ? `lg:col-span-4 ${isImageRight ? 'lg:order-1' : 'lg:order-2'}` : ''
              } flex flex-col justify-between p-6 bg-[#141210] ${
                pres.showBorders ? 'border border-white/[0.08]' : 'border border-transparent'
              } space-y-5`}
            >
              {(normalized.specsTitle || normalized.specsDescription) && (
                <div className="space-y-2.5">
                  {normalized.specsTitle && (
                    <div className="flex items-center space-x-2 text-[#C5A47E]">
                      <Layers className="w-4 h-4 shrink-0" />
                      <h3 className="text-xs uppercase font-mono tracking-[0.22em]">
                        {normalized.specsTitle}
                      </h3>
                    </div>
                  )}
                  {normalized.specsDescription && (
                    <p className="text-xs text-white/60 font-light leading-relaxed">
                      {normalized.specsDescription}
                    </p>
                  )}
                </div>
              )}

              {specs.length > 0 && (
                <div className="space-y-3 border-t border-b border-white/[0.08] py-4">
                  {specs.map((spec, idx) => (
                    <div
                      key={idx}
                      data-testid={`leather-preview-spec-${idx}`}
                      className="space-y-0.5"
                    >
                      {spec.label && (
                        <span className="text-[10px] uppercase font-mono tracking-widest text-[#C5A47E]/80 block">
                          {spec.label}
                        </span>
                      )}
                      {spec.value && (
                        <p className="text-xs text-[#F7F4EE] font-medium tracking-wide">
                          {spec.value}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {normalized.ctaLabel && (
                <span className="inline-flex items-center justify-between gap-3 text-xs font-mono uppercase tracking-[0.2em] text-[#C5A47E]">
                  <span>{normalized.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </span>
              )}
            </div>
          )}
        </div>

        {!hasSpecsPanel && normalized.ctaLabel && (
          <div className="flex justify-center">
            <span className="inline-flex items-center gap-3 text-xs font-mono uppercase tracking-[0.2em] text-[#C5A47E]">
              <span>{normalized.ctaLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </span>
          </div>
        )}

        {/* Bottom Feature Cards */}
        {features.length > 0 && (
          <div
            className={`grid ${getFeatureColsClass(pres.featureColumns, features.length, isMobile)} gap-4 text-center`}
          >
            {features.map((feat, idx) => {
              const Icon =
                feat.iconName && FEATURE_ICON_MAP[feat.iconName.toLowerCase()]
                  ? FEATURE_ICON_MAP[feat.iconName.toLowerCase()]
                  : null;
              return (
                <div
                  key={idx}
                  data-testid={`leather-preview-feature-${idx}`}
                  className={`p-4 ${SURFACE_CLASS_MAP[pres.cardSurface]} ${
                    pres.showBorders ? 'border border-white/[0.05]' : 'border border-transparent'
                  } space-y-2`}
                >
                  {pres.showCardIcons && Icon && <Icon className="w-5 h-5 text-[#C5A47E] mx-auto" />}
                  {feat.title && (
                    <h4 className="font-serif text-sm uppercase tracking-wide">{feat.title}</h4>
                  )}
                  {feat.description && (
                    <p className="text-[11px] text-white/50 font-light">{feat.description}</p>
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
