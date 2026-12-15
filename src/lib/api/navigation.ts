import { apiClient } from './client';
import { ApiResponse } from '@/types';

export type NavigationItemType = 'CUSTOM_LINK' | 'CATEGORY' | 'PRODUCT';

export interface NavigationCategoryRef {
  id: string;
  name: string;
  slug: string;
  isPublished?: boolean;
}

export interface NavigationProductRef {
  id: string;
  name: string;
  slug: string;
  isPublished?: boolean;
  price?: number | string;
}

export interface NavigationItemRecord {
  id: string;
  navigationSectionId: string;
  type: NavigationItemType;
  label: string;
  labelKey?: string | null;
  url?: string | null;
  categoryId?: string | null;
  productId?: string | null;
  badge?: string | null;
  legacyId?: string | null;
  sortOrder: number;
  isActive: boolean;
  isDraft: boolean;
  category?: NavigationCategoryRef | null;
  product?: NavigationProductRef | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface NavigationSectionRecord {
  id: string;
  navigationMenuId: string;
  name: string;
  slug?: string | null;
  description?: string | null;
  sortOrder: number;
  isActive: boolean;
  isDraft: boolean;
  items?: NavigationItemRecord[];
  createdAt?: string;
  updatedAt?: string;
}

export interface NavigationFeatureRecord {
  id: string;
  navigationMenuId: string;
  title: string;
  description?: string | null;
  imageUrl: string;
  ctaText?: string | null;
  ctaTextKey?: string | null;
  ctaUrl: string;
  badge?: string | null;
  sortOrder: number;
  isActive: boolean;
  isDraft: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface NavigationMenuRecord {
  id: string;
  name: string;
  department: string;
  slug?: string | null;
  menuKey?: string | null;
  description?: string | null;
  isActive: boolean;
  isDraft: boolean;
  sortOrder?: number;
  payload?: Record<string, any> | null;
  draftPayload?: Record<string, any> | null;
  sections?: NavigationSectionRecord[];
  features?: NavigationFeatureRecord[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ReorderNavigationItem {
  id: string;
  sortOrder: number;
}

export function canEditNavigation(role?: string): boolean {
  return role === 'super_admin' || role === 'store_manager' || role === 'content_editor';
}

export function canDeleteNavigation(role?: string): boolean {
  return role === 'super_admin' || role === 'store_manager';
}

export function canPublishNavigation(role?: string): boolean {
  return role === 'super_admin' || role === 'store_manager' || role === 'content_editor';
}

/**
 * Matches backend `safeUrlSchema` rules:
 * allows `/relative` paths and `http(s)://` URLs; rejects `javascript:`, `data:`, `vbscript:`, and `//`.
 */
export function isValidSafeNavUrl(raw: unknown, { required = false }: { required?: boolean } = {}): boolean {
  if (typeof raw !== 'string') return !required;
  const trimmed = raw.trim();
  if (!trimmed) return !required;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return false;
  if (trimmed.startsWith('//')) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function resolveNavigationLifecycle(menu: Pick<NavigationMenuRecord, 'isActive' | 'isDraft' | 'payload'>): {
  label: 'Published' | 'Draft' | 'Unpublished';
  tone: 'emerald' | 'amber' | 'zinc';
} {
  if (menu.isDraft) {
    return { label: 'Draft', tone: 'amber' };
  }
  if (!menu.isActive) {
    return { label: 'Unpublished', tone: 'zinc' };
  }
  return { label: 'Published', tone: 'emerald' };
}

function normalizeItem(raw: any): NavigationItemRecord {
  return {
    ...raw,
    type: (raw?.type ?? raw?.itemType ?? 'CUSTOM_LINK') as NavigationItemType,
    url: raw?.url ?? raw?.href ?? null,
  };
}

function normalizeSection(raw: any): NavigationSectionRecord {
  return {
    ...raw,
    name: raw?.name ?? raw?.title ?? '',
    items: Array.isArray(raw?.items) ? raw.items.map(normalizeItem) : [],
  };
}

function normalizeFeature(raw: any): NavigationFeatureRecord {
  return {
    ...raw,
    imageUrl: raw?.imageUrl ?? raw?.image ?? '',
    ctaUrl: raw?.ctaUrl ?? raw?.href ?? '/',
  };
}

function normalizeMenu(raw: any): NavigationMenuRecord {
  const payloadSort =
    raw?.payload && typeof raw.payload === 'object' && typeof raw.payload.sortOrder === 'number'
      ? raw.payload.sortOrder
      : undefined;
  return {
    ...raw,
    sortOrder: typeof raw?.sortOrder === 'number' ? raw.sortOrder : payloadSort,
    sections: Array.isArray(raw?.sections) ? raw.sections.map(normalizeSection) : [],
    features: Array.isArray(raw?.features) ? raw.features.map(normalizeFeature) : [],
  };
}

export const navigationApi = {
  // Menus
  async listMenus(params?: { department?: string; isActive?: boolean; isDraft?: boolean }): Promise<NavigationMenuRecord[]> {
    const res = await apiClient.get<ApiResponse<NavigationMenuRecord[]>>('/admin/navigation/menus', { params });
    return (res.data.data || []).map(normalizeMenu);
  },

  async getMenuById(id: string): Promise<NavigationMenuRecord> {
    const res = await apiClient.get<ApiResponse<NavigationMenuRecord>>(`/admin/navigation/menus/${id}`);
    return normalizeMenu(res.data.data);
  },

  async createMenu(payload: {
    name: string;
    department: string;
    slug?: string;
    menuKey?: string;
    description?: string | null;
    isActive?: boolean;
    isDraft?: boolean;
    sortOrder?: number;
    payload?: Record<string, any> | null;
  }): Promise<NavigationMenuRecord> {
    const res = await apiClient.post<ApiResponse<NavigationMenuRecord>>('/admin/navigation/menus', payload);
    return normalizeMenu(res.data.data);
  },

  async updateMenu(
    id: string,
    payload: Partial<{
      name: string;
      department: string;
      slug: string;
      menuKey: string;
      description: string | null;
      isActive: boolean;
      isDraft: boolean;
      sortOrder: number;
      payload: Record<string, any> | null;
    }>
  ): Promise<NavigationMenuRecord> {
    const res = await apiClient.put<ApiResponse<NavigationMenuRecord>>(`/admin/navigation/menus/${id}`, payload);
    return normalizeMenu(res.data.data);
  },

  async deleteMenu(id: string): Promise<{ id: string; deleted: boolean }> {
    const res = await apiClient.delete<ApiResponse<{ id: string; deleted: boolean }>>(`/admin/navigation/menus/${id}`);
    return res.data.data;
  },

  async publishMenu(
    id: string,
    options: { isDraft?: boolean; isActive?: boolean } = { isDraft: false, isActive: true }
  ): Promise<NavigationMenuRecord> {
    const res = await apiClient.post<ApiResponse<NavigationMenuRecord>>(`/admin/navigation/menus/${id}/publish`, options);
    return normalizeMenu(res.data.data);
  },

  // Sections
  async listSections(menuId: string): Promise<NavigationSectionRecord[]> {
    const res = await apiClient.get<ApiResponse<NavigationSectionRecord[]>>(
      `/admin/navigation/menus/${menuId}/sections`
    );
    return (res.data.data || []).map(normalizeSection);
  },

  async createSection(
    menuId: string,
    payload: {
      name: string;
      slug?: string;
      description?: string | null;
      sortOrder?: number;
      isActive?: boolean;
      isDraft?: boolean;
    }
  ): Promise<NavigationSectionRecord> {
    const res = await apiClient.post<ApiResponse<NavigationSectionRecord>>(
      `/admin/navigation/menus/${menuId}/sections`,
      payload
    );
    return normalizeSection(res.data.data);
  },

  async updateSection(
    id: string,
    payload: Partial<{
      name: string;
      slug: string;
      description: string | null;
      sortOrder: number;
      isActive: boolean;
      isDraft: boolean;
    }>
  ): Promise<NavigationSectionRecord> {
    const res = await apiClient.put<ApiResponse<NavigationSectionRecord>>(`/admin/navigation/sections/${id}`, payload);
    return normalizeSection(res.data.data);
  },

  async deleteSection(id: string): Promise<{ id: string; deleted: boolean }> {
    const res = await apiClient.delete<ApiResponse<{ id: string; deleted: boolean }>>(
      `/admin/navigation/sections/${id}`
    );
    return res.data.data;
  },

  async reorderSections(items: ReorderNavigationItem[]): Promise<any> {
    const res = await apiClient.put<ApiResponse<any>>('/admin/navigation/sections/reorder', { items });
    return res.data.data;
  },

  // Items
  async listItems(sectionId: string): Promise<NavigationItemRecord[]> {
    const res = await apiClient.get<ApiResponse<NavigationItemRecord[]>>(
      `/admin/navigation/sections/${sectionId}/items`
    );
    return (res.data.data || []).map(normalizeItem);
  },

  async createItem(
    sectionId: string,
    payload: {
      type: NavigationItemType;
      label: string;
      labelKey?: string | null;
      url?: string | null;
      categoryId?: string | null;
      productId?: string | null;
      badge?: string | null;
      sortOrder?: number;
      isActive?: boolean;
      isDraft?: boolean;
    }
  ): Promise<NavigationItemRecord> {
    const res = await apiClient.post<ApiResponse<NavigationItemRecord>>(
      `/admin/navigation/sections/${sectionId}/items`,
      payload
    );
    return normalizeItem(res.data.data);
  },

  async updateItem(
    id: string,
    payload: Partial<{
      type: NavigationItemType;
      label: string;
      labelKey: string | null;
      url: string | null;
      categoryId: string | null;
      productId: string | null;
      badge: string | null;
      sortOrder: number;
      isActive: boolean;
      isDraft: boolean;
    }>
  ): Promise<NavigationItemRecord> {
    const res = await apiClient.put<ApiResponse<NavigationItemRecord>>(`/admin/navigation/items/${id}`, payload);
    return normalizeItem(res.data.data);
  },

  async deleteItem(id: string): Promise<{ id: string; deleted: boolean }> {
    const res = await apiClient.delete<ApiResponse<{ id: string; deleted: boolean }>>(`/admin/navigation/items/${id}`);
    return res.data.data;
  },

  async reorderItems(items: ReorderNavigationItem[]): Promise<any> {
    const res = await apiClient.put<ApiResponse<any>>('/admin/navigation/items/reorder', { items });
    return res.data.data;
  },

  // Promotional Features
  async listFeatures(menuId: string): Promise<NavigationFeatureRecord[]> {
    const res = await apiClient.get<ApiResponse<NavigationFeatureRecord[]>>(
      `/admin/navigation/menus/${menuId}/features`
    );
    return (res.data.data || []).map(normalizeFeature);
  },

  async createFeature(
    menuId: string,
    payload: {
      title: string;
      description?: string | null;
      imageUrl: string;
      ctaText?: string | null;
      ctaTextKey?: string | null;
      ctaUrl: string;
      badge?: string | null;
      sortOrder?: number;
      isActive?: boolean;
      isDraft?: boolean;
    }
  ): Promise<NavigationFeatureRecord> {
    const res = await apiClient.post<ApiResponse<NavigationFeatureRecord>>(
      `/admin/navigation/menus/${menuId}/features`,
      payload
    );
    return normalizeFeature(res.data.data);
  },

  async updateFeature(
    id: string,
    payload: Partial<{
      title: string;
      description: string | null;
      imageUrl: string;
      ctaText: string | null;
      ctaTextKey: string | null;
      ctaUrl: string;
      badge: string | null;
      sortOrder: number;
      isActive: boolean;
      isDraft: boolean;
    }>
  ): Promise<NavigationFeatureRecord> {
    const res = await apiClient.put<ApiResponse<NavigationFeatureRecord>>(`/admin/navigation/features/${id}`, payload);
    return normalizeFeature(res.data.data);
  },

  async deleteFeature(id: string): Promise<{ id: string; deleted: boolean }> {
    const res = await apiClient.delete<ApiResponse<{ id: string; deleted: boolean }>>(
      `/admin/navigation/features/${id}`
    );
    return res.data.data;
  },

  async reorderFeatures(items: ReorderNavigationItem[]): Promise<any> {
    const res = await apiClient.put<ApiResponse<any>>('/admin/navigation/features/reorder', { items });
    return res.data.data;
  },
};
