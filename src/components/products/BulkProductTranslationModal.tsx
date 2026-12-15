import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Languages,
  Loader2,
  Play,
  RotateCcw,
  StopCircle,
  X,
} from 'lucide-react';
import { Product } from '@/types';
import { productsApi } from '@/lib/api/products';
import { translationsApi } from '@/lib/api/translations';
import { useToast } from '@/context/ToastContext';
import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import {
  BULK_PRODUCT_TRANSLATION_CONCURRENCY,
  BulkProductProgress,
  BulkProductRunResult,
  BulkTranslationMode,
  computeProductSourceHashClient,
  hasExistingProductTranslation,
  resolveProductTranslationStatus,
  runBulkProductTranslation,
  selectProductsForBulkTranslation,
} from '@/lib/productTranslationHelpers';

interface BulkProductTranslationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

async function fetchAllAdminProducts(): Promise<Product[]> {
  const first = await productsApi.listProducts({ page: 1, limit: 100 });
  const all = [...(first.products || [])];
  const totalPages = first.pagination?.totalPages || 1;
  for (let p = 2; p <= totalPages; p++) {
    const next = await productsApi.listProducts({ page: p, limit: 100 });
    all.push(...(next.products || []));
  }
  return all;
}

export const BulkProductTranslationModal: React.FC<BulkProductTranslationModalProps> = ({
  isOpen,
  onClose,
}) => {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [mode, setMode] = useState<BulkTranslationMode>('missing_and_stale');
  const [hashesById, setHashesById] = useState<Record<string, string>>({});
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState<BulkProductProgress | null>(null);
  const [result, setResult] = useState<BulkProductRunResult | null>(null);
  const [showOverwriteConfirm, setShowOverwriteConfirm] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const {
    data: allProducts = [],
    isLoading: isLoadingProducts,
    refetch: refetchAllProducts,
  } = useQuery({
    queryKey: ['admin-products-bulk-translation-inventory'],
    queryFn: fetchAllAdminProducts,
    enabled: isOpen,
  });

  useEffect(() => {
    if (!isOpen || allProducts.length === 0) return;
    let cancelled = false;
    Promise.all(
      allProducts.map(async (p) => [p.id, await computeProductSourceHashClient(p)] as const)
    ).then((entries) => {
      if (!cancelled) {
        setHashesById(Object.fromEntries(entries));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, allProducts]);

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
    for (const p of allProducts) {
      const status = resolveProductTranslationStatus(p, hashesById[p.id]);
      if (status === 'not_translated') untranslated++;
      else {
        existing++;
        if (status === 'needs_update') stale++;
      }
    }
    return {
      total: allProducts.length,
      untranslated,
      existing,
      stale,
    };
  }, [allProducts, hashesById]);

  const targetProducts = useMemo(
    () => selectProductsForBulkTranslation(allProducts, mode, hashesById),
    [allProducts, mode, hashesById]
  );

  if (!isOpen) return null;

  const executeBatch = async (productsToRun: Product[]) => {
    if (productsToRun.length === 0) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setIsRunning(true);
    setResult(null);

    try {
      const runRes = await runBulkProductTranslation({
        products: productsToRun,
        concurrency: BULK_PRODUCT_TRANSLATION_CONCURRENCY,
        overwrite: mode === 'all',
        signal: controller.signal,
        generateFn: translationsApi.generateItalianPreview,
        saveFn: translationsApi.saveProductTranslationIt,
        onProgress: (p) => setProgress(p),
      });
      setResult(runRes);
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      refetchAllProducts();
      if (runRes.cancelled) {
        toast.info(
          `Cancelled after ${runRes.succeededIds.length} saved translation(s).`
        );
      } else if (runRes.failures.length === 0) {
        toast.success(`Translated ${runRes.succeededIds.length} product(s) to Italian.`);
      } else {
        toast.error(
          `Saved ${runRes.succeededIds.length} product(s); ${runRes.failures.length} failed.`
        );
      }
    } finally {
      abortRef.current = null;
      setIsRunning(false);
    }
  };

  const handleStartClick = () => {
    const willOverwriteExisting =
      mode === 'all' && targetProducts.some((p) => hasExistingProductTranslation(p));
    if (willOverwriteExisting) {
      setShowOverwriteConfirm(true);
      return;
    }
    executeBatch(targetProducts);
  };

  const handleRetryFailed = () => {
    if (!result || result.failures.length === 0) return;
    const failedSet = new Set(result.failures.map((f) => f.id));
    const retryTargets = allProducts.filter((p) => failedSet.has(p.id));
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
          aria-label="Translate All Products to Italian"
          className="bg-surface border border-theme rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-theme flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-primary flex items-center gap-2">
                <Languages className="w-4 h-4 text-amber-400" />
                Translate All Products to Italian
              </h3>
              <p className="text-xs text-muted mt-0.5">
                Generates and saves DeepL Italian translations (EN → IT) for selected products without altering English content or publication status.
              </p>
            </div>
            <button
              type="button"
              disabled={isRunning}
              onClick={onClose}
              className="p-1.5 rounded-lg text-muted hover:text-primary hover:bg-surface-hover cursor-pointer disabled:opacity-50"
              aria-label="Close bulk translation modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
            {/* Inventory Summary */}
            {isLoadingProducts ? (
              <div className="p-4 rounded-xl bg-background border border-theme text-muted inline-flex items-center gap-2 w-full">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading product translation status...
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-background border border-theme">
                  <div className="text-[11px] text-muted">Total Products</div>
                  <div className="text-lg font-semibold text-primary mt-0.5">{counts.total}</div>
                </div>
                <div className="p-3 rounded-xl bg-background border border-theme">
                  <div className="text-[11px] text-muted">Untranslated</div>
                  <div className="text-lg font-semibold text-zinc-300 mt-0.5">{counts.untranslated}</div>
                </div>
                <div className="p-3 rounded-xl bg-background border border-theme">
                  <div className="text-[11px] text-muted">Existing IT</div>
                  <div className="text-lg font-semibold text-emerald-400 mt-0.5">{counts.existing}</div>
                </div>
                <div className="p-3 rounded-xl bg-background border border-theme">
                  <div className="text-[11px] text-muted">Needs Update (Stale)</div>
                  <div className="text-lg font-semibold text-amber-300 mt-0.5">{counts.stale}</div>
                </div>
              </div>
            )}

            {/* Mode Selection */}
            {!isRunning && (
              <div className="space-y-2">
                <div className="font-semibold text-primary">Select Translation Scope</div>
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-background border border-theme cursor-pointer hover:border-amber-500/40">
                  <input
                    type="radio"
                    name="bulk-it-mode"
                    checked={mode === 'missing_only'}
                    onChange={() => setMode('missing_only')}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-medium text-primary">
                      Translate missing Italian translations only ({counts.untranslated})
                    </div>
                    <div className="text-[11px] text-muted">
                      Skips all products that already have Italian translations.
                    </div>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-background border border-theme cursor-pointer hover:border-amber-500/40">
                  <input
                    type="radio"
                    name="bulk-it-mode"
                    checked={mode === 'missing_and_stale'}
                    onChange={() => setMode('missing_and_stale')}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-medium text-primary">
                      Translate missing and stale translations ({counts.untranslated + counts.stale})
                    </div>
                    <div className="text-[11px] text-muted">
                      Translates untranslated products and refreshes products whose English source changed.
                    </div>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-background border border-theme cursor-pointer hover:border-amber-500/40">
                  <input
                    type="radio"
                    name="bulk-it-mode"
                    checked={mode === 'all'}
                    onChange={() => setMode('all')}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-medium text-primary">
                      Re-translate all products ({counts.total})
                    </div>
                    <div className="text-[11px] text-muted">
                      Replaces existing Italian translations across the entire catalogue (requires confirmation).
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
                      ? progress.currentProductName
                        ? `Translating: ${progress.currentProductName}`
                        : 'Processing products...'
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
                      Completed: {result.succeededIds.length} product(s) translated and saved to Italian.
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
                          <span className="font-medium">{f.name}:</span> {f.error}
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
              Runs with bounded concurrency ({BULK_PRODUCT_TRANSLATION_CONCURRENCY} at a time). Never auto-publishes.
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
                    disabled={isLoadingProducts || targetProducts.length === 0}
                    onClick={handleStartClick}
                  >
                    Start Translation ({targetProducts.length})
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
          executeBatch(targetProducts);
        }}
        title="Overwrite Existing Product Translations?"
        message={`Re-translating all products will overwrite existing Italian translations for ${counts.existing} product(s). English content and publication status will remain unchanged.`}
        confirmText="Confirm & Translate All"
        cancelText="Cancel"
        isDestructive={false}
        icon={<Languages className="w-5 h-5" />}
      />
    </>
  );
};
