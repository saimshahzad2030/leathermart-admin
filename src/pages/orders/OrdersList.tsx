import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ordersApi } from '@/lib/api/orders';
import { Order, OrderQueryParams, OrderStatus, PaymentStatus } from '@/types';
import { DataTable, Column } from '@/components/tables/DataTable';
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { RefreshButton } from '@/components/common/RefreshButton';
import { Input } from '@/components/forms/Input';
import { Select } from '@/components/forms/Select';
import { ErrorState } from '@/components/common/ErrorState';
import { formatCurrency, formatDate } from '@/lib/utils';
import {
  ShoppingBag,
  Search,
  Filter,
  Eye,
  Clock,
  CheckCircle2,
  Package,
  Truck,
  XCircle,
  AlertTriangle,
  RotateCcw,
  Copy,
  Check,
} from 'lucide-react';

export const OrdersList: React.FC = () => {
  const navigate = useNavigate();

  // Search input state (instant) and query params state
  const [searchInput, setSearchInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [queryParams, setQueryParams] = useState<OrderQueryParams>({
    page: 1,
    limit: 20,
    search: '',
    orderStatus: 'ALL',
    paymentStatus: 'ALL',
    market: 'ALL',
    currency: 'ALL',
    paymentMethod: 'ALL',
    requiresAttention: 'ALL',
    startDate: '',
    endDate: '',
  });

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ['admin-orders', queryParams],
    queryFn: () => ordersApi.listOrders(queryParams),
  });

  const orders = data?.orders || [];
  const pagination = data?.pagination;

  // Handle Copy Order Number
  const handleCopyOrderNumber = (e: React.MouseEvent, orderNumber: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(orderNumber);
    setCopiedId(orderNumber);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // KPI Calculations across current dataset
  const kpis = useMemo(() => {
    const total = pagination?.totalCount || orders.length;
    let pending = 0;
    let confirmed = 0;
    let processing = 0;
    let delivered = 0;
    let cancelled = 0;

    orders.forEach((o) => {
      const status = o.orderStatus?.toUpperCase();
      if (status === 'PENDING') pending++;
      else if (status === 'CONFIRMED') confirmed++;
      else if (status === 'PROCESSING') processing++;
      else if (status === 'DELIVERED') delivered++;
      else if (status === 'CANCELLED') cancelled++;
    });

    return { total, pending, confirmed, processing, delivered, cancelled };
  }, [orders, pagination]);

  // Handle Search Submission
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setQueryParams((prev) => ({ ...prev, search: searchInput.trim(), page: 1 }));
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setQueryParams({
      page: 1,
      limit: 20,
      search: '',
      orderStatus: 'ALL',
      paymentStatus: 'ALL',
      market: 'ALL',
      currency: 'ALL',
      paymentMethod: 'ALL',
      requiresAttention: 'ALL',
      startDate: '',
      endDate: '',
    });
  };

  const hasActiveFilters =
    Boolean(queryParams.search) ||
    queryParams.orderStatus !== 'ALL' ||
    queryParams.paymentStatus !== 'ALL' ||
    queryParams.currency !== 'ALL' ||
    queryParams.paymentMethod !== 'ALL' ||
    queryParams.requiresAttention !== 'ALL' ||
    Boolean(queryParams.startDate) ||
    Boolean(queryParams.endDate);

  // Table Columns
  const columns: Column<Order>[] = [
    {
      key: 'orderNumber',
      header: 'Order Number',
      width: '180px',
      render: (order) => (
        <div className="flex items-center gap-2">
          <span className="font-mono font-bold text-xs text-amber-500 tracking-wider">
            {order.orderNumber}
          </span>
          <button
            type="button"
            onClick={(e) => handleCopyOrderNumber(e, order.orderNumber)}
            className="p-1 text-muted hover:text-primary transition-colors rounded-md"
            title="Copy Order Number"
          >
            {copiedId === order.orderNumber ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      width: '220px',
      render: (order) => (
        <div className="flex flex-col min-w-0">
          <span className="font-semibold text-xs text-primary truncate">{order.customerName}</span>
          <span className="text-[11px] text-muted truncate">{order.customerEmail}</span>
          {order.customerPhone && (
            <span className="text-[10px] text-zinc-500 truncate">{order.customerPhone}</span>
          )}
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Date Placed',
      width: '140px',
      render: (order) => (
        <div className="flex flex-col text-xs text-muted">
          <span>{formatDate(order.createdAt)}</span>
        </div>
      ),
    },
    {
      key: 'items',
      header: 'Items',
      width: '90px',
      render: (order) => {
        const count = order.items?.reduce((sum, item) => sum + (item.quantity || 1), 0) || 0;
        return (
          <span className="px-2 py-0.5 rounded-full text-xs font-mono font-medium bg-surface-subtle border border-theme text-muted">
            {count} {count === 1 ? 'item' : 'items'}
          </span>
        );
      },
    },
    {
      key: 'total',
      header: 'Total Amount',
      width: '130px',
      render: (order) => (
        <div className="flex flex-col">
          <span className="font-bold text-xs font-serif-luxury text-primary">
            {formatCurrency(Number(order.totalAmount), order.currency)}
          </span>
        </div>
      ),
    },
    {
      key: 'currency',
      header: 'Market / Cur.',
      width: '110px',
      render: (order) => (
        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono uppercase bg-zinc-800/60 text-zinc-300 border border-zinc-700/60">
          {order.market || 'GLOBAL'} ({order.currency})
        </span>
      ),
    },
    {
      key: 'paymentStatus',
      header: 'Payment',
      width: '130px',
      render: (order) => (
        <div className="flex flex-col items-start gap-1">
          <PaymentStatusBadge status={order.paymentStatus} size="sm" />
          {order.payments?.[0]?.provider && (
            <span className="text-[10px] font-mono text-zinc-500 uppercase">
              {order.payments[0].provider}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'orderStatus',
      header: 'Order Status',
      width: '150px',
      render: (order) => (
        <div className="flex flex-col items-start gap-1">
          <OrderStatusBadge status={order.orderStatus} size="sm" />
          {order.requiresManualReview && (
            <span className="inline-flex items-center gap-1 text-[10px] text-amber-400 font-semibold uppercase animate-pulse">
              <AlertTriangle className="w-3 h-3 text-amber-400" />
              Manual Review
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      width: '110px',
      className: 'text-right',
      render: (order) => (
        <div className="flex items-center justify-end">
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/orders/${order.id}`);
            }}
            leftIcon={<Eye className="w-3.5 h-3.5 text-amber-500" />}
            className="text-xs text-secondary hover:text-amber-500"
          >
            View
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shadow-xs">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-primary font-serif-luxury tracking-wide">
                Orders
              </h1>
              <p className="text-xs text-muted mt-0.5">
                Review, process, and track customer garment orders and real-time payment states across global markets.
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5">
          <RefreshButton
            onRefresh={() => refetch()}
            isRefreshing={isFetching}
            size="sm"
            label="Refresh"
          />
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="p-4 rounded-2xl bg-surface border border-theme shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-muted uppercase tracking-wider font-mono">
              Total Orders
            </span>
            <Package className="w-4 h-4 text-secondary" />
          </div>
          <p className="text-2xl font-bold font-serif-luxury text-primary mt-2">
            {kpis.total}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-theme shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-amber-500 uppercase tracking-wider font-mono">
              Pending
            </span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-bold font-serif-luxury text-amber-500 mt-2">
            {kpis.pending}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-theme shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-sky-400 uppercase tracking-wider font-mono">
              Confirmed
            </span>
            <CheckCircle2 className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-2xl font-bold font-serif-luxury text-sky-400 mt-2">
            {kpis.confirmed}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-theme shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider font-mono">
              Processing
            </span>
            <Truck className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold font-serif-luxury text-amber-400 mt-2">
            {kpis.processing}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-theme shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider font-mono">
              Completed
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold font-serif-luxury text-emerald-400 mt-2">
            {kpis.delivered}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-theme shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-rose-400 uppercase tracking-wider font-mono">
              Cancelled
            </span>
            <XCircle className="w-4 h-4 text-rose-400" />
          </div>
          <p className="text-2xl font-bold font-serif-luxury text-rose-400 mt-2">
            {kpis.cancelled}
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl bg-surface border border-theme shadow-xs space-y-3.5">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by order number (e.g. AA-), customer name, or email..."
              className="pl-10 text-xs"
            />
          </div>

          <Button type="submit" variant="primary" size="sm" className="shrink-0">
            Search
          </Button>

          {hasActiveFilters && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetFilters}
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
              className="shrink-0 text-muted hover:text-primary"
            >
              Reset
            </Button>
          )}
        </form>

        {/* Filter Dropdowns Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
          <div>
            <label className="block text-[10px] uppercase font-mono text-muted mb-1">
              Order Status
            </label>
            <Select
              value={queryParams.orderStatus || 'ALL'}
              onChange={(e) =>
                setQueryParams((prev) => ({ ...prev, orderStatus: e.target.value, page: 1 }))
              }
              options={[
                { value: 'ALL', label: 'All Orders' },
                { value: 'PENDING', label: 'Pending' },
                { value: 'CONFIRMED', label: 'Confirmed' },
                { value: 'PROCESSING', label: 'Processing' },
                { value: 'SHIPPED', label: 'Shipped' },
                { value: 'DELIVERED', label: 'Delivered' },
                { value: 'CANCELLED', label: 'Cancelled' },
                { value: 'REFUNDED', label: 'Refunded' },
              ]}
              className="text-xs"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase font-mono text-muted mb-1">
              Payment Status
            </label>
            <Select
              value={queryParams.paymentStatus || 'ALL'}
              onChange={(e) =>
                setQueryParams((prev) => ({ ...prev, paymentStatus: e.target.value, page: 1 }))
              }
              options={[
                { value: 'ALL', label: 'All Payments' },
                { value: 'PAID', label: 'Paid' },
                { value: 'APPROVED', label: 'Approved' },
                { value: 'PENDING', label: 'Pending' },
                { value: 'FAILED', label: 'Failed' },
                { value: 'CANCELLED', label: 'Cancelled' },
                { value: 'REFUNDED', label: 'Refunded' },
              ]}
              className="text-xs"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase font-mono text-muted mb-1">
              Currency
            </label>
            <Select
              value={queryParams.currency || 'ALL'}
              onChange={(e) =>
                setQueryParams((prev) => ({ ...prev, currency: e.target.value, page: 1 }))
              }
              options={[
                { value: 'ALL', label: 'All Currencies' },
                { value: 'EUR', label: 'EUR (€)' },
                { value: 'USD', label: 'USD ($)' },
                { value: 'GBP', label: 'GBP (£)' },
                { value: 'PKR', label: 'PKR (₨)' },
              ]}
              className="text-xs"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase font-mono text-muted mb-1">
              Payment Method
            </label>
            <Select
              value={queryParams.paymentMethod || 'ALL'}
              onChange={(e) =>
                setQueryParams((prev) => ({ ...prev, paymentMethod: e.target.value, page: 1 }))
              }
              options={[
                { value: 'ALL', label: 'All Methods' },
                { value: 'PAYPAL', label: 'PayPal Gateway' },
              ]}
              className="text-xs"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase font-mono text-muted mb-1">
              Attention Required
            </label>
            <Select
              value={String(queryParams.requiresAttention ?? 'ALL')}
              onChange={(e) =>
                setQueryParams((prev) => ({ ...prev, requiresAttention: e.target.value, page: 1 }))
              }
              options={[
                { value: 'ALL', label: 'All Orders' },
                { value: 'true', label: 'Manual Review Only' },
              ]}
              className="text-xs"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase font-mono text-muted mb-1">
              From Date
            </label>
            <Input
              type="date"
              value={queryParams.startDate || ''}
              onChange={(e) =>
                setQueryParams((prev) => ({ ...prev, startDate: e.target.value, page: 1 }))
              }
              className="text-xs py-1.5"
            />
          </div>
        </div>
      </div>

      {/* Error State */}
      {isError && (
        <ErrorState
          title="Failed to Load Orders"
          message="Could not retrieve the orders roster from the server. Please check connection and retry."
          onRetry={() => refetch()}
        />
      )}

      {/* Orders Data Table */}
      {!isError && (
        <DataTable
          columns={columns}
          data={orders}
          isLoading={isLoading}
          pagination={pagination}
          onPageChange={(page) => setQueryParams((prev) => ({ ...prev, page }))}
          onLimitChange={(limit) => setQueryParams((prev) => ({ ...prev, limit, page: 1 }))}
          onRowClick={(order) => navigate(`/orders/${order.id}`)}
          emptyTitle="No Orders Found"
          emptyDescription={
            hasActiveFilters
              ? 'No orders match your filter criteria. Try clearing search filters.'
              : 'There are currently no customer orders in the system.'
          }
          emptyIcon={ShoppingBag}
          emptyActionText={hasActiveFilters ? 'Clear Filters' : undefined}
          onEmptyAction={hasActiveFilters ? handleResetFilters : undefined}
        />
      )}
    </div>
  );
};
