import { AdminRole } from '../types';
import { CategoryQueryParams } from './api/categories';

export const DEFAULT_CATEGORY_QUERY: Required<CategoryQueryParams> = {
  page: 1,
  limit: 10,
  search: '',
  status: 'all',
  hasProducts: 'all',
  sortBy: 'featuredOrder',
  sortOrder: 'asc',
};

/**
 * Mirrors backend `authorize(ROLES.SUPER_ADMIN, ROLES.STORE_MANAGER)` on category mutations.
 */
export function canManageCategories(role?: AdminRole | null): boolean {
  return role === 'super_admin' || role === 'store_manager';
}

export function parseCategoryQueryFromSearchParams(
  searchParams: URLSearchParams
): Required<CategoryQueryParams> {
  const rawPage = Number(searchParams.get('page'));
  const rawLimit = Number(searchParams.get('limit'));
  const rawStatus = searchParams.get('status');
  const rawHasProducts = searchParams.get('hasProducts');
  const rawSortBy = searchParams.get('sortBy');
  const rawSortOrder = searchParams.get('sortOrder');
  const rawSearch = searchParams.get('search') || '';

  return {
    page: Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : DEFAULT_CATEGORY_QUERY.page,
    limit:
      Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 100
        ? rawLimit
        : DEFAULT_CATEGORY_QUERY.limit,
    search: rawSearch,
    status:
      rawStatus === 'published' || rawStatus === 'draft' ? rawStatus : DEFAULT_CATEGORY_QUERY.status,
    hasProducts:
      rawHasProducts === 'with_products' || rawHasProducts === 'without_products'
        ? rawHasProducts
        : DEFAULT_CATEGORY_QUERY.hasProducts,
    sortBy:
      rawSortBy === 'featuredOrder' ||
      rawSortBy === 'name' ||
      rawSortBy === 'createdAt' ||
      rawSortBy === 'updatedAt'
        ? rawSortBy
        : DEFAULT_CATEGORY_QUERY.sortBy,
    sortOrder: rawSortOrder === 'desc' ? 'desc' : DEFAULT_CATEGORY_QUERY.sortOrder,
  };
}

export function serializeCategoryQueryToSearchParams(
  query: Required<CategoryQueryParams>
): URLSearchParams {
  const next = new URLSearchParams();
  if (query.page !== DEFAULT_CATEGORY_QUERY.page) next.set('page', String(query.page));
  if (query.limit !== DEFAULT_CATEGORY_QUERY.limit) next.set('limit', String(query.limit));
  if (query.search.trim()) next.set('search', query.search.trim());
  if (query.status !== DEFAULT_CATEGORY_QUERY.status) next.set('status', query.status);
  if (query.hasProducts !== DEFAULT_CATEGORY_QUERY.hasProducts) {
    next.set('hasProducts', query.hasProducts);
  }
  if (query.sortBy !== DEFAULT_CATEGORY_QUERY.sortBy) next.set('sortBy', query.sortBy);
  if (query.sortOrder !== DEFAULT_CATEGORY_QUERY.sortOrder) next.set('sortOrder', query.sortOrder);
  return next;
}

export interface CategoryFilterChip {
  key: 'search' | 'status' | 'hasProducts';
  label: string;
}

export function getActiveCategoryFilterChips(
  query: Required<CategoryQueryParams>
): CategoryFilterChip[] {
  const chips: CategoryFilterChip[] = [];
  if (query.search.trim()) {
    chips.push({ key: 'search', label: `Search: "${query.search.trim()}"` });
  }
  if (query.status !== 'all') {
    chips.push({
      key: 'status',
      label: `Status: ${query.status === 'published' ? 'Published' : 'Draft'}`,
    });
  }
  if (query.hasProducts !== 'all') {
    chips.push({
      key: 'hasProducts',
      label: query.hasProducts === 'with_products' ? 'With Products' : 'Without Products',
    });
  }
  return chips;
}
