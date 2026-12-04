import { apiClient } from './client';
import { ApiResponse, Category, Collection, Pagination } from '@/types';

export interface CategoryQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'all' | 'published' | 'draft';
  hasProducts?: 'all' | 'with_products' | 'without_products';
  sortBy?: 'featuredOrder' | 'name' | 'createdAt' | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedCategoriesResponse {
  data: Category[];
  pagination: Pagination;
}

export function buildCategoryQuerySearchParams(params: CategoryQueryParams = {}): URLSearchParams {
  const qs = new URLSearchParams();
  if (params.page && params.page > 0) qs.set('page', String(params.page));
  if (params.limit && params.limit > 0) qs.set('limit', String(params.limit));
  if (params.search && params.search.trim()) qs.set('search', params.search.trim());
  if (params.status && params.status !== 'all') qs.set('status', params.status);
  if (params.hasProducts && params.hasProducts !== 'all') qs.set('hasProducts', params.hasProducts);
  if (params.sortBy) qs.set('sortBy', params.sortBy);
  if (params.sortOrder) qs.set('sortOrder', params.sortOrder);
  return qs;
}

export const categoriesApi = {
  /**
   * Backward-compatible flat list for product/navigation dropdowns.
   */
  listCategories: async (): Promise<Category[]> => {
    const res = await apiClient.get<ApiResponse<Category[]>>('/admin/categories', {
      params: { limit: 100 },
    });
    return res.data.data || [];
  },

  /**
   * Server-paginated, searchable, filterable, sortable category list.
   */
  listCategoriesPaginated: async (
    params: CategoryQueryParams = {}
  ): Promise<PaginatedCategoriesResponse> => {
    const qs = buildCategoryQuerySearchParams(params);
    const queryStr = qs.toString();
    const url = queryStr ? `/admin/categories?${queryStr}` : '/admin/categories';
    const res = await apiClient.get<ApiResponse<Category[]>>(url);
    const items = res.data.data || [];
    const rawPag = res.data.pagination;

    const currentPage = Number(rawPag?.currentPage ?? (rawPag as any)?.page ?? params.page ?? 1) || 1;
    const limit = Number(rawPag?.limit ?? (rawPag as any)?.pageSize ?? params.limit ?? 20) || 20;
    const totalCount = Number(rawPag?.totalCount ?? (rawPag as any)?.totalRecords ?? items.length) || 0;
    const totalPages =
      Number(rawPag?.totalPages ?? (totalCount === 0 ? 0 : Math.ceil(totalCount / limit))) || 0;

    return {
      data: items,
      pagination: {
        currentPage,
        limit,
        totalCount,
        totalPages,
        hasNextPage: rawPag?.hasNextPage ?? (totalPages > 0 && currentPage < totalPages),
        hasPrevPage: rawPag?.hasPrevPage ?? currentPage > 1,
      },
    };
  },

  createCategory: async (categoryData: Partial<Category>): Promise<Category> => {
    const res = await apiClient.post<ApiResponse<Category>>('/admin/categories', categoryData);
    return res.data.data;
  },

  updateCategory: async (id: string, updates: Partial<Category>): Promise<Category> => {
    const res = await apiClient.put<ApiResponse<Category>>(`/admin/categories/${id}`, updates);
    return res.data.data;
  },

  deleteCategory: async (id: string): Promise<void> => {
    await apiClient.delete<ApiResponse<null>>(`/admin/categories/${id}`);
  },

  reorderCategories: async (items: Array<{ id: string; order: number }>): Promise<void> => {
    await apiClient.put<ApiResponse<null>>('/admin/categories/reorder', { items });
  },

  // Capsule Collections
  listCollections: async (): Promise<Collection[]> => {
    const res = await apiClient.get<ApiResponse<Collection[]>>('/admin/collections');
    return res.data.data || [];
  },

  createCollection: async (collectionData: Partial<Collection>): Promise<Collection> => {
    const res = await apiClient.post<ApiResponse<Collection>>('/admin/collections', collectionData);
    return res.data.data;
  },

  updateCollection: async (id: string, updates: Partial<Collection>): Promise<Collection> => {
    const res = await apiClient.put<ApiResponse<Collection>>(`/admin/collections/${id}`, updates);
    return res.data.data;
  },

  deleteCollection: async (id: string): Promise<void> => {
    await apiClient.delete<ApiResponse<null>>(`/admin/collections/${id}`);
  },
};
