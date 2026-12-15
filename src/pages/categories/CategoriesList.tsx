import React, { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { categoriesApi, CategoryQueryParams } from '@/lib/api/categories';
import {
  DEFAULT_CATEGORY_QUERY,
  canManageCategories,
  parseCategoryQueryFromSearchParams,
  serializeCategoryQueryToSearchParams,
  getActiveCategoryFilterChips,
} from '@/lib/categoryListUtils';
import { Category, Collection } from '@/types';
import { DataTable, Column } from '@/components/tables/DataTable';
import { Button } from '@/components/common/Button';
import { RefreshButton } from '@/components/common/RefreshButton';
import { GridCardSkeleton } from '@/components/common/Skeleton';
import { Input } from '@/components/forms/Input';
import { Select } from '@/components/forms/Select';
import { Textarea } from '@/components/forms/Textarea';
import { Switch } from '@/components/forms/Switch';
import { FormField } from '@/components/forms/FormField';
import { ImageUploader } from '@/components/forms/ImageUploader';
import { BulkCategoryTranslationModal } from '@/components/categories/BulkCategoryTranslationModal';
import {
  buildCategoryTranslationSavePayload,
  computeCategorySourceHashClient,
  generateCategoryItalianPreview,
  resolveCategoryTranslationStatus,
} from '@/lib/categoryTranslationHelpers';
import {
  executeCategorySaveWithTranslation,
  mergeCategoryAutoTranslatedWithExisting,
} from '@/lib/categorySaveWithTranslation';
import { translationsApi } from '@/lib/api/translations';
import { Modal } from '@/components/common/Modal';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { StatusBadge } from '@/components/common/Badge';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';
import { parseApiError, clearFieldError, getFieldError } from '@/lib/apiErrors';
import {
  Plus,
  Edit2,
  Trash2,
  FolderTree,
  Sparkles,
  Search,
  RotateCcw,
  ArrowUpDown,
  SlidersHorizontal,
  X,
  AlertCircle,
  Package,
  Languages,
} from 'lucide-react';

export const CategoriesList: React.FC = () => {
  const toast = useToast();
  const { user } = useAuth();
  const canManage = canManageCategories(user?.role);
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState<'categories' | 'collections'>('categories');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // URL-synchronized server query params for Categories
  const [queryParams, setQueryParams] = useState<Required<CategoryQueryParams>>(() =>
    parseCategoryQueryFromSearchParams(searchParams)
  );
  const [searchInput, setSearchInput] = useState<string>(queryParams.search);

  // Sync URL query parameters when queryParams changes
  useEffect(() => {
    const nextParams = serializeCategoryQueryToSearchParams(queryParams);
    setSearchParams(nextParams, { replace: true });
  }, [queryParams, setSearchParams]);

  // Debounced search (resets page to 1 when search changes)
  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchInput.trim();
      setQueryParams((prev) => {
        if (prev.search === trimmed) return prev;
        return { ...prev, search: trimmed, page: 1 };
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Form validation errors
  const [catFieldErrors, setCatFieldErrors] = useState<Record<string, string[]>>({});
  const [colFieldErrors, setColFieldErrors] = useState<Record<string, string[]>>({});

  // Paginated Categories Query
  const {
    data: categoryPage,
    isLoading: isCategoriesLoading,
    isFetching: isCategoriesFetching,
    isError: isCategoriesError,
    error: categoriesError,
    refetch: refetchCategories,
  } = useQuery({
    queryKey: ['admin-categories-paginated', queryParams],
    queryFn: () => categoriesApi.listCategoriesPaginated(queryParams),
    placeholderData: keepPreviousData,
  });

  const categories = categoryPage?.data || [];
  const pagination = categoryPage?.pagination || {
    currentPage: queryParams.page,
    limit: queryParams.limit,
    totalCount: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPrevPage: false,
  };

  const activeFilterChips = useMemo(
    () => getActiveCategoryFilterChips(queryParams),
    [queryParams]
  );

  // Category modal & form state
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [deleteCategoryTarget, setDeleteCategoryTarget] = useState<Category | null>(null);
  const [isBulkTranslateModalOpen, setIsBulkTranslateModalOpen] = useState(false);
  const [failedItCategory, setFailedItCategory] = useState<Category | null>(null);
  const [failedItError, setFailedItError] = useState<string | null>(null);
  const [itHashesById, setItHashesById] = useState<Record<string, string>>({});
  const [savedItById, setSavedItById] = useState<
    Record<string, { translationsIt: Record<string, string>; itSourceHash: string }>
  >({});

  const [catSlug, setCatSlug] = useState('');
  const [catName, setCatName] = useState('');
  const [catSubtitle, setCatSubtitle] = useState('');
  const [catDescription, setCatDescription] = useState('');
  const [catHeroImage, setCatHeroImage] = useState('');
  const [catFeaturedOrder, setCatFeaturedOrder] = useState<number>(0);
  const [catIsPublished, setCatIsPublished] = useState<boolean>(true);
  const [catHighlightSpecs, setCatHighlightSpecs] = useState<string[]>(['']);

  // Collections Queries & Mutations (preserved)
  const {
    data: collections,
    isLoading: isCollectionsLoading,
    isFetching: isCollectionsFetching,
    refetch: refetchCollections,
  } = useQuery({
    queryKey: ['admin-collections-full'],
    queryFn: () => categoriesApi.listCollections(),
  });

  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [editingCollection, setEditingCollection] = useState<Collection | null>(null);
  const [deleteCollectionTarget, setDeleteCollectionTarget] = useState<Collection | null>(null);

  const [colSlug, setColSlug] = useState('');
  const [colTitle, setColTitle] = useState('');
  const [colSeason, setColSeason] = useState('');
  const [colSubtitle, setColSubtitle] = useState('');
  const [colDescription, setColDescription] = useState('');
  const [colHeroImage, setColHeroImage] = useState('');
  const [colBadge, setColBadge] = useState('Capsule Collection');

  const invalidateCategoryQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-categories-paginated'] });
    queryClient.invalidateQueries({ queryKey: ['admin-categories-full'] });
    queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
    queryClient.invalidateQueries({ queryKey: ['admin-categories-filter'] });
  };

  // Save Category Mutation (English save + automatic DeepL IT sync on create or source change)
  const saveCategoryMutation = useMutation({
    mutationFn: async () => {
      const payload: Partial<Category> = {
        slug: catSlug.trim().toLowerCase(),
        name: catName.trim(),
        subtitle: catSubtitle.trim(),
        description: catDescription.trim(),
        heroImage: catHeroImage.trim(),
        featuredOrder: Number.isFinite(Number(catFeaturedOrder)) ? Number(catFeaturedOrder) : 0,
        isPublished: Boolean(catIsPublished),
        highlightSpecs: catHighlightSpecs.filter((s) => s.trim().length > 0),
      };

      const cached = editingCategory ? savedItById[editingCategory.id] : undefined;
      const previousWithCache: Category | null = editingCategory
        ? {
            ...editingCategory,
            translationsIt: editingCategory.translationsIt ?? cached?.translationsIt ?? null,
            itSourceHash: editingCategory.itSourceHash ?? cached?.itSourceHash ?? null,
          }
        : null;

      return executeCategorySaveWithTranslation({
        isEdit: Boolean(editingCategory),
        previousCategory: previousWithCache,
        payload,
        englishSnapshotForHash: {
          name: catName.trim(),
          subtitle: catSubtitle.trim(),
          description: catDescription.trim(),
          seoTitle: editingCategory?.seoTitle || '',
          seoDescription: editingCategory?.seoDescription || '',
        },
        saveEnglishFn: (p) =>
          editingCategory
            ? categoriesApi.updateCategory(editingCategory.id, p)
            : categoriesApi.createCategory(p),
        generatePreviewFn: translationsApi.generateItalianPreview,
        saveItalianFn: translationsApi.saveCategoryTranslationIt,
      });
    },
    onSuccess: (res) => {
      invalidateCategoryQueries();
      setCategoryModalOpen(false);
      resetCategoryForm();

      if (res.translationFailed) {
        setFailedItCategory(res.savedCategory);
        setFailedItError(res.translationError || 'Italian translation failed');
        toast.error(
          `Category '${res.savedCategory.name}' was saved, but Italian translation failed. Retry below or use Translate All Categories.`
        );
        return;
      }

      setFailedItCategory(null);
      setFailedItError(null);
      if (res.updatedTranslationsIt && res.updatedItSourceHash) {
        setSavedItById((prev) => ({
          ...prev,
          [res.savedCategory.id]: {
            translationsIt: res.updatedTranslationsIt!,
            itSourceHash: res.updatedItSourceHash!,
          },
        }));
      }

      toast.success(
        res.translationSynced
          ? `Category '${res.savedCategory.name}' saved and translated to Italian.`
          : `Category '${res.savedCategory.name}' updated.`
      );
    },
    onError: (err: any) => {
      const parsed = parseApiError(err, 'Failed to save category.');
      if (parsed.isValidationError && Object.keys(parsed.fieldErrors).length > 0) {
        setCatFieldErrors(parsed.fieldErrors);
        if (parsed.generalErrors.length > 0) {
          toast.error(parsed.generalErrors.join(', '));
        } else if (parsed.message && parsed.message !== 'Validation failed on submitted payload') {
          toast.error(parsed.message);
        }
      } else {
        toast.error(parsed.message);
      }
    },
  });

  // Retry Italian Translation Mutation for failed post-save recovery
  const retryCategoryItalianMutation = useMutation({
    mutationFn: async (target: Category) => {
      const preview = await generateCategoryItalianPreview(
        target,
        translationsApi.generateItalianPreview
      );
      const merged = mergeCategoryAutoTranslatedWithExisting({
        changedEnglishFields: ['name', 'subtitle', 'description', 'seoTitle', 'seoDescription'],
        generatedPreview: preview.translatedFields,
        existingTranslationsIt: target.translationsIt || savedItById[target.id]?.translationsIt,
        hadExistingTranslation: Boolean(target.translationsIt || savedItById[target.id]?.translationsIt),
      });
      const payload = buildCategoryTranslationSavePayload(merged);
      if (Object.keys(payload).length === 0) {
        throw new Error('No translatable English text found.');
      }
      return translationsApi.saveCategoryTranslationIt(target.id, payload);
    },
    onSuccess: (saved) => {
      setSavedItById((prev) => ({
        ...prev,
        [saved.id]: {
          translationsIt: saved.translationsIt,
          itSourceHash: saved.itSourceHash,
        },
      }));
      setFailedItCategory(null);
      setFailedItError(null);
      invalidateCategoryQueries();
      toast.success('Italian translation saved successfully.');
    },
    onError: (err: any) => {
      const msg = parseApiError(err, 'Failed to retry Italian translation.').message;
      setFailedItError(msg);
      toast.error(msg);
    },
  });

  // Delete Category Mutation
  const deleteCategoryMutation = useMutation({
    mutationFn: (id: string) => categoriesApi.deleteCategory(id),
    onSuccess: () => {
      invalidateCategoryQueries();
      toast.success('Category removed successfully.');
      setDeleteCategoryTarget(null);
    },
    onError: (err: any) => {
      toast.error(parseApiError(err, 'Failed to delete category.').message);
    },
  });

  // Save Collection Mutation
  const saveCollectionMutation = useMutation({
    mutationFn: async () => {
      const payload: Partial<Collection> = {
        slug: colSlug.trim().toLowerCase(),
        title: colTitle.trim(),
        season: colSeason.trim(),
        subtitle: colSubtitle.trim(),
        description: colDescription.trim(),
        heroImage: colHeroImage.trim(),
        badge: colBadge.trim(),
      };

      if (editingCollection) {
        return categoriesApi.updateCollection(editingCollection.id, payload);
      } else {
        return categoriesApi.createCollection(payload);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-collections-full'] });
      queryClient.invalidateQueries({ queryKey: ['admin-collections'] });
      toast.success(`Collection ${editingCollection ? 'updated' : 'created'} successfully.`);
      setCollectionModalOpen(false);
      resetCollectionForm();
    },
    onError: (err: any) => {
      const parsed = parseApiError(err, 'Failed to save collection.');
      if (parsed.isValidationError && Object.keys(parsed.fieldErrors).length > 0) {
        setColFieldErrors(parsed.fieldErrors);
        if (parsed.generalErrors.length > 0) {
          toast.error(parsed.generalErrors.join(', '));
        } else if (parsed.message && parsed.message !== 'Validation failed on submitted payload') {
          toast.error(parsed.message);
        }
      } else {
        toast.error(parsed.message);
      }
    },
  });

  // Delete Collection Mutation
  const deleteCollectionMutation = useMutation({
    mutationFn: (id: string) => categoriesApi.deleteCollection(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-collections-full'] });
      toast.success('Collection removed successfully.');
      setDeleteCollectionTarget(null);
    },
    onError: (err: any) => {
      toast.error(parseApiError(err, 'Failed to delete collection.').message);
    },
  });

  const resetCategoryForm = () => {
    setEditingCategory(null);
    setCatSlug('');
    setCatName('');
    setCatSubtitle('');
    setCatDescription('');
    setCatHeroImage('');
    setCatFeaturedOrder(0);
    setCatIsPublished(true);
    setCatHighlightSpecs(['']);
    setCatFieldErrors({});
  };

  const openEditCategory = (cat: Category) => {
    setEditingCategory(cat);
    setCatSlug(cat.slug);
    setCatName(cat.name);
    setCatSubtitle(cat.subtitle || '');
    setCatDescription(cat.description || '');
    setCatHeroImage(cat.heroImage || '');
    setCatFeaturedOrder(cat.featuredOrder ?? 0);
    setCatIsPublished(cat.isPublished ?? true);
    setCatHighlightSpecs(cat.highlightSpecs?.length ? cat.highlightSpecs : ['']);
    setCatFieldErrors({});
    setCategoryModalOpen(true);
  };

  const resetCollectionForm = () => {
    setEditingCollection(null);
    setColSlug('');
    setColTitle('');
    setColSeason('');
    setColSubtitle('');
    setColDescription('');
    setColHeroImage('');
    setColBadge('Capsule Collection');
    setColFieldErrors({});
  };

  const openEditCollection = (col: Collection) => {
    setEditingCollection(col);
    setColSlug(col.slug);
    setColTitle(col.title);
    setColSeason(col.season);
    setColSubtitle(col.subtitle || '');
    setColDescription(col.description || '');
    setColHeroImage(col.heroImage || '');
    setColBadge(col.badge || 'Capsule Collection');
    setColFieldErrors({});
    setCollectionModalOpen(true);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setQueryParams({
      ...DEFAULT_CATEGORY_QUERY,
      limit: queryParams.limit,
    });
  };

  const handleDismissChip = (key: 'search' | 'status' | 'hasProducts') => {
    if (key === 'search') {
      setSearchInput('');
    }
    setQueryParams((prev) => ({
      ...prev,
      [key]: key === 'search' ? '' : 'all',
      page: 1,
    }));
  };

  const formatDate = (iso?: string | null) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const categoriesWithSavedIt = useMemo(
    () =>
      categories.map((cat) => {
        const cached = savedItById[cat.id];
        return cached
          ? {
              ...cat,
              translationsIt: cat.translationsIt ?? cached.translationsIt,
              itSourceHash: cat.itSourceHash ?? cached.itSourceHash,
            }
          : cat;
      }),
    [categories, savedItById]
  );

  useEffect(() => {
    if (categoriesWithSavedIt.length === 0) return;
    let cancelled = false;
    Promise.all(
      categoriesWithSavedIt.map(async (c) => [c.id, await computeCategorySourceHashClient(c)] as const)
    ).then((entries) => {
      if (!cancelled) {
        setItHashesById(Object.fromEntries(entries));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [categoriesWithSavedIt]);

  const categoryColumns: Column<Category>[] = [
    {
      key: 'name',
      header: 'Category',
      render: (cat) => (
        <div className="flex items-center gap-3 min-w-[200px]">
          <div className="w-11 h-11 rounded-xl overflow-hidden bg-surface-subtle border border-theme shrink-0 flex items-center justify-center">
            {cat.heroImage ? (
              <img
                src={cat.heroImage}
                alt={cat.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <FolderTree className="w-4 h-4 text-muted" />
            )}
          </div>
          <div className="max-w-[200px]">
            <div className="font-semibold text-primary font-serif-luxury truncate">
              {cat.name}
            </div>
            {cat.subtitle ? (
              <div className="text-[11px] text-muted truncate max-w-xs">{cat.subtitle}</div>
            ) : cat.description ? (
              <div className="text-[11px] text-muted truncate max-w-xs">{cat.description}</div>
            ) : null}
            {(() => {
              const itStatus = resolveCategoryTranslationStatus(cat, itHashesById[cat.id]);
              return (
                <span
                  aria-label={`Italian translation: ${
                    itStatus === 'translated'
                      ? 'Translated'
                      : itStatus === 'needs_update'
                        ? 'Needs update'
                        : itStatus === 'unverified'
                          ? 'Unverified'
                          : 'Not translated'
                  }`}
                  className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                    itStatus === 'translated'
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
                      : itStatus === 'needs_update'
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        : itStatus === 'unverified'
                          ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                          : 'bg-zinc-500/15 text-zinc-400 border-zinc-500/25'
                  }`}
                >
                  IT:{' '}
                  {itStatus === 'translated'
                    ? 'Translated'
                    : itStatus === 'needs_update'
                      ? 'Needs update'
                      : itStatus === 'unverified'
                        ? 'Unverified'
                        : 'Missing'}
                </span>
              );
            })()}
          </div>
        </div>
      ),
    },
    {
      key: 'slug',
      header: 'Slug',
      render: (cat) => (
        <span className="text-xs font-mono text-secondary bg-surface-subtle px-2 py-0.5 rounded-md border border-theme">
          /{cat.slug}
        </span>
      ),
    },
    {
      key: 'itemCount',
      header: 'Products',
      render: (cat) => (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
          <Package className="w-3.5 h-3.5 text-amber-500" />
          {cat.itemCount ?? 0}
        </span>
      ),
    },
    {
      key: 'featuredOrder',
      header: 'Order',
      render: (cat) => (
        <span className="text-xs font-mono text-secondary">{cat.featuredOrder ?? 0}</span>
      ),
    },
    {
      key: 'isPublished',
      header: 'Status',
      render: (cat) => (
        <StatusBadge status={cat.isPublished !== false ? 'published' : 'draft'} />
      ),
    },

    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      className: 'text-right',
      render: (cat) =>
        canManage ? (
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                openEditCategory(cat);
              }}
              leftIcon={<Edit2 className="w-3.5 h-3.5" />}
            >
              Edit
            </Button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setDeleteCategoryTarget(cat);
              }}
              className="p-1.5 text-muted hover:text-rose-500 rounded-lg cursor-pointer transition-colors"
              title={`Delete ${cat.name}`}
              aria-label={`Delete ${cat.name}`}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <span className="text-[11px] text-muted">View only</span>
        ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl ">
      {/* Top Header & Primary Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold font-serif-luxury text-primary">
              Categories & Capsules
            </h1>
            {activeTab === 'categories' && (
              <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-surface-subtle border border-theme text-secondary">
                {pagination.totalCount} {pagination.totalCount === 1 ? 'category' : 'categories'}
              </span>
            )}
          </div>
          <p className="text-xs text-muted mt-0.5">
            Browse, search, filter, and organize garment classifications and seasonal capsules
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <RefreshButton
            onRefresh={async () => {
              await Promise.allSettled([refetchCategories(), refetchCollections()]);
            }}
            isRefreshing={isCategoriesFetching || isCollectionsFetching}
            title="Refresh categories & collections"
          />

          {canManage &&
            (activeTab === 'categories' ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setIsBulkTranslateModalOpen(true)}
                  leftIcon={<Languages className="w-4 h-4 text-amber-500" />}
                >
                  Translate All Categories
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => {
                    resetCategoryForm();
                    setCategoryModalOpen(true);
                  }}
                  leftIcon={<Plus className="w-4 h-4" />}
                >
                  Add Category
                </Button>
              </>
            ) : (
              <Button
                variant="primary"
                size="md"
                onClick={() => {
                  resetCollectionForm();
                  setCollectionModalOpen(true);
                }}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                New Collection
              </Button>
            ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-theme pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('categories')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${activeTab === 'categories'
            ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
            : 'text-muted hover:text-primary hover:bg-surface-hover'
            }`}
        >
          <FolderTree className="w-4 h-4" />
          Categories ({pagination.totalCount})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('collections')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${activeTab === 'collections'
            ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
            : 'text-muted hover:text-primary hover:bg-surface-hover'
            }`}
        >
          <Sparkles className="w-4 h-4" />
          Seasonal Capsules ({collections?.length || 0})
        </button>
      </div>

      {/* Categories View */}
      {activeTab === 'categories' && (
        <div className="space-y-4">
          {failedItCategory && canManage && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-rose-200">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>
                  Category <strong>{failedItCategory.name}</strong> was saved, but Italian translation failed
                  {failedItError ? `: ${failedItError}` : '.'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  isLoading={retryCategoryItalianMutation.isPending}
                  leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                  onClick={() => retryCategoryItalianMutation.mutate(failedItCategory)}
                >
                  Retry Italian Translation
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setFailedItCategory(null);
                    setFailedItError(null);
                  }}
                  className="p-1 text-muted hover:text-primary"
                  aria-label="Dismiss translation error"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
          {/* Search & Filters Toolbar */}
          <div className="p-4 rounded-2xl bg-surface border border-theme shadow-xs space-y-3">
            <div className="flex flex-col lg:flex-row gap-3">
              {/* Debounced Search Input */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  type="search"
                  aria-label="Search categories"
                  placeholder="Search categories by name, slug, or description..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="pl-9 pr-8 h-9 text-xs"
                />
                {searchInput && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setSearchInput('');
                      setQueryParams((prev) => ({ ...prev, search: '', page: 1 }));
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-primary"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Mobile Filters Toggle */}
              <div className="flex items-center justify-between lg:hidden">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setMobileFiltersOpen((prev) => !prev)}
                  leftIcon={<SlidersHorizontal className="w-3.5 h-3.5" />}
                >
                  Filters {activeFilterChips.length > 0 ? `(${activeFilterChips.length})` : ''}
                </Button>
                {activeFilterChips.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleResetFilters}
                    leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                  >
                    Clear
                  </Button>
                )}
              </div>

              {/* Filter & Sort Controls */}
              <div
                className={`${mobileFiltersOpen ? 'grid' : 'hidden'
                  } lg:flex grid-cols-1 sm:grid-cols-2 items-center gap-2.5`}
              >
                <Select
                  aria-label="Filter by status"
                  value={queryParams.status}
                  onChange={(e) =>
                    setQueryParams((prev) => ({
                      ...prev,
                      status: e.target.value as Required<CategoryQueryParams>['status'],
                      page: 1,
                    }))
                  }
                  options={[
                    { value: 'all', label: 'Status: All' },
                    { value: 'published', label: 'Published' },
                    { value: 'draft', label: 'Draft' },
                  ]}
                  className="h-9 text-xs min-w-[140px]"
                />

                <Select
                  aria-label="Filter by product association"
                  value={queryParams.hasProducts}
                  onChange={(e) =>
                    setQueryParams((prev) => ({
                      ...prev,
                      hasProducts: e.target.value as Required<CategoryQueryParams>['hasProducts'],
                      page: 1,
                    }))
                  }
                  options={[
                    { value: 'all', label: 'Products: All' },
                    { value: 'with_products', label: 'With Products' },
                    { value: 'without_products', label: 'Without Products' },
                  ]}
                  className="h-9 text-xs min-w-[160px]"
                />

                <Select
                  aria-label="Sort categories by"
                  value={queryParams.sortBy}
                  onChange={(e) =>
                    setQueryParams((prev) => ({
                      ...prev,
                      sortBy: e.target.value as Required<CategoryQueryParams>['sortBy'],
                      page: 1,
                    }))
                  }
                  options={[
                    { value: 'featuredOrder', label: 'Sort: Display Order' },
                    { value: 'name', label: 'Sort: Name' },
                    { value: 'createdAt', label: 'Sort: Created Date' },
                    { value: 'updatedAt', label: 'Sort: Updated Date' },
                  ]}
                  className="h-9 text-xs min-w-[170px]"
                />

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setQueryParams((prev) => ({
                      ...prev,
                      sortOrder: prev.sortOrder === 'asc' ? 'desc' : 'asc',
                      page: 1,
                    }))
                  }
                  leftIcon={<ArrowUpDown className="w-3.5 h-3.5" />}
                  className="h-9 whitespace-nowrap"
                  title="Toggle sort direction"
                >
                  {queryParams.sortOrder === 'asc' ? 'Asc' : 'Desc'}
                </Button>

                {activeFilterChips.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleResetFilters}
                    leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                    className="hidden lg:inline-flex h-9 whitespace-nowrap"
                  >
                    Reset
                  </Button>
                )}
              </div>
            </div>

            {/* Active Filter Chips */}
            {activeFilterChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-theme">
                <span className="text-[11px] text-muted font-medium">Active filters:</span>
                {activeFilterChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => handleDismissChip(chip.key)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-500 border border-amber-500/20 hover:bg-amber-500/20 transition-colors cursor-pointer"
                  >
                    <span>{chip.label}</span>
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* API Error State */}
          {isCategoriesError && (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-rose-400">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  {parseApiError(categoriesError, 'Failed to load categories.').message}
                </span>
              </div>
              <Button variant="outline" size="sm" onClick={() => refetchCategories()}>
                Retry
              </Button>
            </div>
          )}

          {/* Responsive Category Table with Server Pagination */}
          <DataTable
            columns={categoryColumns}
            data={categoriesWithSavedIt}
            isLoading={isCategoriesLoading}
            pagination={pagination}
            onPageChange={(nextPage) =>
              setQueryParams((prev) => ({ ...prev, page: nextPage }))
            }
            onLimitChange={(nextLimit) =>
              setQueryParams((prev) => ({ ...prev, limit: nextLimit, page: 1 }))
            }
            emptyIcon={FolderTree}
            emptyTitle={
              activeFilterChips.length > 0
                ? 'No categories match your filters'
                : 'No categories created yet'
            }
            emptyDescription={
              activeFilterChips.length > 0
                ? 'Try adjusting or clearing your search query and active filters.'
                : 'Create your first garment category to organize the catalog.'
            }
            emptyActionText={
              activeFilterChips.length > 0
                ? 'Clear Filters'
                : canManage
                  ? 'Add Category'
                  : undefined
            }
            onEmptyAction={
              activeFilterChips.length > 0
                ? handleResetFilters
                : canManage
                  ? () => {
                    resetCategoryForm();
                    setCategoryModalOpen(true);
                  }
                  : undefined
            }
          />
        </div>
      )}

      {/* Collections View (Preserved) */}
      {activeTab === 'collections' && (
        isCollectionsLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <GridCardSkeleton key={i} />
            ))}
          </div>
        ) : collections?.length === 0 ? (
          <div className="py-16 text-center rounded-2xl bg-surface border border-theme p-6">
            <Sparkles className="w-12 h-12 text-muted mx-auto mb-3" />
            <h3 className="text-base font-semibold text-primary font-serif-luxury">No seasonal capsules</h3>
            <p className="text-xs text-muted mt-1">Launch your next runway capsule collection above.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {collections?.map((col) => (
              <div
                key={col.id}
                className="rounded-2xl bg-surface border border-theme overflow-hidden shadow-xs flex flex-col group hover:border-amber-500/30 transition-all"
              >
                <div className="h-36 relative overflow-hidden bg-surface-subtle">
                  <img
                    src={col.heroImage || 'https://images.unsplash.com/photo-1520975954732-35dd22299614?w=500&auto=format'}
                    alt={col.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute top-3 left-3">
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500 text-zinc-950 shadow-sm">
                      {col.badge || col.season}
                    </span>
                  </div>
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex items-end p-4">
                    <div>
                      <span className="text-[10px] font-mono tracking-widest text-amber-400 uppercase font-semibold">
                        {col.season}
                      </span>
                      <h3 className="text-base font-bold font-serif-luxury text-white">
                        {col.title}
                      </h3>
                    </div>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-1.5">
                    {col.subtitle && <p className="text-xs text-primary font-medium">{col.subtitle}</p>}
                    {col.description && (
                      <p className="text-xs text-muted leading-relaxed line-clamp-2">{col.description}</p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-theme flex items-center justify-between">
                    <StatusBadge status={col.isActive ? 'active' : 'inactive'} />
                    {canManage && (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditCollection(col)}
                          leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                        >
                          Edit
                        </Button>
                        <button
                          type="button"
                          onClick={() => setDeleteCollectionTarget(col)}
                          className="p-1.5 text-muted hover:text-rose-500 rounded-lg cursor-pointer"
                          title="Delete capsule"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* Category Modal (Create / Edit) */}
      <Modal
        isOpen={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        title={editingCategory ? `Edit Category: ${editingCategory.name}` : 'New Category'}
        subtitle="Manage taxonomy, display order, visibility, and hero photography"
        maxWidth="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveCategoryMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Category Name" required error={getFieldError(catFieldErrors, 'name')}>
              <Input
                placeholder="e.g. Aviator & Shearling"
                value={catName}
                onChange={(e) => {
                  setCatName(e.target.value);
                  setCatFieldErrors((prev) => clearFieldError(prev, 'name'));
                }}
                required
              />
            </FormField>
            <FormField label="URL Slug" required error={getFieldError(catFieldErrors, 'slug')}>
              <Input
                placeholder="e.g. aviator"
                value={catSlug}
                onChange={(e) => {
                  setCatSlug(e.target.value);
                  setCatFieldErrors((prev) => clearFieldError(prev, 'slug'));
                }}
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <FormField label="Display Order" error={getFieldError(catFieldErrors, 'featuredOrder', 'featured_order')}>
              <Input
                type="number"
                min={0}
                value={catFeaturedOrder}
                onChange={(e) => {
                  setCatFeaturedOrder(Number(e.target.value));
                  setCatFieldErrors((prev) => clearFieldError(prev, 'featuredOrder', 'featured_order'));
                }}
              />
            </FormField>
            <div className="flex items-center justify-between p-2.5 rounded-xl border border-theme bg-surface-subtle/40 h-10">
              <span className="text-xs font-medium text-primary">Published on Storefront</span>
              <Switch checked={catIsPublished} onChange={setCatIsPublished} />
            </div>
          </div>

          <FormField label="Subtitle" error={getFieldError(catFieldErrors, 'subtitle')}>
            <Input
              placeholder="e.g. Whole-pelt Spanish Merino shearling thermal defenses"
              value={catSubtitle}
              onChange={(e) => {
                setCatSubtitle(e.target.value);
                setCatFieldErrors((prev) => clearFieldError(prev, 'subtitle'));
              }}
            />
          </FormField>

          <FormField label="Description" error={getFieldError(catFieldErrors, 'description')}>
            <Textarea
              rows={3}
              placeholder="Detailed craft narrative..."
              value={catDescription}
              onChange={(e) => {
                setCatDescription(e.target.value);
                setCatFieldErrors((prev) => clearFieldError(prev, 'description'));
              }}
            />
          </FormField>

          <FormField label="Hero Image Photography" error={getFieldError(catFieldErrors, 'heroImage', 'hero_image')}>
            <ImageUploader
              folder="editorial"
              value={catHeroImage}
              onChange={(url) => {
                setCatHeroImage(url);
                setCatFieldErrors((prev) => clearFieldError(prev, 'heroImage', 'hero_image'));
              }}
            />
          </FormField>

          <div className="flex justify-end gap-3 pt-4 border-t border-theme">
            <Button type="button" variant="outline" size="sm" onClick={() => setCategoryModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" isLoading={saveCategoryMutation.isPending}>
              {saveCategoryMutation.isPending
                ? 'Saving & Translating...'
                : editingCategory
                  ? 'Update Category'
                  : 'Create Category'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Collection Modal (Create / Edit) */}
      <Modal
        isOpen={collectionModalOpen}
        onClose={() => setCollectionModalOpen(false)}
        title={editingCollection ? `Edit Collection: ${editingCollection.title}` : 'New Seasonal Collection'}
        subtitle="Capsule lookbook and campaign presentation"
        maxWidth="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveCollectionMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Collection Title" required error={getFieldError(colFieldErrors, 'title')}>
              <Input
                placeholder="e.g. Inverno 2026 Lookbook"
                value={colTitle}
                onChange={(e) => {
                  setColTitle(e.target.value);
                  setColFieldErrors((prev) => clearFieldError(prev, 'title'));
                }}
                required
              />
            </FormField>
            <FormField label="Season" required error={getFieldError(colFieldErrors, 'season')}>
              <Input
                placeholder="e.g. Autumn / Winter 2026"
                value={colSeason}
                onChange={(e) => {
                  setColSeason(e.target.value);
                  setColFieldErrors((prev) => clearFieldError(prev, 'season'));
                }}
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Slug" required error={getFieldError(colFieldErrors, 'slug')}>
              <Input
                placeholder="e.g. inverno-26"
                value={colSlug}
                onChange={(e) => {
                  setColSlug(e.target.value);
                  setColFieldErrors((prev) => clearFieldError(prev, 'slug'));
                }}
                required
              />
            </FormField>
            <FormField label="Badge" error={getFieldError(colFieldErrors, 'badge')}>
              <Input
                placeholder="e.g. Capsule Collection"
                value={colBadge}
                onChange={(e) => {
                  setColBadge(e.target.value);
                  setColFieldErrors((prev) => clearFieldError(prev, 'badge'));
                }}
              />
            </FormField>
          </div>

          <FormField label="Subtitle" error={getFieldError(colFieldErrors, 'subtitle')}>
            <Input
              placeholder="e.g. Sculpted Silhouettes in Heavy Calfskin"
              value={colSubtitle}
              onChange={(e) => {
                setColSubtitle(e.target.value);
                setColFieldErrors((prev) => clearFieldError(prev, 'subtitle'));
              }}
            />
          </FormField>

          <FormField label="Description" error={getFieldError(colFieldErrors, 'description')}>
            <Textarea
              rows={3}
              placeholder="Campaign notes and fashion week introduction..."
              value={colDescription}
              onChange={(e) => {
                setColDescription(e.target.value);
                setColFieldErrors((prev) => clearFieldError(prev, 'description'));
              }}
            />
          </FormField>

          <FormField label="Cover Photography" error={getFieldError(colFieldErrors, 'heroImage', 'hero_image')}>
            <ImageUploader
              folder="lookbook"
              value={colHeroImage}
              onChange={(url) => {
                setColHeroImage(url);
                setColFieldErrors((prev) => clearFieldError(prev, 'heroImage', 'hero_image'));
              }}
            />
          </FormField>

          <div className="flex justify-end gap-3 pt-4 border-t border-theme">
            <Button type="button" variant="outline" size="sm" onClick={() => setCollectionModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" isLoading={saveCollectionMutation.isPending}>
              {editingCollection ? 'Update Collection' : 'Create Collection'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Category Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteCategoryTarget}
        onClose={() => setDeleteCategoryTarget(null)}
        onConfirm={() => deleteCategoryTarget && deleteCategoryMutation.mutate(deleteCategoryTarget.id)}
        title="Delete Garment Category"
        message={`Permanently remove "${deleteCategoryTarget?.name}"? Note: Garments referencing this category may prevent deletion.`}
        confirmText="Delete Category"
        isLoading={deleteCategoryMutation.isPending}
      />

      {/* Delete Collection Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteCollectionTarget}
        onClose={() => setDeleteCollectionTarget(null)}
        onConfirm={() => deleteCollectionTarget && deleteCollectionMutation.mutate(deleteCollectionTarget.id)}
        title="Delete Seasonal Collection"
        message={`Permanently remove capsule "${deleteCollectionTarget?.title}"? Garments attached will have their collection reset to null.`}
        confirmText="Delete Collection"
        isLoading={deleteCollectionMutation.isPending}
      />

      <BulkCategoryTranslationModal
        isOpen={isBulkTranslateModalOpen}
        onClose={() => setIsBulkTranslateModalOpen(false)}
        savedItById={savedItById}
        onCategorySaved={(saved) => {
          setSavedItById((prev) => ({
            ...prev,
            [saved.id]: {
              translationsIt: saved.translationsIt,
              itSourceHash: saved.itSourceHash,
            },
          }));
        }}
      />
    </div>
  );
};
