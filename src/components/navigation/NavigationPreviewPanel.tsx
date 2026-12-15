import React from 'react';
import { ArrowRight, ExternalLink, FolderTree, ImageIcon, Layers } from 'lucide-react';
import { NavigationMenuRecord } from '@/lib/api/navigation';

interface NavigationPreviewPanelProps {
  menu: NavigationMenuRecord;
  allMenus?: NavigationMenuRecord[];
}

export const NavigationPreviewPanel: React.FC<NavigationPreviewPanelProps> = ({
  menu,
  allMenus = [],
}) => {
  const sections = (menu.sections || []).filter((s) => s.isActive);
  const features = (menu.features || []).filter((f) => f.isActive);
  const payload = (menu.payload && typeof menu.payload === 'object' ? menu.payload : {}) as Record<
    string,
    any
  >;
  const menuHref = typeof payload.href === 'string' && payload.href ? payload.href : `/${menu.department}`;
  const footerIdentity =
    payload.footerIdentity && typeof payload.footerIdentity === 'object'
      ? payload.footerIdentity
      : { brand: 'AuraAdorn', departmentLabel: menu.name };
  const bottomCta =
    payload.bottomCta && typeof payload.bottomCta === 'object' ? payload.bottomCta : null;

  return (
    <div
      data-testid="navigation-mega-menu-preview"
      className="rounded-xl border border-white/[0.08] bg-[#11100F] text-[#F7F4EE] p-6 space-y-5"
    >
      {/* Top-Level Navbar Strip */}
      {allMenus.length > 0 && (
        <div className="flex flex-wrap items-center gap-4 border-b border-white/[0.08] pb-3">
          {allMenus
            .filter((m) => m.isActive)
            .map((m) => {
              const isSelected = m.id === menu.id;
              return (
                <span
                  key={m.id}
                  className={`text-[11px] font-mono uppercase tracking-[0.2em] pb-1 border-b-2 transition-colors ${
                    isSelected
                      ? 'text-[#C5A47E] border-[#C5A47E]'
                      : 'text-white/60 border-transparent'
                  }`}
                >
                  {m.name}
                </span>
              );
            })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-[0.25em] text-[#C5A47E]">
            Mega-Menu Preview · {menuHref}
          </span>
          <h3 className="font-serif text-lg uppercase tracking-wide">{menu.name}</h3>
        </div>
        <span className="text-[11px] font-mono text-white/50">
          {sections.length} Active Group{sections.length === 1 ? '' : 's'} · {features.length} Feature
          {features.length === 1 ? '' : 's'}
        </span>
      </div>

      {sections.length === 0 && features.length === 0 ? (
        <p className="text-xs text-white/50 italic">
          No active groups or promotional features configured for this menu yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div
            className={`${features.length > 0 ? 'lg:col-span-8' : 'lg:col-span-12'} grid grid-cols-1 ${
              sections.length >= 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-1'
            } gap-6`}
          >
            {sections.map((section) => {
              const items = (section.items || []).filter((i) => i.isActive);
              return (
                <div key={section.id} className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-1.5">
                    <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C5A47E]">
                      {section.name}
                    </span>
                    {section.slug && (
                      <span className="text-[10px] font-mono text-white/40">{section.slug}</span>
                    )}
                  </div>
                  {items.length === 0 ? (
                    <p className="text-[11px] text-white/40 italic">No active items</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {items.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-2 text-xs text-white/85"
                        >
                          <span className="inline-flex items-center gap-1.5 truncate">
                            {item.type === 'CATEGORY' && (
                              <FolderTree className="w-3 h-3 text-[#C5A47E]/70 shrink-0" />
                            )}
                            {item.type === 'PRODUCT' && (
                              <Layers className="w-3 h-3 text-[#C5A47E]/70 shrink-0" />
                            )}
                            {item.type === 'CUSTOM_LINK' && (
                              <ExternalLink className="w-3 h-3 text-[#C5A47E]/70 shrink-0" />
                            )}
                            <span className="truncate">{item.label}</span>
                          </span>
                          <span className="flex items-center gap-1.5 shrink-0">
                            {item.url && (
                              <span className="text-[10px] font-mono text-white/40">{item.url}</span>
                            )}
                            {item.badge && (
                              <span className="px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wider bg-[#C5A47E]/15 text-[#C5A47E] rounded">
                                {item.badge}
                              </span>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>

          {features.length > 0 && (
            <div className="lg:col-span-4 space-y-3">
              {features.map((feat) => (
                <div
                  key={feat.id}
                  className="rounded-lg overflow-hidden bg-[#161412] border border-white/[0.08] p-3 space-y-2.5"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded bg-[#0A0908]">
                    {feat.imageUrl ? (
                      <img src={feat.imageUrl} alt={feat.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white/30">
                        <ImageIcon className="w-5 h-5" />
                      </div>
                    )}
                    {feat.badge && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 text-[9px] font-mono uppercase tracking-widest bg-[#0A0908]/85 text-[#C5A47E]">
                        {feat.badge}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="font-serif text-sm uppercase tracking-wide">{feat.title}</div>
                    {feat.description && (
                      <p className="text-[11px] text-white/60 line-clamp-2">{feat.description}</p>
                    )}
                  </div>
                  {feat.ctaText && (
                    <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-[#C5A47E]">
                      <span>{feat.ctaText}</span>
                      <ArrowRight className="w-3 h-3" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Department Footer Identity & Bottom CTA */}
      <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
        <div className="text-[11px] font-mono text-white/55">
          {footerIdentity.brand || 'AuraAdorn'} · {footerIdentity.departmentLabel || menu.name}
        </div>
        {bottomCta?.enabled && bottomCta?.label && (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.18em] text-[#C5A47E]">
            <span>{bottomCta.label}</span>
            <span className="text-white/40">({bottomCta.url})</span>
            <ArrowRight className="w-3 h-3" />
          </span>
        )}
      </div>
    </div>
  );
};
