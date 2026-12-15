import React from 'react';
import { AlertTriangle, CheckCircle2, Languages, Save, X } from 'lucide-react';
import { Button } from '@/components/common/Button';
import type { FooterTranslationDraft } from '@/lib/navigationTranslationHelpers';

interface FooterItalianTranslationModalProps {
  isOpen: boolean;
  draft: FooterTranslationDraft | null;
  onChangeDraft: React.Dispatch<React.SetStateAction<FooterTranslationDraft | null>>;
  onClose: () => void;
  onSave: () => void;
  isSaving: boolean;
  hasExistingTranslation: boolean;
  isStale: boolean;
  errorMessage?: string | null;
}

export const FooterItalianTranslationModal: React.FC<FooterItalianTranslationModalProps> = ({
  isOpen,
  draft,
  onChangeDraft,
  onClose,
  onSave,
  isSaving,
  hasExistingTranslation,
  isStale,
  errorMessage,
}) => {
  if (!isOpen || !draft) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Italian Footer Navigation Translation"
        className="bg-surface border border-theme rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="px-6 py-4 border-b border-theme flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-primary flex items-center gap-2">
              <Languages className="w-4 h-4 text-amber-400" />
              Italian Translation Preview — Footer Navigation
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Review and edit DeepL Italian translations for footer copy and Information links. URLs and social links remain untouched.
            </p>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted hover:text-primary hover:bg-surface-hover cursor-pointer disabled:opacity-50"
            aria-label="Close footer Italian translation preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {(isStale || hasExistingTranslation) && (
          <div className="px-6 py-2.5 border-b border-theme bg-background/50 text-[11px] flex items-center gap-2">
            {isStale ? (
              <span className="inline-flex items-center gap-1.5 text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5" />
                English footer source changed since last translation — review before saving.
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Existing Italian footer translation will require overwrite confirmation on save.
              </span>
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs">
              {errorMessage}
            </div>
          )}

          {draft.englishBrandDescription && (
            <div>
              <label className="block text-muted mb-1">
                Footer Brand Description (IT) ·{' '}
                <span className="text-primary/70">EN: {draft.englishBrandDescription}</span>
              </label>
              <textarea
                rows={3}
                value={draft.brandDescription}
                onChange={(e) =>
                  onChangeDraft((prev) => (prev ? { ...prev, brandDescription: e.target.value } : prev))
                }
                className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-muted mb-1">
                Information Column Heading (IT) ·{' '}
                <span className="text-primary/70">EN: {draft.englishInfoHeading}</span>
              </label>
              <input
                type="text"
                value={draft.infoHeading}
                onChange={(e) =>
                  onChangeDraft((prev) => (prev ? { ...prev, infoHeading: e.target.value } : prev))
                }
                className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
              />
            </div>

            {draft.englishCopyrightText && (
              <div>
                <label className="block text-muted mb-1">
                  Copyright Text (IT) ·{' '}
                  <span className="text-primary/70">EN: {draft.englishCopyrightText}</span>
                </label>
                <input
                  type="text"
                  value={draft.copyrightText}
                  onChange={(e) =>
                    onChangeDraft((prev) => (prev ? { ...prev, copyrightText: e.target.value } : prev))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                />
              </div>
            )}

            {draft.englishCertificationLine && (
              <div>
                <label className="block text-muted mb-1">
                  Certification Line (IT) ·{' '}
                  <span className="text-primary/70">EN: {draft.englishCertificationLine}</span>
                </label>
                <input
                  type="text"
                  value={draft.certificationLine}
                  onChange={(e) =>
                    onChangeDraft((prev) => (prev ? { ...prev, certificationLine: e.target.value } : prev))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                />
              </div>
            )}

            {draft.englishAtelierAddress && (
              <div>
                <label className="block text-muted mb-1">
                  Atelier Address (IT) ·{' '}
                  <span className="text-primary/70">EN: {draft.englishAtelierAddress}</span>
                </label>
                <input
                  type="text"
                  value={draft.atelierAddress}
                  onChange={(e) =>
                    onChangeDraft((prev) => (prev ? { ...prev, atelierAddress: e.target.value } : prev))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                />
              </div>
            )}
          </div>

          {draft.infoLinks.length > 0 && (
            <div className="p-4 rounded-xl bg-background border border-theme space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">
                Information Column Links ({draft.infoLinks.length})
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {draft.infoLinks.map((link) => (
                  <div key={link.key}>
                    <label className="block text-[11px] text-muted mb-1 truncate">
                      EN: {link.englishLabel} <span className="font-mono opacity-75">({link.href})</span>
                    </label>
                    <input
                      type="text"
                      value={link.label}
                      onChange={(e) =>
                        onChangeDraft((prev) =>
                          prev
                            ? {
                                ...prev,
                                infoLinks: prev.infoLinks.map((l) =>
                                  l.key === link.key ? { ...l, label: e.target.value } : l
                                ),
                              }
                            : prev
                        )
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-theme text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-theme flex items-center justify-between gap-3">
          <span className="text-[11px] text-muted">
            Saves Italian footer translation only. Does not modify English footer settings.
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
              disabled={isSaving}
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
