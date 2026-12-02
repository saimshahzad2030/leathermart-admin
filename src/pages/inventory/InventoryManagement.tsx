import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  inventoryApi,
  InventoryItemOverview,
  InventoryMovementRecord,
  InventoryMovementType,
} from '@/lib/api/inventory';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { parseApiError } from '@/lib/apiErrors';
import { DataTable, Column } from '@/components/tables/DataTable';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { RefreshButton } from '@/components/common/RefreshButton';
import { ErrorState } from '@/components/common/ErrorState';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/forms/Input';
import { Select } from '@/components/forms/Select';
import { Textarea } from '@/components/forms/Textarea';
import { formatDate } from '@/lib/utils';
import {
  Boxes,
  History,
  Search,
  Lock,
  Edit,
  PlusCircle,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ShieldCheck,
} from 'lucide-react';

type ActiveTab = 'overview' | 'movements';
type StockFilter = 'all' | 'uninitialized' | 'low_stock' | 'out_of_stock' | 'in_stock';

type InventoryRow = InventoryItemOverview & { id: string };

const MOVEMENT_TYPE_LABELS: Record<InventoryMovementType, string> = {
  INITIAL_LOAD: 'Initial Load',
  ADMIN_ADJUSTMENT: 'Admin Adjustment',
  SALE_CONSUMED: 'Sale Consumed',
  ORDER_REFUND_RESTOCK: 'Refund Restock',
  LATE_RECONCILIATION_CONSUMED: 'Late Reconciliation',
};

const MOVEMENT_TYPE_VARIANTS: Record<
  InventoryMovementType,
  'sky' | 'amber' | 'rose' | 'emerald' | 'muted'
> = {
  INITIAL_LOAD: 'sky',
  ADMIN_ADJUSTMENT: 'amber',
  SALE_CONSUMED: 'muted',
  ORDER_REFUND_RESTOCK: 'emerald',
  LATE_RECONCILIATION_CONSUMED: 'rose',
};

const PAGE_SIZE = 25;

export const InventoryManagement: React.FC = () => {
  const { hasRole } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const isSuperAdmin = hasRole(['super_admin']);

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');

  // Overview state
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [overviewPage, setOverviewPage] = useState(1);

  // Movements state
  const [movementSearch, setMovementSearch] = useState('');
  const [movementTypeFilter, setMovementTypeFilter] = useState<'ALL' | InventoryMovementType>('ALL');
  const [movementsPage, setMovementsPage] = useState(1);

  // Adjustment modal state (SUPER_ADMIN only)
  const [adjustTarget, setAdjustTarget] = useState<InventoryItemOverview | null>(null);
  const [adjustMode, setAdjustMode] = useState<'SET' | 'DELTA'>('SET');
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustThreshold, setAdjustThreshold] = useState('');
  const [adjustNote, setAdjustNote] = useState('');
  const [adjustFormError, setAdjustFormError] = useState<string | null>(null);

  const overviewQuery = useQuery({
    queryKey: ['admin-inventory-overview', appliedSearch],
    queryFn: () => inventoryApi.getOverview({ filter: 'all', search: appliedSearch || undefined }),
  });

  const movementsQuery = useQuery({
    queryKey: ['admin-inventory-movements'],
    queryFn: () => inventoryApi.getMovements({ limit: 200 }),
  });

  const adjustMutation = useMutation({
    mutationFn: inventoryApi.adjustStock,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin-inventory-overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin-inventory-movements'] });
      const label = adjustTarget?.variantLabel
        ? `${adjustTarget.productName} (${adjustTarget.variantLabel})`
        : adjustTarget?.productName || 'SKU';
      toast.success(
        `${label} stock updated to ${res?.onHand ?? 0} on-hand (${res?.available ?? 0} available).`,
        adjustTarget?.onHand === null ? 'Initial Stock Saved' : 'Stock Adjusted'
      );
      closeAdjustModal();
    },
    onError: (err: any) => {
      const parsed = parseApiError(err, 'Unable to update stock quantity.');
      setAdjustFormError(parsed.message);
      toast.error(parsed.message, 'Inventory Update Failed');
    },
  });

  const openAdjustModal = (item: InventoryItemOverview) => {
    if (!isSuperAdmin) return;
    setAdjustTarget(item);
    setAdjustMode('SET');
    setAdjustQty(item.onHand !== null ? String(item.onHand) : '');
    setAdjustThreshold(String(item.lowStockThreshold ?? 3));
    setAdjustNote('');
    setAdjustFormError(null);
  };

  const closeAdjustModal = () => {
    setAdjustTarget(null);
    setAdjustQty('');
    setAdjustThreshold('');
    setAdjustNote('');
    setAdjustFormError(null);
  };

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget || !isSuperAdmin) return;
    setAdjustFormError(null);

    const isInitialLoad = adjustTarget.onHand === null;
    const effectiveMode: 'SET' | 'DELTA' = isInitialLoad ? 'SET' : adjustMode;

    const trimmedQty = adjustQty.trim();
    if (trimmedQty === '' || !/^-?\d+$/.test(trimmedQty)) {
      setAdjustFormError('Enter a valid whole number for quantity.');
      return;
    }
    const numericQty = Number(trimmedQty);

    if (effectiveMode === 'SET' && numericQty < 0) {
      setAdjustFormError('Stock quantity cannot be negative.');
      return;
    }

    if (effectiveMode === 'DELTA' && numericQty === 0) {
      setAdjustFormError('Adjustment delta cannot be 0.');
      return;
    }

    const resultingOnHand =
      effectiveMode === 'SET' ? numericQty : (adjustTarget.onHand ?? 0) + numericQty;

    if (resultingOnHand < 0) {
      setAdjustFormError(
        `Resulting stock (${resultingOnHand}) cannot be negative. Current on-hand is ${adjustTarget.onHand ?? 0}.`
      );
      return;
    }

    if (resultingOnHand < adjustTarget.reserved) {
      setAdjustFormError(
        `Resulting stock (${resultingOnHand}) cannot be lower than active reservations (${adjustTarget.reserved}).`
      );
      return;
    }

    const trimmedNote = adjustNote.trim();
    if (trimmedNote.length < 3) {
      setAdjustFormError('A clear reason / audit note (at least 3 characters) is required.');
      return;
    }

    let parsedThreshold: number | undefined;
    if (adjustThreshold.trim() !== '') {
      if (!/^\d+$/.test(adjustThreshold.trim())) {
        setAdjustFormError('Low-stock threshold must be a non-negative whole number.');
        return;
      }
      parsedThreshold = Number(adjustThreshold.trim());
    }

    adjustMutation.mutate({
      productId: adjustTarget.productId,
      variantId: adjustTarget.variantId,
      mode: effectiveMode,
      quantity: numericQty,
      lowStockThreshold: parsedThreshold,
      note: trimmedNote,
    });
  };

  // Filtered & paginated overview rows
  const allOverviewRows: InventoryRow[] = useMemo(() => {
    const items = overviewQuery.data?.items || [];
    return items.map((item) => ({
      ...item,
      id: `${item.productId}::${item.variantId || 'product'}`,
    }));
  }, [overviewQuery.data]);

  const filteredOverviewRows = useMemo(() => {
    if (stockFilter === 'all') return allOverviewRows;
    return allOverviewRows.filter((row) => {
      if (stockFilter === 'uninitialized') return row.stockStatus === 'UNINITIALIZED';
      if (stockFilter === 'low_stock') return row.stockStatus === 'LOW_STOCK';
      if (stockFilter === 'out_of_stock') return row.stockStatus === 'OUT_OF_STOCK';
      if (stockFilter === 'in_stock') return row.stockStatus === 'IN_STOCK';
      return true;
    });
  }, [allOverviewRows, stockFilter]);

  const overviewTotalPages = Math.max(1, Math.ceil(filteredOverviewRows.length / PAGE_SIZE));
  const safeOverviewPage = Math.min(overviewPage, overviewTotalPages);
  const paginatedOverviewRows = useMemo(() => {
    const start = (safeOverviewPage - 1) * PAGE_SIZE;
    return filteredOverviewRows.slice(start, start + PAGE_SIZE);
  }, [filteredOverviewRows, safeOverviewPage]);

  // Filtered & paginated movement rows
  const filteredMovements = useMemo(() => {
    const list = movementsQuery.data || [];
    const term = movementSearch.trim().toLowerCase();
    return list.filter((m) => {
      if (movementTypeFilter !== 'ALL' && m.type !== movementTypeFilter) return false;
      if (!term) return true;
      const haystack = [
        m.product?.name,
        m.product?.sku,
        m.variant?.sku,
        m.variant?.size,
        m.variant?.color,
        m.changedBy,
        m.note,
        m.orderId,
        m.type,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(term);
    });
  }, [movementsQuery.data, movementSearch, movementTypeFilter]);

  const movementsTotalPages = Math.max(1, Math.ceil(filteredMovements.length / PAGE_SIZE));
  const safeMovementsPage = Math.min(movementsPage, movementsTotalPages);
  const paginatedMovements = useMemo(() => {
    const start = (safeMovementsPage - 1) * PAGE_SIZE;
    return filteredMovements.slice(start, start + PAGE_SIZE);
  }, [filteredMovements, safeMovementsPage]);

  const summary = overviewQuery.data?.summary;

  const overviewColumns: Column<InventoryRow>[] = [
    {
      key: 'product',
      header: 'Product & Variant',
      render: (item) => (
        <div className="min-w-[200px]">
          <div className="font-medium text-primary">{item.productName}</div>
          <div className="flex items-center gap-2 mt-0.5 text-xs text-muted">
            <span className="font-mono text-[11px]">{item.sku}</span>
            {item.variantLabel ? (
              <span className="px-1.5 py-0.5 rounded bg-surface-subtle border border-theme text-[11px]">
                {item.variantLabel}
              </span>
            ) : (
              <span className="text-[11px] italic">Product-level SKU</span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'onHand',
      header: 'On-Hand Stock',
      render: (item) =>
        item.onHand === null ? (
          <div className="flex flex-col">
            <span className="text-xs font-medium text-amber-500">Uninitialized (NULL)</span>
            <span className="text-[11px] text-muted">
              Legacy flag: {item.inStockFlag ? 'In Stock' : 'Out of Stock'}
            </span>
          </div>
        ) : (
          <span className="font-mono font-semibold text-primary text-sm">{item.onHand}</span>
        ),
    },
    {
      key: 'reserved',
      header: 'Reserved',
      render: (item) => (
        <span
          className={
            item.reserved > 0
              ? 'font-mono font-semibold text-amber-500'
              : 'font-mono text-muted'
          }
        >
          {item.reserved}
        </span>
      ),
    },
    {
      key: 'available',
      header: 'Available',
      render: (item) =>
        item.available === null ? (
          <span className="text-xs text-muted italic">Legacy boolean mode</span>
        ) : (
          <span
            className={
              item.available === 0
                ? 'font-mono font-semibold text-rose-500'
                : item.available <= item.lowStockThreshold
                  ? 'font-mono font-semibold text-amber-500'
                  : 'font-mono font-semibold text-emerald-500'
            }
          >
            {item.available}
          </span>
        ),
    },
    {
      key: 'threshold',
      header: 'Low-Stock Threshold',
      render: (item) => <span className="font-mono text-xs text-muted">{item.lowStockThreshold}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => {
        if (item.stockStatus === 'UNINITIALIZED') {
          return <Badge variant="amber">Uninitialized (NULL)</Badge>;
        }
        if (item.stockStatus === 'OUT_OF_STOCK') {
          return <Badge variant="rose">Out of Stock (0)</Badge>;
        }
        if (item.stockStatus === 'LOW_STOCK') {
          return <Badge variant="amber">Low Stock</Badge>;
        }
        return <Badge variant="emerald">In Stock</Badge>;
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (item) =>
        isSuperAdmin ? (
          <div className="flex justify-end">
            <Button
              variant={item.onHand === null ? 'primary' : 'outline'}
              size="sm"
              onClick={() => openAdjustModal(item)}
              leftIcon={
                item.onHand === null ? (
                  <PlusCircle className="w-3.5 h-3.5" />
                ) : (
                  <Edit className="w-3.5 h-3.5" />
                )
              }
            >
              {item.onHand === null ? 'Initialize Stock' : 'Adjust Stock'}
            </Button>
          </div>
        ) : (
          <div className="flex justify-end">
            <span className="inline-flex items-center gap-1 text-[11px] text-muted px-2 py-1 rounded-lg bg-surface-subtle border border-theme">
              <Lock className="w-3 h-3" />
              View Only
            </span>
          </div>
        ),
    },
  ];

  const movementColumns: Column<InventoryMovementRecord>[] = [
    {
      key: 'createdAt',
      header: 'Timestamp',
      render: (m) => <span className="text-xs text-muted whitespace-nowrap">{formatDate(m.createdAt)}</span>,
    },
    {
      key: 'type',
      header: 'Type',
      render: (m) => (
        <Badge variant={MOVEMENT_TYPE_VARIANTS[m.type] || 'muted'}>
          {MOVEMENT_TYPE_LABELS[m.type] || m.type}
        </Badge>
      ),
    },
    {
      key: 'product',
      header: 'Product & Variant',
      render: (m) => (
        <div className="min-w-[180px]">
          <div className="font-medium text-primary text-xs">{m.product?.name || m.productId}</div>
          <div className="text-[11px] text-muted font-mono">
            {m.variant
              ? `${m.variant.sku} · ${m.variant.size} / ${m.variant.color}`
              : m.product?.sku || 'Product-level'}
          </div>
        </div>
      ),
    },
    {
      key: 'delta',
      header: 'Change',
      render: (m) => (
        <span
          className={
            m.quantityDelta > 0
              ? 'font-mono font-semibold text-emerald-500'
              : m.quantityDelta < 0
                ? 'font-mono font-semibold text-rose-500'
                : 'font-mono text-muted'
          }
        >
          {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
        </span>
      ),
    },
    {
      key: 'stockTransition',
      header: 'Previous → New',
      render: (m) => (
        <span className="font-mono text-xs text-primary whitespace-nowrap">
          {m.previousStock === null ? (
            <span className="text-amber-500">NULL</span>
          ) : (
            m.previousStock
          )}{' '}
          → <span className="font-semibold">{m.newStock}</span>
        </span>
      ),
    },
    {
      key: 'changedBy',
      header: 'Changed By',
      render: (m) => <span className="text-xs text-muted">{m.changedBy}</span>,
    },
    {
      key: 'note',
      header: 'Note',
      render: (m) => (
        <span className="text-xs text-muted max-w-[260px] block truncate" title={m.note || ''}>
          {m.note || '—'}
        </span>
      ),
    },
  ];

  // Preview calculation for adjustment modal
  const previewResult = useMemo(() => {
    if (!adjustTarget) return null;
    const isInitialLoad = adjustTarget.onHand === null;
    const effectiveMode = isInitialLoad ? 'SET' : adjustMode;
    if (adjustQty.trim() === '' || !/^-?\d+$/.test(adjustQty.trim())) return null;
    const qtyNum = Number(adjustQty.trim());
    const nextOnHand = effectiveMode === 'SET' ? qtyNum : (adjustTarget.onHand ?? 0) + qtyNum;
    const nextAvailable = nextOnHand - adjustTarget.reserved;
    return { nextOnHand, nextAvailable };
  }, [adjustTarget, adjustMode, adjustQty]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedSearch(searchInput.trim());
    setOverviewPage(1);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-serif-luxury text-primary flex items-center gap-2.5">
            <Boxes className="w-6 h-6 text-amber-500" />
            <span>Inventory Management</span>
          </h1>
          <p className="text-sm text-muted mt-1">
            Monitor physical on-hand stock, active checkout reservations, available capacity, and the immutable movement ledger.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {!isSuperAdmin && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-subtle border border-theme text-xs text-muted">
              <Lock className="w-3.5 h-3.5 text-amber-500" />
              <span>View-Only Access</span>
            </div>
          )}
          <RefreshButton
            onRefresh={() => {
              overviewQuery.refetch();
              movementsQuery.refetch();
            }}
            isRefreshing={overviewQuery.isFetching || movementsQuery.isFetching}
          />
        </div>
      </div>

      {/* Mode Notice Banner when INVENTORY_STRICT_NUMERIC is false */}
      {summary && !summary.strictNumericEnabled && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <p className="font-semibold text-amber-500 uppercase tracking-wider text-[11px]">
              Safe Rollout Mode Active (INVENTORY_STRICT_NUMERIC = false)
            </p>
            <p className="text-muted mt-0.5">
              SKUs showing <strong className="text-primary">Uninitialized (NULL)</strong> remain purchasable via their legacy boolean availability flags until verified physical stock counts are entered by a Super Admin.
            </p>
          </div>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="p-4 rounded-2xl bg-surface border border-theme">
          <div className="flex items-center justify-between text-xs text-muted mb-1">
            <span>Total SKUs</span>
            <Boxes className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold font-mono text-primary">
            {summary?.totalSkus ?? '—'}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-surface border border-theme">
          <div className="flex items-center justify-between text-xs text-muted mb-1">
            <span>In Stock</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-500">
            {summary?.inStockCount ?? '—'}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-surface border border-theme">
          <div className="flex items-center justify-between text-xs text-muted mb-1">
            <span>Low Stock</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold font-mono text-amber-500">
            {summary?.lowStockCount ?? '—'}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-surface border border-theme">
          <div className="flex items-center justify-between text-xs text-muted mb-1">
            <span>Out of Stock (0)</span>
            <XCircle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-bold font-mono text-rose-500">
            {summary?.outOfStockCount ?? '—'}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-surface border border-theme">
          <div className="flex items-center justify-between text-xs text-muted mb-1">
            <span>Uninitialized (NULL)</span>
            <HelpCircle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-amber-400">
            {summary?.uninitializedCount ?? '—'}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-theme">
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'overview'
              ? 'border-amber-500 text-primary'
              : 'border-transparent text-muted hover:text-primary'
          }`}
        >
          <Boxes className="w-4 h-4" />
          <span>Inventory Overview</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('movements')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'movements'
              ? 'border-amber-500 text-primary'
              : 'border-transparent text-muted hover:text-primary'
          }`}
        >
          <History className="w-4 h-4" />
          <span>Movement History</span>
          {movementsQuery.data && (
            <span className="px-1.5 py-0.5 rounded-full text-[11px] font-mono bg-surface-subtle border border-theme text-muted">
              {movementsQuery.data.length}
            </span>
          )}
        </button>
      </div>

      {/* TAB 1: INVENTORY OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-surface border border-theme flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <form onSubmit={handleSearchSubmit} className="flex-1 flex items-center gap-2">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search by product name or SKU..."
                  className="pl-9"
                />
              </div>
              <Button type="submit" variant="outline" size="sm">
                Search
              </Button>
              {appliedSearch && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearchInput('');
                    setAppliedSearch('');
                    setOverviewPage(1);
                  }}
                >
                  Clear
                </Button>
              )}
            </form>

            <div className="w-full md:w-56">
              <Select
                value={stockFilter}
                onChange={(e) => {
                  setStockFilter(e.target.value as StockFilter);
                  setOverviewPage(1);
                }}
                options={[
                  { value: 'all', label: 'All Stock Statuses' },
                  { value: 'uninitialized', label: 'Uninitialized (NULL)' },
                  { value: 'in_stock', label: 'In Stock' },
                  { value: 'low_stock', label: 'Low Stock' },
                  { value: 'out_of_stock', label: 'Out of Stock (0)' },
                ]}
              />
            </div>
          </div>

          {overviewQuery.isError ? (
            <ErrorState
              title="Unable to load inventory overview"
              message={parseApiError(overviewQuery.error, 'Failed to fetch inventory levels.').message}
              onRetry={() => overviewQuery.refetch()}
            />
          ) : (
            <DataTable
              columns={overviewColumns}
              data={paginatedOverviewRows}
              isLoading={overviewQuery.isLoading}
              pagination={{
                currentPage: safeOverviewPage,
                totalPages: overviewTotalPages,
                totalCount: filteredOverviewRows.length,
                limit: PAGE_SIZE,
                hasNextPage: safeOverviewPage < overviewTotalPages,
                hasPrevPage: safeOverviewPage > 1,
              }}
              onPageChange={(p) => setOverviewPage(p)}
              emptyTitle="No inventory SKUs found"
              emptyDescription="No products or variants match the current search or stock status filter."
              emptyIcon={Boxes}
            />
          )}
        </div>
      )}

      {/* TAB 2: MOVEMENT HISTORY */}
      {activeTab === 'movements' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-surface border border-theme flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={movementSearch}
                onChange={(e) => {
                  setMovementSearch(e.target.value);
                  setMovementsPage(1);
                }}
                placeholder="Filter by product, SKU, user, or note..."
                className="pl-9"
              />
            </div>

            <div className="w-full md:w-64">
              <Select
                value={movementTypeFilter}
                onChange={(e) => {
                  setMovementTypeFilter(e.target.value as 'ALL' | InventoryMovementType);
                  setMovementsPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'All Movement Types' },
                  { value: 'INITIAL_LOAD', label: 'Initial Load' },
                  { value: 'ADMIN_ADJUSTMENT', label: 'Admin Adjustment' },
                  { value: 'SALE_CONSUMED', label: 'Sale Consumed' },
                  { value: 'ORDER_REFUND_RESTOCK', label: 'Refund Restock' },
                  { value: 'LATE_RECONCILIATION_CONSUMED', label: 'Late Reconciliation' },
                ]}
              />
            </div>
          </div>

          {movementsQuery.isError ? (
            <ErrorState
              title="Unable to load movement history"
              message={parseApiError(movementsQuery.error, 'Failed to fetch inventory movements.').message}
              onRetry={() => movementsQuery.refetch()}
            />
          ) : (
            <DataTable
              columns={movementColumns}
              data={paginatedMovements}
              isLoading={movementsQuery.isLoading}
              pagination={{
                currentPage: safeMovementsPage,
                totalPages: movementsTotalPages,
                totalCount: filteredMovements.length,
                limit: PAGE_SIZE,
                hasNextPage: safeMovementsPage < movementsTotalPages,
                hasPrevPage: safeMovementsPage > 1,
              }}
              onPageChange={(p) => setMovementsPage(p)}
              emptyTitle="No inventory movements recorded"
              emptyDescription="Stock initializations, adjustments, sales deductions, and refund restocks will appear here."
              emptyIcon={History}
            />
          )}
        </div>
      )}

      {/* SUPER_ADMIN Stock Initialize / Adjust Modal */}
      {isSuperAdmin && adjustTarget && (
        <Modal
          isOpen={Boolean(adjustTarget)}
          onClose={closeAdjustModal}
          title={adjustTarget.onHand === null ? 'Initialize Physical Stock' : 'Adjust Physical Stock'}
          subtitle={
            adjustTarget.variantLabel
              ? `${adjustTarget.productName} — ${adjustTarget.variantLabel} (${adjustTarget.sku})`
              : `${adjustTarget.productName} (${adjustTarget.sku})`
          }
          maxWidth="md"
        >
          <form onSubmit={handleAdjustSubmit} className="space-y-4">
            {/* Current state summary */}
            <div className="grid grid-cols-3 gap-2.5 p-3 rounded-xl bg-surface-subtle border border-theme text-xs">
              <div>
                <span className="text-muted block text-[10px] uppercase font-mono">Current On-Hand</span>
                <span className="font-mono font-semibold text-primary">
                  {adjustTarget.onHand === null ? 'Uninitialized (NULL)' : adjustTarget.onHand}
                </span>
              </div>
              <div>
                <span className="text-muted block text-[10px] uppercase font-mono">Active Reserved</span>
                <span className="font-mono font-semibold text-amber-500">{adjustTarget.reserved}</span>
              </div>
              <div>
                <span className="text-muted block text-[10px] uppercase font-mono">Current Available</span>
                <span className="font-mono font-semibold text-primary">
                  {adjustTarget.available === null ? 'Legacy Boolean' : adjustTarget.available}
                </span>
              </div>
            </div>

            {adjustTarget.onHand === null ? (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-400">
                <strong>Initial Stock Entry (INITIAL_LOAD):</strong> Enter the verified physical on-hand count for this SKU. This will record an immutable initial load movement.
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-primary uppercase tracking-wider mb-1.5">
                  Adjustment Mode
                </label>
                <Select
                  value={adjustMode}
                  onChange={(e) => {
                    const nextMode = e.target.value as 'SET' | 'DELTA';
                    setAdjustMode(nextMode);
                    setAdjustQty(nextMode === 'SET' ? String(adjustTarget.onHand ?? 0) : '');
                    setAdjustFormError(null);
                  }}
                  options={[
                    { value: 'SET', label: 'SET — Set exact physical on-hand count' },
                    { value: 'DELTA', label: 'DELTA — Add (+N) or subtract (-N) units' },
                  ]}
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-primary uppercase tracking-wider mb-1.5">
                  {adjustTarget.onHand === null || adjustMode === 'SET'
                    ? 'Exact On-Hand Quantity'
                    : 'Quantity Delta (+ / -)'}
                </label>
                <Input
                  type="number"
                  step="1"
                  min={adjustTarget.onHand === null || adjustMode === 'SET' ? 0 : undefined}
                  value={adjustQty}
                  onChange={(e) => {
                    setAdjustQty(e.target.value);
                    setAdjustFormError(null);
                  }}
                  placeholder={
                    adjustTarget.onHand === null || adjustMode === 'SET'
                      ? 'e.g. 10'
                      : 'e.g. 5 or -2'
                  }
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-primary uppercase tracking-wider mb-1.5">
                  Low-Stock Threshold
                </label>
                <Input
                  type="number"
                  step="1"
                  min={0}
                  value={adjustThreshold}
                  onChange={(e) => setAdjustThreshold(e.target.value)}
                  placeholder="3"
                />
              </div>
            </div>

            {previewResult && (
              <div
                className={`p-3 rounded-xl border text-xs ${
                  previewResult.nextOnHand < adjustTarget.reserved || previewResult.nextOnHand < 0
                    ? 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                    : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                }`}
              >
                Resulting Stock Preview:{' '}
                <strong className="font-mono">{previewResult.nextOnHand}</strong> on-hand /{' '}
                <strong className="font-mono">{Math.max(0, previewResult.nextAvailable)}</strong>{' '}
                available (after {adjustTarget.reserved} reserved).
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-primary uppercase tracking-wider mb-1.5">
                Audit Reason / Note <span className="text-rose-500">*</span>
              </label>
              <Textarea
                value={adjustNote}
                onChange={(e) => {
                  setAdjustNote(e.target.value);
                  setAdjustFormError(null);
                }}
                placeholder={
                  adjustTarget.onHand === null
                    ? 'e.g. Initial verified atelier physical count.'
                    : 'e.g. Received new atelier batch / physical cycle count correction.'
                }
                rows={3}
                className="text-xs"
                required
              />
            </div>

            {adjustFormError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-400">
                {adjustFormError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-theme">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={closeAdjustModal}
                disabled={adjustMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={adjustMutation.isPending}
                disabled={adjustMutation.isPending}
              >
                {adjustTarget.onHand === null ? 'Save Initial Stock' : 'Confirm Adjustment'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
