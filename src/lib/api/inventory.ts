import { apiClient } from './client';

export type InventoryMovementType =
  | 'INITIAL_LOAD'
  | 'ADMIN_ADJUSTMENT'
  | 'SALE_CONSUMED'
  | 'ORDER_REFUND_RESTOCK'
  | 'LATE_RECONCILIATION_CONSUMED';

export interface InventoryItemOverview {
  productId: string;
  variantId: string | null;
  sku: string;
  productName: string;
  variantLabel: string | null;
  isPublished: boolean;
  inStockFlag: boolean;
  onHand: number | null;
  reserved: number;
  available: number | null;
  lowStockThreshold: number;
  stockStatus: 'UNINITIALIZED' | 'OUT_OF_STOCK' | 'LOW_STOCK' | 'IN_STOCK';
}

export interface InventoryOverviewResponse {
  summary: {
    totalSkus: number;
    uninitializedCount: number;
    outOfStockCount: number;
    lowStockCount: number;
    inStockCount: number;
    strictNumericEnabled: boolean;
  };
  items: InventoryItemOverview[];
}

export interface InventoryMovementRecord {
  id: string;
  productId: string;
  variantId: string | null;
  orderId: string | null;
  type: InventoryMovementType;
  quantityDelta: number;
  previousStock: number | null;
  newStock: number;
  changedBy: string;
  note: string | null;
  createdAt: string;
  product?: {
    name: string;
    sku: string;
  } | null;
  variant?: {
    sku: string;
    size: string;
    color: string;
  } | null;
}

export interface AdjustStockPayload {
  productId: string;
  variantId?: string | null;
  mode: 'SET' | 'DELTA';
  quantity: number;
  lowStockThreshold?: number;
  note: string;
}

export interface RestockOrderItemPayload {
  productId: string;
  variantId?: string | null;
  quantity: number;
}

export interface RestockOrderResponse {
  orderId: string;
  orderNumber: string;
  restockedItems: number;
  movements: InventoryMovementRecord[];
}

export const inventoryApi = {
  /** View-only inventory overview (SUPER_ADMIN, STORE_MANAGER, CONTENT_EDITOR) */
  async getOverview(params?: { filter?: string; search?: string }): Promise<InventoryOverviewResponse> {
    const res = await apiClient.get('/admin/inventory', { params });
    return res.data?.data;
  },

  /** View-only immutable audit ledger (SUPER_ADMIN, STORE_MANAGER, CONTENT_EDITOR) */
  async getMovements(params?: {
    productId?: string;
    variantId?: string;
    orderId?: string;
    limit?: number;
  }): Promise<InventoryMovementRecord[]> {
    const res = await apiClient.get('/admin/inventory/movements', { params });
    return res.data?.data || [];
  },

  /** SUPER_ADMIN ONLY: Atomically set or adjust physical stock */
  async adjustStock(payload: AdjustStockPayload) {
    const res = await apiClient.patch('/admin/inventory/adjust', payload);
    return res.data?.data;
  },

  /** SUPER_ADMIN ONLY: Idempotent manual restock for eligible CANCELLED/REFUNDED orders */
  async restockOrder(
    orderId: string,
    note = '',
    items?: RestockOrderItemPayload[]
  ): Promise<RestockOrderResponse> {
    const payload: { note: string; items?: RestockOrderItemPayload[] } = { note };
    if (Array.isArray(items) && items.length > 0) {
      payload.items = items;
    }
    const res = await apiClient.post(`/admin/orders/${orderId}/restock`, payload);
    return res.data?.data;
  },
};
