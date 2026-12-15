import React from 'react';
import { ArrowDown, ArrowRight, ArrowUpRight, ImageIcon } from 'lucide-react';
import { LandingSectionType } from '@/lib/api/landingPage';
import { TrustSectionPreview } from './TrustSectionPreview';
import { CraftsmanshipPreview } from './CraftsmanshipPreview';
import { LeatherDetailPreview } from './LeatherDetailPreview';

export interface LandingSectionPreviewProps {
  sectionType: LandingSectionType;
  content: Record<string, any>;
  viewport?: 'desktop' | 'mobile';
  fallbackTitle?: string;
}

const PlaceholderMediaBox: React.FC<{ label: string; className?: string }> = ({ label, className = '' }) => (
  <div
    data-testid="preview-image-placeholder"
    className={`flex flex-col items-center justify-center gap-1.5 bg-[#161412] border border-dashed border-[#C5A47E]/30 text-white/45 p-4 text-center ${className}`}
  >
    <ImageIcon className="w-5 h-5 text-[#C5A47E]/60" />
    <span className="text-[10px] font-mono uppercase tracking-widest">Placeholder Image — {label}</span>
  </div>
);

export const LandingSectionPreview: React.FC<LandingSectionPreviewProps> = ({
  sectionType,
  content,
  viewport = 'desktop',
  fallbackTitle = '',
}) => {
  if (sectionType === 'trust_section') {
    return <TrustSectionPreview content={content} viewport={viewport} />;
  }

  if (sectionType === 'craftsmanship') {
    return <CraftsmanshipPreview content={content} viewport={viewport} fallbackTitle={fallbackTitle} />;
  }

  if (sectionType === 'leather_detail_showcase') {
    return <LeatherDetailPreview content={content} viewport={viewport} fallbackTitle={fallbackTitle} />;
  }

  const isMobile = viewport === 'mobile';
  const frameClass = `rounded-xl overflow-hidden border border-white/[0.08] mx-auto transition-all ${
    isMobile ? 'max-w-[375px]' : 'w-full'
  }`;

  if (sectionType === 'hero') {
    const bgImage = content.backgroundImage || '';
    const features: string[] = Array.isArray(content.features)
      ? content.features.filter((f) => typeof f === 'string' && f.trim().length > 0)
      : [];

    return (
      <section
        data-testid="landing-preview-hero"
        className={`${frameClass} relative bg-[#0D0C0B] text-[#F7F4EE] ${
          isMobile ? 'min-h-[380px] py-10 px-4' : 'min-h-[420px] py-14 px-8'
        } flex flex-col items-center justify-center text-center`}
      >
        {bgImage ? (
          <div className="absolute inset-0 z-0">
            <img
              src={bgImage}
              alt={content.backgroundImageAlt || content.title || fallbackTitle || 'Hero background'}
              className="w-full h-full object-cover object-center brightness-[0.65] contrast-[1.05]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D0C0B] via-[#0D0C0B]/45 to-[#0D0C0B]/70" />
          </div>
        ) : (
          <PlaceholderMediaBox
            label="Hero Background"
            className="absolute inset-0 z-0 rounded-none border-0 opacity-40"
          />
        )}

        <div className="relative z-10 max-w-3xl mx-auto flex flex-col items-center space-y-4">
          {content.eyebrow && (
            <div className="inline-flex items-center space-x-2 bg-black/40 backdrop-blur-md px-3.5 py-1 border border-white/[0.1]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C5A47E]" />
              <span className="text-[10px] font-mono uppercase tracking-[0.28em] text-[#E7DFD5]">
                {content.eyebrow}
              </span>
            </div>
          )}

          <h2
            className={`font-serif uppercase font-light tracking-[0.03em] leading-[1.12] text-[#F7F4EE] ${
              isMobile ? 'text-2xl' : 'text-4xl'
            }`}
          >
            {content.title || fallbackTitle || 'Hero Headline'}
          </h2>

          {content.subtitle && (
            <p className="text-xs sm:text-sm text-[#E7DFD5]/80 font-light max-w-xl leading-relaxed">
              {content.subtitle}
            </p>
          )}

          {(content.primaryCtaLabel || content.secondaryCtaLabel) && (
            <div
              className={`pt-2 flex ${isMobile ? 'flex-col w-full' : 'flex-row'} items-center justify-center gap-3`}
            >
              {content.primaryCtaLabel && (
                <span className="inline-flex items-center justify-center gap-2 bg-[#C5A47E] text-[#0D0C0B] px-6 py-3 text-[11px] uppercase font-medium tracking-[0.22em]">
                  <span>{content.primaryCtaLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              )}
              {content.secondaryCtaLabel && (
                <span className="inline-flex items-center justify-center gap-2 border border-white/25 text-[#F7F4EE] px-6 py-3 text-[11px] uppercase font-medium tracking-[0.22em]">
                  <span>{content.secondaryCtaLabel}</span>
                </span>
              )}
            </div>
          )}

          {features.length > 0 && (
            <div className="pt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[10px] uppercase font-mono tracking-[0.22em] text-white/55">
              {features.map((feat, i) => (
                <React.Fragment key={i}>
                  <span>{feat}</span>
                  {i < features.length - 1 && <span>•</span>}
                </React.Fragment>
              ))}
            </div>
          )}
        </div>

        <div className="relative z-10 mt-6 flex flex-col items-center gap-1 text-white/40">
          <ArrowDown className="w-3.5 h-3.5" />
        </div>
      </section>
    );
  }

  if (sectionType === 'editorial_story') {
    const mainImage = content.mainImage || content.primaryImage || '';
    const detailImage = content.detailImage || content.secondaryImage || '';
    const body1 = content.body1 ?? content.body ?? '';
    const body2 = content.body2 || '';

    return (
      <section
        data-testid="landing-preview-editorial_story"
        className={`${frameClass} bg-[#0D0C0B] text-[#F7F4EE] ${isMobile ? 'py-8 px-4' : 'py-12 px-6'}`}
      >
        <div className={`grid ${isMobile ? 'grid-cols-1 gap-6' : 'grid-cols-12 gap-8 items-center'}`}>
          <div className={isMobile ? 'relative' : 'col-span-6 relative'}>
            <div className="relative aspect-[3/4] max-h-[360px] w-full bg-[#1A1816] border border-white/[0.08] overflow-hidden">
              {mainImage ? (
                <img
                  src={mainImage}
                  alt={content.primaryImageAlt || content.heading || 'Editorial main'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <PlaceholderMediaBox label="Main Image" className="w-full h-full border-0" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0D0C0B]/80 via-transparent to-transparent" />
              {content.caption && (
                <div className="absolute bottom-3 left-3 right-3 text-[10px] font-mono uppercase tracking-widest text-white/75">
                  {content.caption}
                </div>
              )}
            </div>

            {!isMobile && (
              <div className="absolute -bottom-4 -right-2 w-28 h-36 bg-[#141210] border-2 border-[#0D0C0B] shadow-xl overflow-hidden">
                {detailImage ? (
                  <img
                    src={detailImage}
                    alt={content.secondaryImageAlt || content.macroDetail || 'Editorial detail'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <PlaceholderMediaBox label="Detail" className="w-full h-full border-0 p-1" />
                )}
                {content.macroDetail && (
                  <div className="absolute bottom-1 left-1 right-1 text-[8px] font-mono uppercase tracking-wider text-[#C5A47E] bg-black/70 px-1 py-0.5 truncate">
                    {content.macroDetail}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className={isMobile ? 'space-y-4' : 'col-span-6 space-y-4'}>
            {content.eyebrow && (
              <div className="inline-flex items-center space-x-2 text-[#C5A47E]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#C5A47E]" />
                <span className="text-[10px] uppercase font-mono tracking-[0.28em]">{content.eyebrow}</span>
              </div>
            )}
            <h3 className={`font-serif uppercase tracking-wide leading-tight ${isMobile ? 'text-2xl' : 'text-3xl'}`}>
              {content.heading || fallbackTitle || 'Editorial Heading'}
            </h3>
            {content.subheading && (
              <p className="text-xs uppercase font-mono tracking-[0.2em] text-[#C5A47E]/90">
                {content.subheading}
              </p>
            )}
            {content.quote && (
              <blockquote className="border-l-2 border-[#C5A47E] pl-4 py-1 font-serif text-base text-white/90 italic">
                &ldquo;{content.quote}&rdquo;
              </blockquote>
            )}
            {body1 && <p className="text-xs text-white/65 font-light leading-relaxed">{body1}</p>}
            {body2 && <p className="text-xs text-white/65 font-light leading-relaxed">{body2}</p>}
            {content.ctaLabel && (
              <span className="inline-flex items-center space-x-2 border border-[#C5A47E] text-[#C5A47E] px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.22em]">
                <span>{content.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            )}
          </div>
        </div>
      </section>
    );
  }

  if (sectionType === 'signature_banner') {
    const bannerImage = content.image || '';

    return (
      <section
        data-testid="landing-preview-signature_banner"
        className={`${frameClass} relative bg-[#0D0C0B] text-[#F7F4EE] ${
          isMobile ? 'py-10 px-4' : 'py-14 px-8'
        }`}
      >
        {bannerImage ? (
          <div className="absolute inset-0 z-0">
            <img
              src={bannerImage}
              alt={content.imageAlt || content.heading || 'Signature banner'}
              className="w-full h-full object-cover object-center brightness-[0.55] contrast-[1.08]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0D0C0B]/90 via-[#0D0C0B]/60 to-transparent" />
          </div>
        ) : (
          <PlaceholderMediaBox
            label="Signature Banner"
            className="absolute inset-0 z-0 rounded-none border-0 opacity-40"
          />
        )}

        <div className="relative z-10 max-w-xl space-y-4 text-left">
          {content.eyebrow && (
            <div className="inline-flex items-center space-x-2 text-[#C5A47E]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C5A47E]" />
              <span className="text-[10px] uppercase font-mono tracking-[0.28em]">{content.eyebrow}</span>
            </div>
          )}
          <h3 className={`font-serif uppercase tracking-wide leading-tight text-white ${isMobile ? 'text-2xl' : 'text-4xl'}`}>
            {content.heading || fallbackTitle || 'Signature Collection'}
          </h3>
          {content.body && <p className="text-xs sm:text-sm text-white/80 font-light leading-relaxed">{content.body}</p>}
          {content.ctaLabel && (
            <div className="pt-1">
              <span className="inline-flex items-center space-x-2 bg-[#C5A47E] text-[#0D0C0B] px-6 py-3 text-[11px] uppercase font-medium tracking-[0.22em]">
                <span>{content.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          )}
        </div>
      </section>
    );
  }

  // social_editorial
  const looks: Array<{ image?: string; alt?: string; caption?: string; instagramUrl?: string }> = Array.isArray(
    content.looks
  )
    ? content.looks
    : [];

  return (
    <section
      data-testid="landing-preview-social_editorial"
      className={`${frameClass} bg-[#0A0908] text-[#F7F4EE] ${isMobile ? 'py-8 px-4' : 'py-12 px-6'} space-y-6`}
    >
      <div className={`flex ${isMobile ? 'flex-col items-start gap-2' : 'flex-row items-end justify-between gap-4'}`}>
        <div className="space-y-1 text-left">
          {content.eyebrow && (
            <span className="text-[10px] uppercase font-mono tracking-[0.28em] text-[#C5A47E] block">
              {content.eyebrow}
            </span>
          )}
          <h3 className={`font-serif uppercase tracking-wide ${isMobile ? 'text-2xl' : 'text-3xl'}`}>
            {content.heading || fallbackTitle || 'Digital Lookbook'}
          </h3>
        </div>
        {content.handle && (
          <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#C5A47E] inline-flex items-center gap-1.5">
            <span>{content.handle}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        )}
      </div>

      {looks.length === 0 ? (
        <div className="p-6 text-center text-xs text-white/40 border border-dashed border-white/10 rounded-lg">
          No social looks added yet.
        </div>
      ) : (
        <div className={`grid gap-3 ${isMobile ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'}`}>
          {looks.map((look, idx) => (
            <div
              key={idx}
              data-testid={`social-preview-look-${idx}`}
              className="relative aspect-square overflow-hidden bg-[#161412] border border-white/[0.08]"
            >
              {look.image ? (
                <img
                  src={look.image}
                  alt={look.alt || look.caption || `Look ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <PlaceholderMediaBox label={`Look ${idx + 1}`} className="w-full h-full border-0 p-2" />
              )}
              {look.caption && (
                <div className="absolute inset-x-0 bottom-0 bg-black/70 p-2 text-[10px] text-white/85 line-clamp-2 text-left">
                  {look.caption}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
