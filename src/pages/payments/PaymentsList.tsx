import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { paymentsApi } from '@/lib/api/payments';
import { PaymentRecord, PaymentQueryParams } from '@/types';
import { DataTable, Column } from '@/components/tables/DataTable';
import { PaymentStatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { RefreshButton } from '@/components/common/RefreshButton';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/forms/Input';
import { Select } from '@/components/forms/Select';
import { ErrorState } from '@/components/common/ErrorState';
import { formatCurrency, formatDate } from '@/lib/utils';
import {
  CreditCard,
  Search,
  Filter,
  Eye,
  CheckCircle2,
  Clock,
  XCircle,
  RotateCcw,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Calendar,
  AlertCircle,
} from 'lucide-react';

export const PaymentsList: React.FC = () => {
  const navigate = useNavigate();

  const [searchInput, setSearchInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedPayment, setSelectedPayment] = useState<PaymentRecord | null>(null);

  const [queryParams, setQueryParams] = useState<PaymentQueryParams>({
    page: 1,
    limit: 20,
    search: '',
    paymentStatus: 'ALL',
    provider: 'ALL',
    currency: 'ALL',
    orderNumber: '',
    startDate: '',
    endDate: '',
  });

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ['admin-payments', queryParams],
    queryFn: () => paymentsApi.listPayments(queryParams),
  });

  const payments = data?.payments || [];
  const pagination = data?.pagination;

  const handleCopy = (e: React.MouseEvent, text: string, id: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // KPI Calculations across current payments dataset
  const kpis = useMemo(() => {
    const total = pagination?.totalCount || payments.length;
    let successful = 0;
    let pending = 0;
    let failed = 0;
    let refunded = 0;

    payments.forEach((p) => {
      const status = p.paymentStatus?.toUpperCase();
      if (status === 'PAID' || status === 'APPROVED') successful++;
      else if (status === 'PENDING') pending++;
      else if (status === 'FAILED') failed++;
      else if (status === 'REFUNDED' || status === 'PARTIALLY_REFUNDED') refunded++;
    });

    return { total, successful, pending, failed, refunded };
  }, [payments, pagination]);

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
      paymentStatus: 'ALL',
      provider: 'ALL',
      currency: 'ALL',
      orderNumber: '',
      startDate: '',
      endDate: '',
    });
  };

  const hasActiveFilters =
    Boolean(queryParams.search) ||
    queryParams.paymentStatus !== 'ALL' ||
    queryParams.provider !== 'ALL' ||
    queryParams.currency !== 'ALL' ||
    Boolean(queryParams.orderNumber) ||
    Boolean(queryParams.startDate) ||
    Boolean(queryParams.endDate);

  const columns: Column<PaymentRecord>[] = [
    {
      key: 'paymentId',
      header: 'Payment ID',
      width: '150px',
      render: (payment) => (
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-xs text-amber-500 font-semibold truncate max-w-[100px]">
            {payment.id}
          </span>
          <button
            type="button"
            onClick={(e) => handleCopy(e, payment.id, `pay-${payment.id}`)}
            className="p-1 text-muted hover:text-primary transition-colors rounded"
            title="Copy Payment ID"
          >
            {copiedId === `pay-${payment.id}` ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      ),
    },
    {
      key: 'orderNumber',
      header: 'Order Number',
      width: '170px',
      render: (payment) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (payment.orderId) navigate(`/orders/${payment.orderId}`);
          }}
          className="font-mono text-xs font-bold text-primary hover:text-amber-500 transition-colors flex items-center gap-1"
        >
          <span>{payment.orderNumber || '—'}</span>
          <ExternalLink className="w-3 h-3 text-muted" />
        </button>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      width: '200px',
      render: (payment) => (
        <div className="flex flex-col min-w-0">
          <span className="font-semibold text-xs text-primary truncate">
            {payment.customerName || 'Guest Customer'}
          </span>
          <span className="text-[11px] text-muted truncate">{payment.customerEmail || '—'}</span>
        </div>
      ),
    },
    {
      key: 'provider',
      header: 'Gateway',
      width: '120px',
      render: (payment) => (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-mono font-semibold uppercase bg-zinc-800 text-zinc-300 border border-zinc-700">
          <CreditCard className="w-3 h-3 text-amber-500" />
          {payment.provider || 'PAYPAL'}
        </span>
      ),
    },
    {
      key: 'captureId',
      header: 'Capture / Tx ID',
      width: '170px',
      render: (payment) => {
        const txId = payment.providerCaptureId || payment.providerOrderId || '—';
        return (
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[11px] text-zinc-300 truncate max-w-[120px]">
              {txId}
            </span>
            {txId !== '—' && (
              <button
                type="button"
                onClick={(e) => handleCopy(e, txId, `tx-${payment.id}`)}
                className="p-1 text-muted hover:text-primary transition-colors rounded"
                title="Copy Transaction ID"
              >
                {copiedId === `tx-${payment.id}` ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>
        );
      },
    },
    {
      key: 'amount',
      header: 'Amount',
      width: '120px',
      render: (payment) => (
        <span className="font-bold text-xs font-serif-luxury text-primary">
          {formatCurrency(Number(payment.amount), payment.currency)}
        </span>
      ),
    },
    {
      key: 'currency',
      header: 'Currency',
      width: '90px',
      render: (payment) => (
        <span className="text-[11px] font-mono font-medium text-muted">
          {payment.currency}
        </span>
      ),
    },
    {
      key: 'paymentStatus',
      header: 'Status',
      width: '140px',
      render: (payment) => <PaymentStatusBadge status={payment.paymentStatus} size="sm" />,
    },
    {
      key: 'date',
      header: 'Date / Timestamp',
      width: '150px',
      render: (payment) => (
        <span className="text-xs text-muted">
          {formatDate(payment.paidAt || payment.createdAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      width: '90px',
      className: 'text-right',
      render: (payment) => (
        <div className="flex items-center justify-end">
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedPayment(payment);
            }}
            leftIcon={<Eye className="w-3.5 h-3.5 text-amber-500" />}
            className="text-xs text-secondary hover:text-amber-500"
          >
            Details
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
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-primary font-serif-luxury tracking-wide">
                Payments
              </h1>
              <p className="text-xs text-muted mt-0.5">
                Review payment gateway authorizations, transaction capture IDs, and financial settlement logs.
              </p>
            </div>
          </div>
        </div>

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
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="p-4 rounded-2xl bg-surface border border-theme shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-muted uppercase tracking-wider font-mono">
              Total Recorded
            </span>
            <CreditCard className="w-4 h-4 text-secondary" />
          </div>
          <p className="text-2xl font-bold font-serif-luxury text-primary mt-2">
            {kpis.total}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-theme shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider font-mono">
              Successful / Paid
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold font-serif-luxury text-emerald-400 mt-2">
            {kpis.successful}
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
            <span className="text-[11px] font-semibold text-rose-400 uppercase tracking-wider font-mono">
              Failed
            </span>
            <XCircle className="w-4 h-4 text-rose-400" />
          </div>
          <p className="text-2xl font-bold font-serif-luxury text-rose-400 mt-2">
            {kpis.failed}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-theme shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider font-mono">
              Refunded
            </span>
            <AlertCircle className="w-4 h-4 text-zinc-400" />
          </div>
          <p className="text-2xl font-bold font-serif-luxury text-zinc-400 mt-2">
            {kpis.refunded}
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
              placeholder="Search by Payment ID, Order Number, Capture ID, or Customer..."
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

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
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
                { value: 'ALL', label: 'All Statuses' },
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
              Provider
            </label>
            <Select
              value={queryParams.provider || 'ALL'}
              onChange={(e) =>
                setQueryParams((prev) => ({ ...prev, provider: e.target.value, page: 1 }))
              }
              options={[
                { value: 'ALL', label: 'All Gateways' },
                { value: 'PAYPAL', label: 'PayPal' },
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
          title="Failed to Load Payments"
          message="Could not retrieve the payment records from the server. Please retry."
          onRetry={() => refetch()}
        />
      )}

      {/* Payments Data Table */}
      {!isError && (
        <DataTable
          columns={columns}
          data={payments}
          isLoading={isLoading}
          pagination={pagination}
          onPageChange={(page) => setQueryParams((prev) => ({ ...prev, page }))}
          onLimitChange={(limit) => setQueryParams((prev) => ({ ...prev, limit, page: 1 }))}
          onRowClick={(payment) => setSelectedPayment(payment)}
          emptyTitle="No Payments Found"
          emptyDescription={
            hasActiveFilters
              ? 'No payment transactions match your filters.'
              : 'There are currently no recorded payment transactions.'
          }
          emptyIcon={CreditCard}
          emptyActionText={hasActiveFilters ? 'Clear Filters' : undefined}
          onEmptyAction={hasActiveFilters ? handleResetFilters : undefined}
        />
      )}

      {/* Payment Detail Modal */}
      {selectedPayment && (
        <Modal
          isOpen={Boolean(selectedPayment)}
          onClose={() => setSelectedPayment(null)}
          title="Payment Transaction Details"
          subtitle={`Reference ID: ${selectedPayment.id}`}
          maxWidth="lg"
        >
          <div className="space-y-5 text-xs">
            {/* Top Status & Amount Banner */}
            <div className="p-4 rounded-2xl bg-surface-subtle border border-theme flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-mono text-muted uppercase block">Settled Amount</span>
                <span className="text-2xl font-bold font-serif-luxury text-amber-500">
                  {formatCurrency(Number(selectedPayment.amount), selectedPayment.currency)}
                </span>
              </div>
              <PaymentStatusBadge status={selectedPayment.paymentStatus} />
            </div>

            {/* Transaction Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl bg-surface border border-theme space-y-1">
                <span className="text-[10px] font-mono uppercase text-muted block">Associated Order</span>
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-primary">
                    {selectedPayment.orderNumber || '—'}
                  </span>
                  {selectedPayment.orderId && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPayment(null);
                        navigate(`/orders/${selectedPayment.orderId}`);
                      }}
                      className="text-amber-500 hover:text-amber-400 font-semibold flex items-center gap-1 text-[11px]"
                    >
                      <span>Open Order</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-surface border border-theme space-y-1">
                <span className="text-[10px] font-mono uppercase text-muted block">Payment Gateway</span>
                <span className="font-semibold text-primary uppercase">
                  {selectedPayment.provider} ({selectedPayment.paymentMethod || 'paypal'})
                </span>
              </div>

              {selectedPayment.providerOrderId && (
                <div className="p-3.5 rounded-xl bg-surface border border-theme space-y-1">
                  <span className="text-[10px] font-mono uppercase text-muted block">PayPal Order ID</span>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-zinc-300 truncate">
                      {selectedPayment.providerOrderId}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleCopy(e, selectedPayment.providerOrderId!, 'modal-payOrderId')}
                      className="p-1 text-muted hover:text-primary transition-colors"
                      title="Copy"
                    >
                      {copiedId === 'modal-payOrderId' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {selectedPayment.providerCaptureId && (
                <div className="p-3.5 rounded-xl bg-surface border border-theme space-y-1">
                  <span className="text-[10px] font-mono uppercase text-muted block">PayPal Capture / Tx ID</span>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-zinc-300 truncate">
                      {selectedPayment.providerCaptureId}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleCopy(e, selectedPayment.providerCaptureId!, 'modal-captureId')}
                      className="p-1 text-muted hover:text-primary transition-colors"
                      title="Copy"
                    >
                      {copiedId === 'modal-captureId' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-surface border border-theme space-y-1">
                <span className="text-[10px] font-mono uppercase text-muted block">Customer</span>
                <span className="font-medium text-primary block truncate">
                  {selectedPayment.customerName || '—'}
                </span>
                <span className="text-muted block truncate text-[11px]">
                  {selectedPayment.customerEmail || '—'}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-surface border border-theme space-y-1">
                <span className="text-[10px] font-mono uppercase text-muted block">Timestamp</span>
                <span className="text-zinc-300 block">
                  {formatDate(selectedPayment.paidAt || selectedPayment.createdAt)}
                </span>
              </div>
            </div>

            {/* Failure Reason if Failed */}
            {selectedPayment.failureReason && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 space-y-1">
                <span className="font-semibold block uppercase tracking-wide text-[10px]">Failure Reason</span>
                <p className="leading-relaxed">{selectedPayment.failureReason}</p>
              </div>
            )}

            {/* Backend Compliance Notice */}
            <div className="p-3 rounded-xl bg-surface-subtle border border-theme text-muted text-[11px] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>
                Payment state is authoritative and secured via backend PayPal v2 server-side verification and webhooks.
              </span>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-theme">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedPayment(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
