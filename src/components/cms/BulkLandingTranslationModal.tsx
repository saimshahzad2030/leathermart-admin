import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Languages,
  Play,
  RotateCcw,
  StopCircle,
  X,
} from 'lucide-react';
import { LandingSectionSummary, landingPageApi } from '@/lib/api/landingPage';
import { translationsApi } from '@/lib/api/translations';
import { useToast } from '@/context/ToastContext';
import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import {
  BULK_LANDING_TRANSLATION_CONCURRENCY,
  BulkLandingProgress,
  BulkLandingRunResult,
  BulkLandingTranslationMode,
  runBulkLandingTranslation,
  selectSectionsForBulkTranslation,
} from '@/lib/landingTranslationSave';

interface BulkLandingTranslationModalProps {
  isOpen: boolean;
  onClose: () => void;
  sections: LandingSectionSummary[];
}

export const BulkLandingTranslationModal: React.FC<BulkLandingTranslationModalProps> = ({
  isOpen,
  onClose,
  sections,
}) => {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [mode, setMode] = useState<BulkLandingTranslationMode>('missing_and_stale');
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState<BulkLandingProgress | null>(null);
  const [result, setResult] = useState<BulkLandingRunResult | null>(null);
  const [showOverwriteConfirm, setShowOverwriteConfirm] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setResult(null);
      setProgress(null);
      setShowOverwriteConfirm(false);
    }
  }, [isOpen]);

  const counts = useMemo(() => {
    let untranslated = 0;
    let existing = 0;
    let stale = 0;
    for (const s of sections) {
      if (!s.translationStatus?.hasIt) untranslated++;
      else {
        existing++;
        if (s.translationStatus?.isItStale) stale++;
      }
    }
    return {
      total: sections.length,
      untranslated,
      existing,
      stale,
    };
  }, [sections]);

  const targetSections = useMemo(
    () => selectSectionsForBulkTranslation(sections, mode),
    [sections, mode]
  );

  if (!isOpen) return null;

  const executeBatch = async (sectionsToRun: LandingSectionSummary[]) => {
    if (sectionsToRun.length === 0) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setIsRunning(true);
    setResult(null);

    try {
      const runRes = await runBulkLandingTranslation({
        sections: sectionsToRun,
        concurrency: BULK_LANDING_TRANSLATION_CONCURRENCY,
        overwrite: mode === 'all',
        signal: controller.signal,
        getSectionFn: landingPageApi.getSection,
        generateFn: translationsApi.generateItalianPreview,
        saveItFn: landingPageApi.updateTranslationIt,
        onProgress: (p) => setProgress(p),
      });
      setResult(runRes);
      queryClient.invalidateQueries({ queryKey: ['admin-landing-sections'] });
      queryClient.invalidateQueries({ queryKey: ['admin-landing-section-detail'] });
      if (runRes.cancelled) {
        toast.info(
          `Cancelled after ${runRes.succeededIds.length} saved section translation(s).`
        );
      } else if (runRes.failures.length === 0) {
        toast.success(`Translated ${runRes.succeededIds.length} section(s) to Italian.`);
      } else {
        toast.error(
          `Saved ${runRes.succeededIds.length} section(s); ${runRes.failures.length} failed.`
        );
      }
    } finally {
      abortRef.current = null;
      setIsRunning(false);
    }
  };

  const handleStartClick = () => {
    const willOverwriteExisting =
      mode === 'all' && targetSections.some((s) => Boolean(s.translationStatus?.hasIt));
    if (willOverwriteExisting) {
      setShowOverwriteConfirm(true);
      return;
    }
    executeBatch(targetSections);
  };

  const handleRetryFailed = () => {
    if (!result || result.failures.length === 0) return;
    const failedSet = new Set(result.failures.map((f) => f.id));
    const retryTargets = sections.filter((s) => failedSet.has(s.id));
    executeBatch(retryTargets);
  };

  const pct =
    progress && progress.total > 0
      ? Math.round((progress.processed / progress.total) * 100)
      : 0;

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Translate All Sections to Italian"
          className="bg-surface border border-theme rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-theme flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-primary flex items-center gap-2">
                <Languages className="w-4 h-4 text-amber-400" />
                Translate All Sections to Italian
              </h3>
              <p className="text-xs text-muted mt-0.5">
                Generates and saves DeepL Italian translations (EN → IT) for landing page sections without altering English content, keys, URLs, or publication status.
              </p>
            </div>
            <button
              type="button"
              disabled={isRunning}
              onClick={onClose}
              className="p-1.5 rounded-lg text-muted hover:text-primary hover:bg-surface-hover cursor-pointer disabled:opacity-50"
              aria-label="Close bulk section translation modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
            {/* Inventory Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl bg-background border border-theme">
                <div className="text-[11px] text-muted">Total Sections</div>
                <div className="text-lg font-semibold text-primary mt-0.5">{counts.total}</div>
              </div>
              <div className="p-3 rounded-xl bg-background border border-theme">
                <div className="text-[11px] text-muted">Missing IT</div>
                <div className="text-lg font-semibold text-zinc-300 mt-0.5">{counts.untranslated}</div>
              </div>
              <div className="p-3 rounded-xl bg-background border border-theme">
                <div className="text-[11px] text-muted">Existing IT</div>
                <div className="text-lg font-semibold text-emerald-400 mt-0.5">{counts.existing}</div>
              </div>
              <div className="p-3 rounded-xl bg-background border border-theme">
                <div className="text-[11px] text-muted">Stale (Needs Update)</div>
                <div className="text-lg font-semibold text-amber-300 mt-0.5">{counts.stale}</div>
              </div>
            </div>

            {/* Mode Selection */}
            {!isRunning && (
              <div className="space-y-2">
                <div className="font-semibold text-primary">Select Translation Scope</div>
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-background border border-theme cursor-pointer hover:border-amber-500/40">
                  <input
                    type="radio"
                    name="bulk-landing-it-mode"
                    checked={mode === 'missing_only'}
                    onChange={() => setMode('missing_only')}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-medium text-primary">
                      Translate missing Italian translations only ({counts.untranslated})
                    </div>
                    <div className="text-[11px] text-muted">
                      Skips all sections that already have Italian translations.
                    </div>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-background border border-theme cursor-pointer hover:border-amber-500/40">
                  <input
                    type="radio"
                    name="bulk-landing-it-mode"
                    checked={mode === 'missing_and_stale'}
                    onChange={() => setMode('missing_and_stale')}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-medium text-primary">
                      Translate missing and stale sections ({counts.untranslated + counts.stale})
                    </div>
                    <div className="text-[11px] text-muted">
                      Translates missing sections and refreshes sections whose English source changed while preserving existing manual Italian fields.
                    </div>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-background border border-theme cursor-pointer hover:border-amber-500/40">
                  <input
                    type="radio"
                    name="bulk-landing-it-mode"
                    checked={mode === 'all'}
                    onChange={() => setMode('all')}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-medium text-primary">
                      Re-translate all sections ({counts.total})
                    </div>
                    <div className="text-[11px] text-muted">
                      Replaces existing Italian translations across all landing page sections (requires confirmation).
                    </div>
                  </div>
                </label>
              </div>
            )}

            {/* Live Progress */}
            {progress && (
              <div className="p-4 rounded-xl bg-background border border-theme space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-primary">
                    {isRunning
                      ? progress.currentSectionTitle
                        ? `Translating: ${progress.currentSectionTitle}`
                        : 'Processing sections...'
                      : result?.cancelled
                        ? 'Bulk translation cancelled'
                        : 'Bulk translation complete'}
                  </span>
                  <span className="font-mono text-muted">{pct}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-surface overflow-hidden border border-theme">
                  <div
                    className="h-full bg-amber-500 transition-all duration-200"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="grid grid-cols-4 gap-2 text-[11px]">
                  <div>
                    Processed: <strong className="text-primary">{progress.processed}/{progress.total}</strong>
                  </div>
                  <div className="text-emerald-400">
                    Saved: <strong>{progress.succeeded}</strong>
                  </div>
                  <div className="text-rose-400">
                    Failed: <strong>{progress.failed}</strong>
                  </div>
                  <div className="text-muted">
                    Remaining: <strong>{progress.remaining}</strong>
                  </div>
                </div>
              </div>
            )}

            {/* Final Summary & Failures */}
            {result && !isRunning && (
              <div className="space-y-2.5">
                {result.failures.length === 0 ? (
                  <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      Completed: {result.succeededIds.length} section(s) translated and saved to Italian.
                    </span>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-rose-300">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        {result.succeededIds.length} saved, {result.failures.length} failed (saved translations preserved).
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                        onClick={handleRetryFailed}
                      >
                        Retry Failed
                      </Button>
                    </div>
                    <ul className="space-y-1 max-h-36 overflow-y-auto text-[11px] text-rose-200/90">
                      {result.failures.map((f) => (
                        <li key={f.id}>
                          <span className="font-medium">{f.title}:</span> {f.error}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-theme flex items-center justify-between gap-3">
            <span className="text-[11px] text-muted">
              Runs with bounded concurrency ({BULK_LANDING_TRANSLATION_CONCURRENCY} at a time). Never auto-publishes.
            </span>
            <div className="flex items-center gap-2">
              {isRunning ? (
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<StopCircle className="w-3.5 h-3.5 text-rose-400" />}
                  onClick={() => abortRef.current?.abort()}
                >
                  Cancel Run
                </Button>
              ) : (
                <>
                  <Button variant="outline" size="sm" onClick={onClose}>
                    Close
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<Play className="w-3.5 h-3.5" />}
                    disabled={targetSections.length === 0}
                    onClick={handleStartClick}
                  >
                    Start Translation ({targetSections.length})
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={showOverwriteConfirm}
        onClose={() => setShowOverwriteConfirm(false)}
        onConfirm={() => {
          setShowOverwriteConfirm(false);
          executeBatch(targetSections);
        }}
        title="Overwrite Existing Section Translations?"
        message={`Re-translating all sections will overwrite existing Italian draft translations for ${counts.existing} section(s). English content and publication status will remain unchanged.`}
        confirmText="Confirm & Translate All"
        cancelText="Cancel"
        isDestructive={false}
        icon={<Languages className="w-5 h-5" />}
      />
    </>
  );
};
