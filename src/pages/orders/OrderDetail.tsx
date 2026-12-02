import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ordersApi } from '@/lib/api/orders';
import { inventoryApi, RestockOrderItemPayload } from '@/lib/api/inventory';
import { OrderStatus } from '@/types';
import { OrderStatusBadge, PaymentStatusBadge, Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { RefreshButton } from '@/components/common/RefreshButton';
import { Modal } from '@/components/common/Modal';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Select } from '@/components/forms/Select';
import { Textarea } from '@/components/forms/Textarea';
import { ErrorState } from '@/components/common/ErrorState';
import { TableSkeleton } from '@/components/common/Skeleton';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { parseApiError } from '@/lib/apiErrors';
import { formatCurrency, formatDate } from '@/lib/utils';
import {
  ArrowLeft,
  ShoppingBag,
  CreditCard,
  Truck,
  MapPin,
  User,
  Mail,
  Phone,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Copy,
  Check,
  ExternalLink,
  Edit,
  History,
  Lock,
  Layers,
  FileText,
} from 'lucide-react';

export const OrderDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const isSuperAdmin = hasRole(['super_admin']);

  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<OrderStatus | ''>('');
  const [statusNote, setStatusNote] = useState('');
  const [confirmStatusChange, setConfirmStatusChange] = useState<OrderStatus | null>(null);
  const [restockModalOpen, setRestockModalOpen] = useState(false);
  const [restockNote, setRestockNote] = useState('');
  const [partialReturnQty, setPartialReturnQty] = useState<Record<string, number>>({});
  const [restockFormError, setRestockFormError] = useState<string | null>(null);

  const { data: order, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['admin-order', id],
    queryFn: () => ordersApi.getOrderById(id!),
    enabled: Boolean(id),
  });

  const handleCopy = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Status Update Mutation
  const updateStatusMutation = useMutation({
    mutationFn: ({ status, note }: { status: OrderStatus; note?: string }) =>
      ordersApi.updateOrderStatus(id!, status, note),
    onSuccess: (updatedOrder) => {
      queryClient.setQueryData(['admin-order', id], updatedOrder);
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      toast.success(
        `Order ${updatedOrder.orderNumber} status changed to ${updatedOrder.orderStatus}.`,
        'Status Updated'
      );
      setStatusModalOpen(false);
      setConfirmStatusChange(null);
      setStatusNote('');
    },
    onError: (err: any) => {
      const parsed = parseApiError(err, 'Failed to update order status.');
      toast.error(parsed.message, 'Update Failed');
    },
  });

  const { data: orderMovements = [] } = useQuery({
    queryKey: ['admin-order-movements', id],
    queryFn: () => inventoryApi.getMovements({ orderId: id!, limit: 20 }),
    enabled: Boolean(id && isSuperAdmin && order),
  });

  // Manual Restock Mutation (SUPER_ADMIN ONLY)
  const restockMutation = useMutation({
    mutationFn: ({ note, items }: { note: string; items?: RestockOrderItemPayload[] }) =>
      inventoryApi.restockOrder(id!, note, items),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin-order', id] });
      queryClient.invalidateQueries({ queryKey: ['admin-order-movements', id] });
      queryClient.invalidateQueries({ queryKey: ['admin-inventory-overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin-inventory-movements'] });
      toast.success(
        `Restocked ${res?.restockedItems ?? 0} item(s) for order ${order?.orderNumber}.`,
        'Inventory Restocked'
      );
      setRestockModalOpen(false);
      setRestockNote('');
      setPartialReturnQty({});
      setRestockFormError(null);
    },
    onError: (err: any) => {
      const parsed = parseApiError(err, 'Unable to restock order inventory.');
      setRestockFormError(parsed.message);
      toast.error(parsed.message, 'Restock Failed');
    },
  });

  const normalizedOrderStatus = String(order?.orderStatus || '').toUpperCase();
  const normalizedPaymentStatus = String(order?.paymentStatus || '').toUpperCase();
  const alreadyRestocked = orderMovements.some((m) => m.type === 'ORDER_REFUND_RESTOCK');
  const isPartialRefund = normalizedPaymentStatus === 'PARTIALLY_REFUNDED';

  const canManualRestock =
    isSuperAdmin &&
    Boolean(order) &&
    !alreadyRestocked &&
    ['CANCELLED', 'REFUNDED'].includes(normalizedOrderStatus) &&
    ['PAID', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes(normalizedPaymentStatus);

  const handleOpenRestockModal = () => {
    if (!order || !canManualRestock) return;
    setRestockNote('');
    setRestockFormError(null);
    if (isPartialRefund) {
      const initialMap: Record<string, number> = {};
      (order.items || []).forEach((item: any) => {
        if (item.productId) {
          const key = `${item.productId}::${item.variantId || ''}`;
          initialMap[key] = 0;
        }
      });
      setPartialReturnQty(initialMap);
    }
    setRestockModalOpen(true);
  };

  const handleConfirmRestock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!order || !canManualRestock) return;
    setRestockFormError(null);

    const note =
      restockNote.trim() ||
      (isPartialRefund
        ? `Partial-refund manual restock for order ${order.orderNumber}.`
        : `Manual Super Admin restock for ${normalizedOrderStatus} order ${order.orderNumber}.`);

    if (isPartialRefund) {
      const selectedItems: RestockOrderItemPayload[] = [];
      for (const [key, qty] of Object.entries(partialReturnQty)) {
        const cleanQty = Math.floor(Number(qty) || 0);
        if (cleanQty > 0) {
          const [productId, variantIdRaw] = key.split('::');
          selectedItems.push({
            productId,
            variantId: variantIdRaw || null,
            quantity: cleanQty,
          });
        }
      }
      if (selectedItems.length === 0) {
        setRestockFormError('Specify at least 1 returned item quantity to restock.');
        return;
      }
      restockMutation.mutate({ note, items: selectedItems });
      return;
    }

    restockMutation.mutate({ note });
  };

  const handleOpenStatusModal = () => {
    if (!order) return;
    setSelectedStatus(order.orderStatus);
    setStatusNote('');
    setStatusModalOpen(true);
  };

  const handleTriggerStatusChange = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStatus || selectedStatus === order?.orderStatus) {
      setStatusModalOpen(false);
      return;
    }

    // Confirmation for critical transitions
    if (selectedStatus === 'CANCELLED' || selectedStatus === 'REFUNDED') {
      setConfirmStatusChange(selectedStatus);
    } else {
      updateStatusMutation.mutate({
        status: selectedStatus,
        note: statusNote,
      });
    }
  };

  const handleConfirmCriticalTransition = () => {
    if (!confirmStatusChange) return;
    updateStatusMutation.mutate({
      status: confirmStatusChange,
      note: statusNote,
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto pb-16">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate('/orders')}>
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to Orders
          </Button>
        </div>
        <div className="p-8 rounded-2xl bg-surface border border-theme">
          <TableSkeleton rows={8} cols={4} />
        </div>
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto pb-16">
        <Button variant="ghost" size="sm" onClick={() => navigate('/orders')}>
          <ArrowLeft className="w-4 h-4 mr-1" /> Back to Orders
        </Button>
        <ErrorState
          title="Order Not Found"
          message="Could not load details for this order. It may have been archived or does not exist."
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const primaryPayment = order.payments?.[0];
  const itemsCount = order.items?.reduce((sum, item) => sum + (item.quantity || 1), 0) || 0;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Top Breadcrumb & Action Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/orders')}
            className="text-muted hover:text-primary"
          >
            <ArrowLeft className="w-4 h-4 mr-1.5" /> Orders
          </Button>
          <span className="text-zinc-600">/</span>
          <span className="font-mono text-xs font-bold text-amber-500 tracking-wider">
            {order.orderNumber}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <RefreshButton
            onRefresh={() => refetch()}
            isRefreshing={isFetching}
            size="sm"
            label="Refresh"
          />

          {isSuperAdmin ? (
            <>
              {alreadyRestocked && (
                <Badge variant="emerald">Inventory Restocked</Badge>
              )}
              {canManualRestock && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleOpenRestockModal}
                  disabled={restockMutation.isPending}
                >
                  {isPartialRefund ? 'Restock Returned Items' : 'Restock Items'}
                </Button>
              )}
              <Button
                variant="primary"
                size="sm"
                onClick={handleOpenStatusModal}
                leftIcon={<Edit className="w-4 h-4" />}
              >
                Update Status
              </Button>
            </>
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-subtle border border-theme text-[11px] text-muted">
              <Lock className="w-3.5 h-3.5 text-zinc-400" />
              <span>Read-only access (Super Admin required to alter status)</span>
            </div>
          )}
        </div>
      </div>

      {/* Manual Review / Attention Alert Banner */}
      {order.requiresManualReview && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3.5 text-amber-400 shadow-xs animate-in fade-in">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-400" />
          <div className="flex-1 text-xs space-y-1">
            <h4 className="font-bold uppercase tracking-wider">
              Manual Inventory Review Required
            </h4>
            <p className="text-amber-300/90 leading-relaxed">
              {order.manualReviewReason ||
                'This order was paid after reservation expiry or involves allocated atelier stock. Please inspect stock levels before dispatching.'}
            </p>
          </div>
        </div>
      )}

      {/* Hero Overview Header Card */}
      <div className="p-6 rounded-3xl bg-surface border border-theme shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-bold font-serif-luxury tracking-wide text-primary">
                {order.orderNumber}
              </h1>
              <button
                type="button"
                onClick={() => handleCopy(order.orderNumber, 'orderNumber')}
                className="p-1.5 text-muted hover:text-primary transition-colors rounded-lg bg-surface-subtle border border-theme"
                title="Copy Order Number"
              >
                {copiedField === 'orderNumber' ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
              <OrderStatusBadge status={order.orderStatus} />
              <PaymentStatusBadge status={order.paymentStatus} />
            </div>

            <p className="text-xs text-muted flex items-center gap-4 flex-wrap">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-secondary" /> Placed on{' '}
                {formatDate(order.createdAt)}
              </span>
              <span>•</span>
              <span className="font-mono text-zinc-400">
                Market: {order.market || 'GLOBAL'} ({order.currency})
              </span>
              <span>•</span>
              <span>
                {itemsCount} {itemsCount === 1 ? 'Garment piece' : 'Garment pieces'}
              </span>
            </p>
          </div>

          {/* Grand Total Highlight Badge */}
          <div className="flex lg:flex-col items-baseline lg:items-end justify-between border-t lg:border-t-0 border-theme pt-4 lg:pt-0">
            <span className="text-[11px] font-mono text-muted uppercase tracking-wider">
              Grand Total
            </span>
            <div className="text-2xl sm:text-3xl font-bold font-serif-luxury text-amber-500 tracking-wide">
              {formatCurrency(Number(order.totalAmount), order.currency)}
            </div>
            <span className="text-[10px] font-mono text-zinc-500">
              Tax & Express Courier Included
            </span>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 8 Columns: Products & Financial Breakdown */}
        <div className="lg:col-span-8 space-y-6">
          {/* Ordered Products Card */}
          <div className="rounded-3xl bg-surface border border-theme shadow-xs overflow-hidden">
            <div className="p-5 border-b border-theme flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-4 h-4 text-amber-500" />
                <h3 className="text-sm font-semibold text-primary font-serif-luxury tracking-wide">
                  Ordered Garments & Silhouettes
                </h3>
              </div>
              <span className="text-xs font-mono text-muted">
                {order.items?.length || 0} unique lines
              </span>
            </div>

            <div className="divide-y divide-theme">
              {order.items?.map((item, idx) => {
                const customizationNote =
                  typeof item.customizationNote === 'string' && item.customizationNote.trim().length > 0
                    ? item.customizationNote.trim()
                    : null;

                return (
                  <div
                    key={item.id || `${item.productId || 'item'}-${idx}`}
                    className="p-5 bg-surface-hover transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
                      <div className="flex items-start gap-4 min-w-0 flex-1">
                        {/* Product Thumbnail */}
                        <div className="w-16 h-20 rounded-xl bg-zinc-900 border border-theme overflow-hidden shrink-0 flex items-center justify-center">
                          {item.productImage ? (
                            <img
                              src={item.productImage}
                              alt={item.productName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ShoppingBag className="w-6 h-6 text-zinc-600" />
                          )}
                        </div>

                        <div className="space-y-1 min-w-0 flex-1">
                          <h4 className="font-semibold text-sm text-primary font-serif-luxury">
                            {item.productName}
                          </h4>
                          <div className="flex items-center gap-2 flex-wrap text-xs text-muted">
                            {item.sku && (
                              <>
                                <span className="font-mono text-[11px] text-zinc-400">
                                  SKU: {item.sku}
                                </span>
                                <span>•</span>
                              </>
                            )}
                            <span>
                              Size: <strong className="text-primary">{item.size || 'Standard'}</strong>
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1.5">
                              Color: <strong className="text-primary">{item.color || 'Classic'}</strong>
                              {item.colorHex && (
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-theme shrink-0"
                                  style={{ backgroundColor: item.colorHex }}
                                />
                              )}
                            </span>
                          </div>

                          {customizationNote && (
                            <div
                              className="mt-2.5 p-3 rounded-xl bg-surface-subtle border border-gold space-y-1"
                              data-testid={`order-item-customization-note-${item.id || idx}`}
                            >
                              <div className="flex items-center gap-1.5 text-[10px] font-mono font-semibold uppercase tracking-wider text-amber-500">
                                <FileText className="w-3 h-3 shrink-0" />
                                <span>Customer Customization Request</span>
                              </div>
                              <p className="text-xs text-primary leading-relaxed whitespace-pre-wrap break-words">
                                {customizationNote}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Quantity & Price */}
                      <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto text-xs shrink-0">
                        <span className="text-muted">
                          Qty: <strong className="text-primary font-mono">{item.quantity}</strong> ×{' '}
                          {formatCurrency(Number(item.unitPrice), order.currency)}
                        </span>
                        <span className="font-bold text-sm font-serif-luxury text-primary sm:mt-1">
                          {formatCurrency(Number(item.totalPrice), order.currency)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Financial Summary Breakdown */}
            <div className="p-6 bg-surface-subtle/50 border-t border-theme space-y-3 text-xs">
              <div className="flex items-center justify-between text-muted">
                <span>Garment Subtotal</span>
                <span className="font-mono font-medium text-primary">
                  {formatCurrency(Number(order.subtotal), order.currency)}
                </span>
              </div>

              <div className="flex items-center justify-between text-muted">
                <span>Insured International Courier</span>
                <span className="font-mono font-medium text-primary">
                  {Number(order.shippingAmount) === 0
                    ? 'COMPLIMENTARY'
                    : formatCurrency(Number(order.shippingAmount), order.currency)}
                </span>
              </div>

              {Number(order.taxAmount) > 0 && (
                <div className="flex items-center justify-between text-muted">
                  <span>Customs & Value Added Tax (VAT)</span>
                  <span className="font-mono font-medium text-primary">
                    {formatCurrency(Number(order.taxAmount), order.currency)}
                  </span>
                </div>
              )}

              {Number(order.discountAmount) > 0 && (
                <div className="flex items-center justify-between text-emerald-400">
                  <span>Promotional Privilege / Discount</span>
                  <span className="font-mono font-medium">
                    -{formatCurrency(Number(order.discountAmount), order.currency)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-theme text-sm font-bold text-primary">
                <span className="font-serif-luxury tracking-wide">Authoritative Grand Total</span>
                <span className="font-serif-luxury text-amber-500 text-base">
                  {formatCurrency(Number(order.totalAmount), order.currency)}
                </span>
              </div>
            </div>
          </div>

          {/* Order Status History Audit Timeline */}
          <div className="p-6 rounded-3xl bg-surface border border-theme shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <History className="w-4 h-4 text-amber-500" />
                <h3 className="text-sm font-semibold text-primary font-serif-luxury tracking-wide">
                  Order Status Audit Trail
                </h3>
              </div>
              <span className="text-[11px] font-mono text-muted">
                {order.statusHistory?.length || 0} event{order.statusHistory?.length === 1 ? '' : 's'} recorded
              </span>
            </div>

            {order.statusHistory && order.statusHistory.length > 0 ? (
              <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-theme">
                {order.statusHistory.map((hist, idx) => (
                  <div key={hist.id || idx} className="relative text-xs space-y-1">
                    <span className="absolute -left-6 top-1 w-2.5 h-2.5 rounded-full bg-amber-500 ring-4 ring-surface" />
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-primary uppercase tracking-wide">
                        {hist.previousStatus ? `${hist.previousStatus} → ${hist.newStatus}` : hist.newStatus}
                      </span>
                      <span className="text-[10px] font-mono text-zinc-500">
                        {formatDate(hist.createdAt)}
                      </span>
                      {hist.changedBy && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-surface-subtle border border-theme text-muted">
                          by {hist.changedBy}
                        </span>
                      )}
                    </div>
                    {hist.note && (
                      <p className="text-muted text-[11px] leading-relaxed pt-0.5">
                        {hist.note}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted py-2">
                Order initiated with status <OrderStatusBadge status={order.orderStatus} size="sm" />. No subsequent transitions logged.
              </p>
            )}
          </div>
        </div>

        {/* Right 4 Columns: Customer, Delivery, Payment Specs */}
        <div className="lg:col-span-4 space-y-6">
          {/* Customer Information Card */}
          <div className="p-5 rounded-3xl bg-surface border border-theme shadow-xs space-y-4">
            <div className="flex items-center gap-2.5">
              <User className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-semibold text-primary font-serif-luxury tracking-wide">
                Customer Information
              </h3>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-muted block text-[10px] uppercase font-mono">Full Name</span>
                <span className="font-semibold text-primary">{order.customerName}</span>
              </div>

              <div>
                <span className="text-muted block text-[10px] uppercase font-mono">Email Address</span>
                <a
                  href={`mailto:${order.customerEmail}`}
                  className="font-medium text-amber-500 hover:underline flex items-center gap-1.5"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span className="truncate">{order.customerEmail}</span>
                </a>
              </div>

              {order.customerPhone && (
                <div>
                  <span className="text-muted block text-[10px] uppercase font-mono">Telephone</span>
                  <a
                    href={`tel:${order.customerPhone}`}
                    className="font-medium text-primary hover:underline flex items-center gap-1.5"
                  >
                    <Phone className="w-3.5 h-3.5 text-secondary" />
                    <span>{order.customerPhone}</span>
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Shipping Address Card */}
          <div className="p-5 rounded-3xl bg-surface border border-theme shadow-xs space-y-4">
            <div className="flex items-center gap-2.5">
              <MapPin className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-semibold text-primary font-serif-luxury tracking-wide">
                Shipping Destination
              </h3>
            </div>

            {order.shippingAddress ? (
              <div className="text-xs space-y-1 text-muted leading-relaxed">
                <p className="font-semibold text-primary">
                  {order.shippingAddress.firstName} {order.shippingAddress.lastName}
                </p>
                <p>{order.shippingAddress.street}</p>
                {order.shippingAddress.apartment && <p>{order.shippingAddress.apartment}</p>}
                <p>
                  {order.shippingAddress.city}
                  {order.shippingAddress.state ? `, ${order.shippingAddress.state}` : ''}{' '}
                  {order.shippingAddress.postalCode}
                </p>
                <p className="font-medium text-primary uppercase pt-1">
                  {order.shippingAddress.country}{' '}
                  {order.shippingAddress.countryCode && (
                    <span className="font-mono text-zinc-500">({order.shippingAddress.countryCode})</span>
                  )}
                </p>
              </div>
            ) : (
              <p className="text-xs text-muted">No shipping address recorded.</p>
            )}

            {/* Billing Address Note */}
            <div className="pt-3 border-t border-theme">
              <span className="text-[10px] uppercase font-mono text-muted block mb-1">
                Billing Address
              </span>
              {order.billingAddress ? (
                <div className="text-xs text-muted">
                  <p>{order.billingAddress.street}, {order.billingAddress.city}, {order.billingAddress.country}</p>
                </div>
              ) : (
                <p className="text-xs text-zinc-500">Same as shipping address.</p>
              )}
            </div>
          </div>

          {/* Payment Information Card */}
          <div className="p-5 rounded-3xl bg-surface border border-theme shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <CreditCard className="w-4 h-4 text-amber-500" />
                <h3 className="text-sm font-semibold text-primary font-serif-luxury tracking-wide">
                  Payment Verification
                </h3>
              </div>
              <PaymentStatusBadge status={order.paymentStatus} size="sm" />
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-muted block text-[10px] uppercase font-mono">Provider & Gateway</span>
                <span className="font-semibold text-primary uppercase">
                  {primaryPayment?.provider || 'PAYPAL GATEWAY'}
                </span>
              </div>

              {primaryPayment?.providerOrderId && (
                <div>
                  <span className="text-muted block text-[10px] uppercase font-mono">PayPal Order ID</span>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <span className="font-mono text-[11px] text-zinc-300 truncate">
                      {primaryPayment.providerOrderId}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(primaryPayment.providerOrderId!, 'paypalOrderId')}
                      className="p-1 text-muted hover:text-primary transition-colors"
                      title="Copy"
                    >
                      {copiedField === 'paypalOrderId' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {primaryPayment?.providerCaptureId && (
                <div>
                  <span className="text-muted block text-[10px] uppercase font-mono">PayPal Capture / Tx ID</span>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <span className="font-mono text-[11px] text-zinc-300 truncate">
                      {primaryPayment.providerCaptureId}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(primaryPayment.providerCaptureId!, 'captureId')}
                      className="p-1 text-muted hover:text-primary transition-colors"
                      title="Copy"
                    >
                      {copiedField === 'captureId' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {primaryPayment?.paidAt && (
                <div>
                  <span className="text-muted block text-[10px] uppercase font-mono">Authorized & Captured</span>
                  <span className="text-zinc-300">{formatDate(primaryPayment.paidAt)}</span>
                </div>
              )}

              {primaryPayment?.failureReason && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                  <span className="font-semibold block uppercase tracking-wide text-[10px]">Failure Reason</span>
                  <p className="mt-0.5 leading-relaxed">{primaryPayment.failureReason}</p>
                </div>
              )}

              <div className="pt-2">
                <Link
                  to={`/payments?search=${order.orderNumber}`}
                  className="text-amber-500 hover:text-amber-400 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <span>View in Payments Ledger</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>

          {/* Customer Notes Card */}
          {order.customerNotes && (
            <div className="p-5 rounded-3xl bg-surface border border-theme shadow-xs space-y-2">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-amber-500" />
                <h4 className="text-xs font-semibold text-primary uppercase font-mono">
                  Client Special Instructions
                </h4>
              </div>
              <p className="text-xs text-muted leading-relaxed bg-surface-subtle p-3 rounded-xl border border-theme">
                &ldquo;{order.customerNotes}&rdquo;
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Status Update Modal */}
      {statusModalOpen && (
        <Modal
          isOpen={statusModalOpen}
          onClose={() => setStatusModalOpen(false)}
          title="Update Order Status"
          subtitle={`Transition status for Order ${order.orderNumber}`}
          maxWidth="md"
        >
          <form onSubmit={handleTriggerStatusChange} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-primary uppercase tracking-wider mb-1.5">
                New Order Status
              </label>
              <Select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value as OrderStatus)}
                options={[
                  { value: 'PENDING', label: 'PENDING — Awaiting customer checkout' },
                  { value: 'CONFIRMED', label: 'CONFIRMED — Payment verified & queued' },
                  { value: 'PROCESSING', label: 'PROCESSING — In atelier cutting & tailoring' },
                  { value: 'SHIPPED', label: 'SHIPPED — Handed over to international courier' },
                  { value: 'DELIVERED', label: 'DELIVERED — Successfully received by customer' },
                  { value: 'CANCELLED', label: 'CANCELLED — Cancelled & release reservations' },
                  { value: 'REFUNDED', label: 'REFUNDED — Refund issued' },
                ]}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-primary uppercase tracking-wider mb-1.5">
                Audit Trail Note (Optional)
              </label>
              <Textarea
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="e.g. Courier tracking reference DHL-981248 added; ready-to-wear inspection passed."
                rows={3}
                className="text-xs"
              />
            </div>

            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-400">
              <span className="font-semibold block uppercase tracking-wide text-[10px]">Administrative Notice</span>
              <p className="mt-0.5 leading-relaxed">
                Order status updates are logged to the permanent audit trail. Payment status remains governed by payment gateway events.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-theme">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStatusModalOpen(false)}
                disabled={updateStatusMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={updateStatusMutation.isPending}
                disabled={updateStatusMutation.isPending || selectedStatus === order.orderStatus}
              >
                Save Status Transition
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Critical Transition Confirm Dialog */}
      {confirmStatusChange && (
        <ConfirmDialog
          isOpen={Boolean(confirmStatusChange)}
          onClose={() => setConfirmStatusChange(null)}
          onConfirm={handleConfirmCriticalTransition}
          title={`Confirm Status Transition to ${confirmStatusChange}`}
          message={`Are you sure you want to change order ${order.orderNumber} to ${confirmStatusChange}? ${
            confirmStatusChange === 'CANCELLED'
              ? 'This action will release active inventory reservations for all garment items.'
              : ''
          }`}
          confirmText={`Yes, Set as ${confirmStatusChange}`}
          isDestructive={confirmStatusChange === 'CANCELLED'}
        />
      )}

      {/* Manual Restock Modal (SUPER_ADMIN ONLY) */}
      {isSuperAdmin && restockModalOpen && (
        <Modal
          isOpen={restockModalOpen}
          onClose={() => setRestockModalOpen(false)}
          title={isPartialRefund ? 'Restock Returned Items (Partial Refund)' : 'Restock Order Inventory'}
          subtitle={`Order ${order.orderNumber} (${normalizedOrderStatus} / ${normalizedPaymentStatus})`}
          maxWidth="md"
        >
          <form onSubmit={handleConfirmRestock} className="space-y-4">
            {isPartialRefund ? (
              <>
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-400">
                  <strong>Partial Refund Safeguard:</strong> Only enter quantities for items physically returned and inspected. Unreturned items remain at 0 and will not be restocked.
                </div>

                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {(order.items || [])
                    .filter((item: any) => Boolean(item.productId))
                    .map((item: any) => {
                      const key = `${item.productId}::${item.variantId || ''}`;
                      const maxQty = Math.max(1, Number(item.quantity) || 1);
                      const val = partialReturnQty[key] ?? 0;
                      return (
                        <div
                          key={item.id || key}
                          className="p-3 rounded-xl bg-surface-subtle border border-theme flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-primary truncate">
                              {item.productName || item.name}
                            </div>
                            <div className="text-[11px] text-muted">
                              {[item.size, item.color].filter(Boolean).join(' / ') || 'Standard'} · Ordered: {maxQty}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <label className="text-[11px] text-muted">Return Qty:</label>
                            <input
                              type="number"
                              min={0}
                              max={maxQty}
                              step={1}
                              value={val}
                              onChange={(e) => {
                                const parsed = Math.max(0, Math.min(maxQty, Math.floor(Number(e.target.value) || 0)));
                                setPartialReturnQty((prev) => ({ ...prev, [key]: parsed }));
                                setRestockFormError(null);
                              }}
                              className="w-16 px-2 py-1 rounded-lg bg-surface border border-theme text-xs font-mono text-primary text-center"
                            />
                          </div>
                        </div>
                      );
                    })}
                </div>
              </>
            ) : (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-400">
                This will atomically return consumed quantities for order <strong>{order.orderNumber}</strong> back into physical stock and record immutable <code>ORDER_REFUND_RESTOCK</code> movements. An order can only be restocked once.
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-primary uppercase tracking-wider mb-1.5">
                Restock Audit Note
              </label>
              <Textarea
                value={restockNote}
                onChange={(e) => setRestockNote(e.target.value)}
                placeholder="e.g. Returned garments inspected and verified in Milan atelier."
                rows={3}
                className="text-xs"
              />
            </div>

            {restockFormError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-400">
                {restockFormError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-theme">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRestockModalOpen(false)}
                disabled={restockMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={restockMutation.isPending}
                disabled={restockMutation.isPending}
              >
                Confirm Restock
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
