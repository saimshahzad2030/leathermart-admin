import { apiClient } from './client';
import {
  ApiResponse,
  Order,
  OrderQueryParams,
  OrderListResult,
  OrderStatus,
  Pagination,
} from '@/types';

const normalizeOrder = (order: Order): Order => {
  if (!order || !Array.isArray(order.items)) return order;
  return {
    ...order,
    items: order.items.map((item) => ({
      ...item,
      customizationNote: item.customizationNote ?? null,
    })),
  };
};

export const ordersApi = {
  /**
   * List orders with server-side filters and pagination.
   * GET /api/v1/admin/orders
   */
  listOrders: async (params: OrderQueryParams = {}): Promise<OrderListResult> => {
    const cleanParams: Record<string, any> = {};
    if (params.page) cleanParams.page = params.page;
    if (params.limit) cleanParams.limit = params.limit;
    if (params.search?.trim()) cleanParams.search = params.search.trim();
    if (params.orderStatus && params.orderStatus !== 'ALL') cleanParams.orderStatus = params.orderStatus;
    if (params.paymentStatus && params.paymentStatus !== 'ALL') cleanParams.paymentStatus = params.paymentStatus;
    if (params.market && params.market !== 'ALL') cleanParams.market = params.market;
    if (params.requiresAttention !== undefined && params.requiresAttention !== 'ALL') {
      cleanParams.requiresAttention = params.requiresAttention;
    }

    const res = await apiClient.get<ApiResponse<any>>('/admin/orders', { params: cleanParams });
    const payload = res.data;

    let orders: Order[] = [];
    let pagination: Pagination = {
      currentPage: 1,
      totalPages: 1,
      totalCount: 0,
      limit: params.limit || 20,
    };

    // Safely normalize both array data and enveloped data structures
    if (Array.isArray(payload.data)) {
      orders = payload.data;
      if (payload.pagination) {
        pagination = {
          currentPage: (payload.pagination as any).page || payload.pagination.currentPage || 1,
          totalPages: payload.pagination.totalPages || 1,
          totalCount: (payload.pagination as any).total || payload.pagination.totalCount || orders.length,
          limit: payload.pagination.limit || params.limit || 20,
        };
      }
    } else if (payload.data && typeof payload.data === 'object') {
      if (Array.isArray((payload.data as any).orders)) {
        orders = (payload.data as any).orders;
      }
      const pag = (payload.data as any).pagination || payload.pagination;
      if (pag) {
        pagination = {
          currentPage: pag.page || pag.currentPage || 1,
          totalPages: pag.totalPages || 1,
          totalCount: pag.total || pag.totalCount || orders.length,
          limit: pag.limit || params.limit || 20,
        };
      }
    }

    // Client-side additional filters if specified (date range, currency, paymentMethod)
    if (params.currency && params.currency !== 'ALL') {
      orders = orders.filter((o) => o.currency.toUpperCase() === params.currency?.toUpperCase());
    }
    if (params.paymentMethod && params.paymentMethod !== 'ALL') {
      orders = orders.filter((o) =>
        o.payments?.some((p) => p.provider.toUpperCase().includes(params.paymentMethod!.toUpperCase()))
      );
    }
    if (params.startDate) {
      const start = new Date(params.startDate).getTime();
      orders = orders.filter((o) => new Date(o.createdAt).getTime() >= start);
    }
    if (params.endDate) {
      const end = new Date(params.endDate).getTime() + 86400000;
      orders = orders.filter((o) => new Date(o.createdAt).getTime() <= end);
    }

    return { orders: orders.map(normalizeOrder), pagination };
  },

  /**
   * Fetch a single order by ID with complete relations.
   * GET /api/v1/admin/orders/:id
   */
  getOrderById: async (id: string): Promise<Order> => {
    const res = await apiClient.get<ApiResponse<Order>>(`/admin/orders/${id}`);
    return normalizeOrder(res.data.data);
  },

  /**
   * Update order status with optional audit note.
   * PATCH /api/v1/admin/orders/:id/status
   */
  updateOrderStatus: async (id: string, status: OrderStatus, note?: string): Promise<Order> => {
    const res = await apiClient.patch<ApiResponse<Order>>(`/admin/orders/${id}/status`, {
      status,
      note: note?.trim() || undefined,
    });
    return normalizeOrder(res.data.data);
  },
};
