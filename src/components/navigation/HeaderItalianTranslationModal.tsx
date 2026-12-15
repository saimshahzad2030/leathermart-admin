import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Languages, Save, X } from 'lucide-react';
import { Button } from '@/components/common/Button';
import type { HeaderMenuTranslationDraft } from '@/lib/navigationTranslationHelpers';

interface HeaderItalianTranslationModalProps {
  isOpen: boolean;
  drafts: HeaderMenuTranslationDraft[];
  onChangeDrafts: React.Dispatch<React.SetStateAction<HeaderMenuTranslationDraft[]>>;
  onClose: () => void;
  onSave: () => void;
  isSaving: boolean;
  errorMessage?: string | null;
}

export const HeaderItalianTranslationModal: React.FC<HeaderItalianTranslationModalProps> = ({
  isOpen,
  drafts,
  onChangeDrafts,
  onClose,
  onSave,
  isSaving,
  errorMessage,
}) => {
  const [activeMenuId, setActiveMenuId] = useState<string>('');

  useEffect(() => {
    if (isOpen && drafts.length > 0 && (!activeMenuId || !drafts.some((d) => d.menuId === activeMenuId))) {
      setActiveMenuId(drafts[0].menuId);
    }
  }, [isOpen, drafts, activeMenuId]);

  if (!isOpen) return null;

  const activeDraft = drafts.find((d) => d.menuId === activeMenuId) || drafts[0] || null;
  const anyExisting = drafts.some((d) => d.hasExistingTranslation);
  const anyStale = drafts.some((d) => d.isStale);

  const updateActiveDraft = (updater: (d: HeaderMenuTranslationDraft) => HeaderMenuTranslationDraft) => {
    if (!activeDraft) return;
    onChangeDrafts((prev) => prev.map((d) => (d.menuId === activeDraft.menuId ? updater(d) : d)));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Italian Header Navigation Translation"
        className="bg-surface border border-theme rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="px-6 py-4 border-b border-theme flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-primary flex items-center gap-2">
              <Languages className="w-4 h-4 text-amber-400" />
              Italian Translation Preview — Header Navigation
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Review and edit DeepL Italian translations across all header menus. English source and URLs remain untouched.
            </p>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted hover:text-primary hover:bg-surface-hover cursor-pointer disabled:opacity-50"
            aria-label="Close Italian translation preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-3 border-b border-theme bg-background/50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {drafts.map((d) => {
              const selected = activeDraft?.menuId === d.menuId;
              return (
                <button
                  key={d.menuId}
                  type="button"
                  onClick={() => setActiveMenuId(d.menuId)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                      : 'bg-surface text-muted hover:text-primary border-theme'
                  }`}
                >
                  <span>{d.englishName || d.menuKey}</span>
                  {d.isStale ? (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-500/20 text-amber-300">
                      Stale
                    </span>
                  ) : d.hasExistingTranslation ? (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-emerald-500/15 text-emerald-400">
                      IT
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          <div className="text-[11px] flex items-center gap-2">
            {anyStale ? (
              <span className="inline-flex items-center gap-1 text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5" />
                English source changed since last translation — review before saving.
              </span>
            ) : anyExisting ? (
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Existing Italian translations will require overwrite confirmation on save.
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs">
              {errorMessage}
            </div>
          )}

          {activeDraft && (
            <>
              {/* Menu Header Fields */}
              <div className="p-4 rounded-xl bg-background border border-theme space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Menu Labels ({activeDraft.menuKey})
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-muted mb-1">
                      Display Name (IT) · <span className="text-primary/70">EN: {activeDraft.englishName}</span>
                    </label>
                    <input
                      type="text"
                      value={activeDraft.name}
                      onChange={(e) => updateActiveDraft((d) => ({ ...d, name: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
                    />
                  </div>
                  {activeDraft.englishFooterDepartmentLabel && (
                    <div>
                      <label className="block text-muted mb-1">
                        Department Label (IT) ·{' '}
                        <span className="text-primary/70">EN: {activeDraft.englishFooterDepartmentLabel}</span>
                      </label>
                      <input
                        type="text"
                        value={activeDraft.footerDepartmentLabel}
                        onChange={(e) =>
                          updateActiveDraft((d) => ({ ...d, footerDepartmentLabel: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
                      />
                    </div>
                  )}
                  {activeDraft.englishBottomCtaLabel && (
                    <div>
                      <label className="block text-muted mb-1">
                        Bottom CTA Label (IT) ·{' '}
                        <span className="text-primary/70">EN: {activeDraft.englishBottomCtaLabel}</span>
                      </label>
                      <input
                        type="text"
                        value={activeDraft.bottomCtaLabel}
                        onChange={(e) =>
                          updateActiveDraft((d) => ({ ...d, bottomCtaLabel: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Groups & Links */}
              {activeDraft.groups.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Groups &amp; Links ({activeDraft.groups.length})
                  </h4>
                  {activeDraft.groups.map((grp) => (
                    <div key={grp.sectionId} className="p-4 rounded-xl bg-background border border-theme space-y-3">
                      <div>
                        <label className="block text-muted mb-1">
                          Group Title (IT) · <span className="text-primary/70">EN: {grp.englishTitle}</span>
                        </label>
                        <input
                          type="text"
                          value={grp.title}
                          onChange={(e) =>
                            updateActiveDraft((d) => ({
                              ...d,
                              groups: d.groups.map((g) =>
                                g.sectionId === grp.sectionId ? { ...g, title: e.target.value } : g
                              ),
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
                        />
                      </div>

                      {grp.items.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-theme">
                          {grp.items.map((item) => (
                            <div key={item.itemId}>
                              <label className="block text-[11px] text-muted mb-1 truncate">
                                EN: {item.englishLabel}
                              </label>
                              <input
                                type="text"
                                value={item.label}
                                onChange={(e) =>
                                  updateActiveDraft((d) => ({
                                    ...d,
                                    groups: d.groups.map((g) =>
                                      g.sectionId === grp.sectionId
                                        ? {
                                            ...g,
                                            items: g.items.map((it) =>
                                              it.itemId === item.itemId ? { ...it, label: e.target.value } : it
                                            ),
                                          }
                                        : g
                                    ),
                                  }))
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-theme text-xs"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Featured Promotional Card */}
              {activeDraft.featured && (
                <div className="p-4 rounded-xl bg-background border border-theme space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Promotional Feature Card
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-muted mb-1">
                        Title (IT) · <span className="text-primary/70">EN: {activeDraft.featured.englishTitle}</span>
                      </label>
                      <input
                        type="text"
                        value={activeDraft.featured.title}
                        onChange={(e) =>
                          updateActiveDraft((d) =>
                            d.featured ? { ...d, featured: { ...d.featured, title: e.target.value } } : d
                          )
                        }
                        className="w-full px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
                      />
                    </div>
                    {activeDraft.featured.englishCtaText && (
                      <div>
                        <label className="block text-muted mb-1">
                          CTA Text (IT) ·{' '}
                          <span className="text-primary/70">EN: {activeDraft.featured.englishCtaText}</span>
                        </label>
                        <input
                          type="text"
                          value={activeDraft.featured.ctaText}
                          onChange={(e) =>
                            updateActiveDraft((d) =>
                              d.featured ? { ...d, featured: { ...d.featured, ctaText: e.target.value } } : d
                            )
                          }
                          className="w-full px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
                        />
                      </div>
                    )}
                  </div>
                  {activeDraft.featured.englishDescription && (
                    <div>
                      <label className="block text-muted mb-1">
                        Description (IT) ·{' '}
                        <span className="text-primary/70">EN: {activeDraft.featured.englishDescription}</span>
                      </label>
                      <textarea
                        rows={2}
                        value={activeDraft.featured.description}
                        onChange={(e) =>
                          updateActiveDraft((d) =>
                            d.featured ? { ...d, featured: { ...d.featured, description: e.target.value } } : d
                          )
                        }
                        className="w-full px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
                      />
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-6 py-4 border-t border-theme flex items-center justify-between gap-3">
          <span className="text-[11px] text-muted">
            Saves Italian translations only. Does not modify English navigation or publish menus.
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={isSaving} onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Save className="w-3.5 h-3.5" />}
              isLoading={isSaving}
              disabled={isSaving || drafts.length === 0}
              onClick={onSave}
            >
              {isSaving ? 'Saving...' : 'Save Italian Translation'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
