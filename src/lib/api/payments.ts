import {
  PaymentRecord,
  PaymentQueryParams,
  PaymentListResult,
  Pagination,
} from '@/types';
import { ordersApi } from './orders';

export const paymentsApi = {
  /**
   * List payments across orders.
   * Leverages the real backend GET /api/v1/admin/orders dataset, extracting
   * payment transactions associated with each order.
   */
  listPayments: async (params: PaymentQueryParams = {}): Promise<PaymentListResult> => {
    // Query orders from backend with high limit to capture associated transactions
    const { orders, pagination } = await ordersApi.listOrders({
      page: params.page || 1,
      limit: Math.max(params.limit || 25, 50),
      search: params.search,
      paymentStatus: params.paymentStatus,
    });

    const allPayments: PaymentRecord[] = [];

    orders.forEach((order) => {
      if (order.payments && order.payments.length > 0) {
        order.payments.forEach((p) => {
          allPayments.push({
            ...p,
            orderNumber: order.orderNumber,
            customerName: order.customerName,
            customerEmail: order.customerEmail,
          });
        });
      } else {
        // If order was initiated without a captured record, show its pending gateway status
        allPayments.push({
          id: `pay-${order.id.slice(0, 8)}`,
          orderId: order.id,
          provider: 'PAYPAL',
          providerOrderId: null,
          providerCaptureId: null,
          amount: order.totalAmount,
          currency: order.currency,
          paymentStatus: order.paymentStatus,
          paymentMethod: 'paypal',
          failureReason: null,
          createdAt: order.createdAt,
          paidAt: order.confirmedAt || null,
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          customerEmail: order.customerEmail,
        });
      }
    });

    let filtered = allPayments;

    // Filter by provider
    if (params.provider && params.provider !== 'ALL') {
      filtered = filtered.filter(
        (p) => p.provider?.toUpperCase() === params.provider?.toUpperCase()
      );
    }

    // Filter by currency
    if (params.currency && params.currency !== 'ALL') {
      filtered = filtered.filter(
        (p) => p.currency?.toUpperCase() === params.currency?.toUpperCase()
      );
    }

    // Filter by order number
    if (params.orderNumber?.trim()) {
      const q = params.orderNumber.trim().toLowerCase();
      filtered = filtered.filter((p) => p.orderNumber?.toLowerCase().includes(q));
    }

    // Filter by search (customer, ID, capture ID)
    if (params.search?.trim()) {
      const q = params.search.trim().toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.id.toLowerCase().includes(q) ||
          p.orderNumber?.toLowerCase().includes(q) ||
          p.customerName?.toLowerCase().includes(q) ||
          p.customerEmail?.toLowerCase().includes(q) ||
          p.providerCaptureId?.toLowerCase().includes(q) ||
          p.providerOrderId?.toLowerCase().includes(q)
      );
    }

    // Filter by date range
    if (params.startDate) {
      const start = new Date(params.startDate).getTime();
      filtered = filtered.filter((p) => new Date(p.createdAt).getTime() >= start);
    }
    if (params.endDate) {
      const end = new Date(params.endDate).getTime() + 86400000;
      filtered = filtered.filter((p) => new Date(p.createdAt).getTime() <= end);
    }

    const page = params.page || 1;
    const limit = params.limit || 20;
    const startIndex = (page - 1) * limit;
    const paginatedItems = filtered.slice(startIndex, startIndex + limit);

    const resultPagination: Pagination = {
      currentPage: page,
      totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
      totalCount: filtered.length,
      limit,
    };

    return {
      payments: paginatedItems,
      pagination: resultPagination,
    };
  },

  /**
   * Fetch a payment record by payment ID or through its parent order.
   */
  getPaymentById: async (id: string, orderId?: string): Promise<PaymentRecord | null> => {
    if (orderId) {
      const order = await ordersApi.getOrderById(orderId);
      const found = order.payments?.find((p) => p.id === id);
      if (found) {
        return {
          ...found,
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          customerEmail: order.customerEmail,
        };
      }
    }
    return null;
  },
};
