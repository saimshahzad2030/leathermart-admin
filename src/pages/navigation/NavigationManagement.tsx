import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  Edit3,
  ExternalLink,
  FolderTree,
  GripVertical,
  Image as ImageIcon,
  Info,
  Languages,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  NavigationFeatureRecord,
  NavigationItemRecord,
  NavigationItemType,
  NavigationMenuRecord,
  NavigationSectionRecord,
  canDeleteNavigation,
  canEditNavigation,
  canPublishNavigation,
  isValidSafeNavUrl,
  navigationApi,
  resolveNavigationLifecycle,
} from '@/lib/api/navigation';
import { categoriesApi } from '@/lib/api/categories';
import { productsApi } from '@/lib/api/products';
import { translationsApi } from '@/lib/api/translations';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { clearFieldError, getFieldError, parseApiError } from '@/lib/apiErrors';
import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { RefreshButton } from '@/components/common/RefreshButton';
import { ImageUploader } from '@/components/forms/ImageUploader';
import { NavigationPreviewPanel } from '@/components/navigation/NavigationPreviewPanel';
import { FooterNavigationEditor } from '@/components/navigation/FooterNavigationEditor';
import { HeaderItalianTranslationModal } from '@/components/navigation/HeaderItalianTranslationModal';
import {
  CANONICAL_NAVIGATION_MENUS,
  diffMenusAgainstCanonical,
} from '@/lib/canonicalNavigation';
import {
  cloneNavigationMenus,
  createTempNavId,
  hasHeaderNavigationChanges,
  persistHeaderNavigationDraft,
  syncNavigationSnapshot,
} from '@/lib/headerNavigationDraft';
import {
  HeaderMenuTranslationDraft,
  PartialMenuTranslationSaveError,
  generateAllMenusItalianPreview,
  isTranslationOverwriteError,
  saveAllMenusItalianTranslations,
} from '@/lib/navigationTranslationHelpers';

type NavTab = 'header' | 'footer';

const TAB_ITEMS: Array<{ id: NavTab; label: string }> = [
  { id: 'header', label: 'Header Navigation' },
  { id: 'footer', label: 'Footer Navigation' },
];

export const NavigationManagement: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const canEdit = canEditNavigation(user?.role);
  const canDelete = canDeleteNavigation(user?.role);
  const canPublish = canPublishNavigation(user?.role);

  const [activeTab, setActiveTab] = useState<NavTab>('header');
  const [selectedMenuId, setSelectedMenuId] = useState<string>('');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('');
  const [collapsedSectionIds, setCollapsedSectionIds] = useState<Record<string, boolean>>({});
  const [isFooterDirty, setIsFooterDirty] = useState(false);
  const [pendingTabSwitch, setPendingTabSwitch] = useState<NavTab | null>(null);
  const [showDiscardHeaderConfirm, setShowDiscardHeaderConfirm] = useState(false);
  const [headerItModalOpen, setHeaderItModalOpen] = useState(false);
  const [headerItDrafts, setHeaderItDrafts] = useState<HeaderMenuTranslationDraft[]>([]);
  const [headerItError, setHeaderItError] = useState<string | null>(null);
  const [showHeaderOverwriteConfirm, setShowHeaderOverwriteConfirm] = useState(false);
  const [headerSaveStatus, setHeaderSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [navSync, setNavSync] = useState<{
    persisted: NavigationMenuRecord[];
    draft: NavigationMenuRecord[];
  }>({ persisted: [], draft: [] });
  const persistedMenus = navSync.persisted;
  const draftMenus = navSync.draft;
  const setDraftMenus = (
    updater:
      | NavigationMenuRecord[]
      | ((prev: NavigationMenuRecord[]) => NavigationMenuRecord[])
  ) => {
    setNavSync((prev) => ({
      ...prev,
      draft: typeof updater === 'function' ? updater(prev.draft) : updater,
    }));
  };

  // Drag-and-drop identity tracking
  const [draggedSectionId, setDraggedSectionId] = useState<string | null>(null);
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [draggedFeatureId, setDraggedFeatureId] = useState<string | null>(null);

  // Menu editor state
  const [menuForm, setMenuForm] = useState({
    name: '',
    slug: '',
    href: '',
    description: '',
    isActive: true,
    isDraft: false,
    brand: 'AuraAdorn',
    departmentLabel: '',
    bottomCtaEnabled: false,
    bottomCtaLabel: '',
    bottomCtaUrl: '',
  });
  const [menuFormDirty, setMenuFormDirty] = useState(false);
  const [menuErrors, setMenuErrors] = useState<Record<string, string[]>>({});
  const [createMenuModalOpen, setCreateMenuModalOpen] = useState(false);
  const [createMenuForm, setCreateMenuForm] = useState({
    name: '',
    department: '',
    menuKey: '',
    href: '/',
    isActive: true,
    isDraft: false,
  });
  const [createMenuErrors, setCreateMenuErrors] = useState<Record<string, string[]>>({});
  const [deleteMenuTarget, setDeleteMenuTarget] = useState<NavigationMenuRecord | null>(null);
  const [showReconcileConfirm, setShowReconcileConfirm] = useState(false);
  const [publishConfirmMenu, setPublishConfirmMenu] = useState<{
    menu: NavigationMenuRecord;
    mode: 'publish' | 'unpublish';
  } | null>(null);

  // Section modal state
  const [sectionModalOpen, setSectionModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<NavigationSectionRecord | null>(null);
  const [sectionForm, setSectionForm] = useState({
    name: '',
    slug: '',
    description: '',
    isActive: true,
    isDraft: false,
  });
  const [sectionErrors, setSectionErrors] = useState<Record<string, string[]>>({});
  const [deleteSectionTarget, setDeleteSectionTarget] = useState<NavigationSectionRecord | null>(null);

  // Item modal state
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<NavigationItemRecord | null>(null);
  const [itemForm, setItemForm] = useState<{
    type: NavigationItemType;
    label: string;
    labelKey: string;
    url: string;
    categoryId: string;
    productId: string;
    badge: string;
    isActive: boolean;
    isDraft: boolean;
  }>({
    type: 'CUSTOM_LINK',
    label: '',
    labelKey: '',
    url: '',
    categoryId: '',
    productId: '',
    badge: '',
    isActive: true,
    isDraft: false,
  });
  const [itemErrors, setItemErrors] = useState<Record<string, string[]>>({});
  const [deleteItemTarget, setDeleteItemTarget] = useState<NavigationItemRecord | null>(null);

  // Feature modal state
  const [featureModalOpen, setFeatureModalOpen] = useState(false);
  const [editingFeature, setEditingFeature] = useState<NavigationFeatureRecord | null>(null);
  const [featureForm, setFeatureForm] = useState({
    title: '',
    description: '',
    imageUrl: '',
    ctaText: '',
    ctaTextKey: '',
    ctaUrl: '',
    badge: '',
    isActive: true,
    isDraft: false,
  });
  const [featureErrors, setFeatureErrors] = useState<Record<string, string[]>>({});
  const [deleteFeatureTarget, setDeleteFeatureTarget] = useState<NavigationFeatureRecord | null>(null);

  // Queries
  const {
    data: menus = [],
    isLoading: isMenusLoading,
    isFetching: isMenusFetching,
    error: menusError,
    refetch: refetchMenus,
  } = useQuery({
    queryKey: ['admin-navigation-menus'],
    queryFn: () => navigationApi.listMenus(),
  });

  useEffect(() => {
    if (menus.length > 0 && (!selectedMenuId || !menus.some((m) => m.id === selectedMenuId))) {
      setSelectedMenuId(menus[0].id);
    }
  }, [menus, selectedMenuId]);

  const {
    data: menuDetail,
    isLoading: isMenuDetailLoading,
    refetch: refetchMenuDetail,
  } = useQuery({
    queryKey: ['admin-navigation-menu-detail', selectedMenuId],
    queryFn: () => navigationApi.getMenuById(selectedMenuId),
    enabled: Boolean(selectedMenuId),
  });

  const isHeaderDirty = useMemo(
    () => hasHeaderNavigationChanges(persistedMenus, draftMenus),
    [persistedMenus, draftMenus]
  );

  // Hydrate persistedMenus & draftMenus atomically when menus list or selected menuDetail arrives
  useEffect(() => {
    setNavSync((prev) => syncNavigationSnapshot(prev, { menus }));
  }, [menus]);

  useEffect(() => {
    if (!menuDetail) return;
    setNavSync((prev) => syncNavigationSnapshot(prev, { menuDetail }));
  }, [menuDetail]);

  useEffect(() => {
    if (!isHeaderDirty && !isFooterDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isHeaderDirty, isFooterDirty]);

  const activeMenu = draftMenus.find((m) => m.id === selectedMenuId) || menus.find((m) => m.id === selectedMenuId) || null;
  const sections = activeMenu?.sections || [];
  const features = activeMenu?.features || [];

  const syncMenuFormFromActive = (sourceMenu?: NavigationMenuRecord | null) => {
    const target = sourceMenu ?? activeMenu;
    if (!target) return;
    const existingPayload =
      target.payload && typeof target.payload === 'object' ? target.payload : {};
    const footerId =
      existingPayload.footerIdentity && typeof existingPayload.footerIdentity === 'object'
        ? existingPayload.footerIdentity
        : {};
    const cta =
      existingPayload.bottomCta && typeof existingPayload.bottomCta === 'object'
        ? existingPayload.bottomCta
        : {};
    setMenuForm({
      name: target.name || '',
      slug: target.slug || '',
      href:
        typeof existingPayload.href === 'string' && existingPayload.href.trim()
          ? existingPayload.href
          : `/${target.department}`,
      description: target.description || '',
      isActive: Boolean(target.isActive),
      isDraft: Boolean(target.isDraft),
      brand:
        typeof footerId.brand === 'string' && footerId.brand.trim() ? footerId.brand : 'AuraAdorn',
      departmentLabel:
        typeof footerId.departmentLabel === 'string' && footerId.departmentLabel.trim()
          ? footerId.departmentLabel
          : target.name || '',
      bottomCtaEnabled: Boolean(cta.enabled),
      bottomCtaLabel: typeof cta.label === 'string' ? cta.label : '',
      bottomCtaUrl: typeof cta.url === 'string' ? cta.url : '',
    });
    setMenuErrors({});
  };

  useEffect(() => {
    syncMenuFormFromActive();
  }, [activeMenu?.id, activeMenu?.updatedAt]);

  const updateActiveDraftMenu = (
    updater: (menu: NavigationMenuRecord) => NavigationMenuRecord,
    targetMenuId?: string
  ) => {
    const id = targetMenuId || selectedMenuId;
    if (!id) return;
    setHeaderSaveStatus('idle');
    setDraftMenus((prev) => prev.map((m) => (m.id === id ? updater(m) : m)));
  };

  const applyMenuFormField = (patch: Partial<typeof menuForm>) => {
    setMenuForm((prev) => {
      const next = { ...prev, ...patch };
      updateActiveDraftMenu((menu) => {
        const prevPayload = menu.payload && typeof menu.payload === 'object' ? menu.payload : {};
        return {
          ...menu,
          name: next.name,
          slug: next.slug || null,
          description: next.description || null,
          isActive: next.isActive,
          isDraft: next.isDraft,
          payload: {
            ...prevPayload,
            href: next.href,
            footerIdentity: {
              brand: next.brand,
              departmentLabel: next.departmentLabel,
            },
            bottomCta: next.bottomCtaEnabled
              ? {
                  enabled: true,
                  label: next.bottomCtaLabel,
                  url: next.bottomCtaUrl,
                }
              : null,
          },
        };
      });
      return next;
    });
  };

  useEffect(() => {
    if (sections.length > 0 && (!selectedSectionId || !sections.some((s) => s.id === selectedSectionId))) {
      setSelectedSectionId(sections[0].id);
    } else if (sections.length === 0) {
      setSelectedSectionId('');
    }
  }, [sections, selectedSectionId]);

  const activeSection = sections.find((s) => s.id === selectedSectionId) || null;
  const items = activeSection?.items || [];

  // Catalog lookups for CATEGORY & PRODUCT navigation items
  const { data: categories = [] } = useQuery({
    queryKey: ['admin-navigation-categories'],
    queryFn: () => categoriesApi.listCategories(),
    staleTime: 60_000,
  });

  const { data: productListResult } = useQuery({
    queryKey: ['admin-navigation-products'],
    queryFn: () => productsApi.listProducts({ limit: 100 }),
    staleTime: 60_000,
  });
  const products = productListResult?.products || [];

  const invalidateNavigation = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-navigation-menus'] });
    if (selectedMenuId) {
      queryClient.invalidateQueries({ queryKey: ['admin-navigation-menu-detail', selectedMenuId] });
    }
  };

  const handleTabSwitch = (nextTab: NavTab) => {
    if (nextTab === activeTab) return;
    if ((activeTab === 'footer' && isFooterDirty) || (activeTab === 'header' && isHeaderDirty)) {
      setPendingTabSwitch(nextTab);
      return;
    }
    setHeaderItModalOpen(false);
    setHeaderItDrafts([]);
    setHeaderItError(null);
    setActiveTab(nextTab);
  };

  const generateHeaderItMutation = useMutation({
    mutationFn: () =>
      generateAllMenusItalianPreview(
        persistedMenus.length > 0 ? persistedMenus : menus,
        translationsApi.generateItalianPreview,
        navigationApi.getMenuById
      ),
    onMutate: () => {
      setHeaderItError(null);
    },
    onSuccess: (drafts) => {
      setHeaderItDrafts(drafts);
      setHeaderItModalOpen(true);
      toast.success('Italian preview generated for review. Click Save Italian Translation to persist.');
    },
    onError: (err: any) => {
      const msg = parseApiError(err, 'Failed to generate Italian header translation').message;
      setHeaderItError(msg);
      toast.error(msg);
    },
  });

  const saveHeaderItMutation = useMutation({
    mutationFn: ({ overwrite }: { overwrite: boolean }) =>
      saveAllMenusItalianTranslations(headerItDrafts, translationsApi.saveNavigationTranslationIt, {
        overwrite,
      }),
    onMutate: () => {
      setHeaderItError(null);
    },
    onSuccess: () => {
      setShowHeaderOverwriteConfirm(false);
      setHeaderItModalOpen(false);
      setHeaderItDrafts([]);
      toast.success('Header Italian translations saved');
      invalidateNavigation();
    },
    onError: (err: any) => {
      if (err instanceof PartialMenuTranslationSaveError) {
        if (err.savedMenuIds.length > 0) {
          const savedSet = new Set(err.savedMenuIds);
          setHeaderItDrafts((prev) => prev.filter((d) => !savedSet.has(d.menuId)));
          invalidateNavigation();
        }
        if (err.isOverwriteRequired) {
          setShowHeaderOverwriteConfirm(true);
          return;
        }
        setHeaderItError(err.message);
        toast.error(err.message);
        return;
      }
      if (isTranslationOverwriteError(err)) {
        setShowHeaderOverwriteConfirm(true);
        return;
      }
      const msg = parseApiError(err, 'Failed to save header Italian translations').message;
      setHeaderItError(msg);
      toast.error(msg);
    },
  });

  const handleRequestSaveHeaderIt = () => {
    const anyExisting = headerItDrafts.some((d) => d.hasExistingTranslation);
    if (anyExisting) {
      setShowHeaderOverwriteConfirm(true);
      return;
    }
    saveHeaderItMutation.mutate({ overwrite: false });
  };
  const handleDiscardHeaderChanges = () => {
    const restored = cloneNavigationMenus(persistedMenus);
    setDraftMenus(restored);
    const restoredActive = restored.find((m) => m.id === selectedMenuId) || null;
    syncMenuFormFromActive(restoredActive);
    setMenuFormDirty(false);
    setHeaderSaveStatus('idle');
    setShowDiscardHeaderConfirm(false);
    toast.success('Unsaved header navigation changes discarded');
  };

  // Unified Header Navigation Save Changes Mutation
  const saveHeaderChangesMutation = useMutation({
    mutationFn: async () => {
      // Validate modified draft menus before sending any writes
      for (const dMenu of draftMenus) {
        const pMenu = persistedMenus.find((m) => m.id === dMenu.id);
        if (!pMenu) continue;
        if (!hasHeaderNavigationChanges([pMenu], [dMenu])) continue;
        const payload = dMenu.payload && typeof dMenu.payload === 'object' ? dMenu.payload : {};
        const hrefVal = typeof payload.href === 'string' ? payload.href : `/${dMenu.department}`;
        if (!dMenu.name.trim()) {
          setSelectedMenuId(dMenu.id);
          setMenuErrors({ name: ['Display name is required.'] });
          throw new Error(`Display name is required for "${dMenu.department}".`);
        }
        if (!isValidSafeNavUrl(hrefVal, { required: true })) {
          setSelectedMenuId(dMenu.id);
          setMenuErrors({ href: ['Enter a valid relative (/...) or https:// URL.'] });
          throw new Error(`Enter a valid destination URL for "${dMenu.name}".`);
        }
        const cta = payload.bottomCta && typeof payload.bottomCta === 'object' ? payload.bottomCta : null;
        if (cta?.enabled && !isValidSafeNavUrl(cta.url, { required: true })) {
          setSelectedMenuId(dMenu.id);
          setMenuErrors({ bottomCtaUrl: ['Enter a valid CTA URL (/... or https://).'] });
          throw new Error(`Enter a valid CTA URL for "${dMenu.name}".`);
        }
      }
      return persistHeaderNavigationDraft(persistedMenus, draftMenus, navigationApi);
    },
    onMutate: () => {
      setMenuErrors({});
      setHeaderSaveStatus('saving');
    },
    onSuccess: async (res) => {
      setNavSync((prev) => ({
        persisted: cloneNavigationMenus(prev.draft),
        draft: cloneNavigationMenus(prev.draft),
      }));
      setMenuFormDirty(false);
      setHeaderSaveStatus('saved');
      setHeaderItModalOpen(false);
      setHeaderItDrafts([]);
      if (res?.translationFailed) {
        setHeaderItError(
          res.translationError || 'Automatic Italian translation failed. Use Translate to Italian to retry.'
        );
        toast.error(
          'Header navigation saved, but automatic Italian translation failed. Use Translate to Italian to retry.'
        );
      } else {
        setHeaderItError(null);
        toast.success('Header navigation saved & Italian translation synced');
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-navigation-menus'] }),
        selectedMenuId
          ? queryClient.invalidateQueries({ queryKey: ['admin-navigation-menu-detail', selectedMenuId] })
          : Promise.resolve(),
      ]);
    },
    onError: (err: any) => {
      setHeaderSaveStatus('error');
      const parsed = parseApiError(err, 'Failed to save header navigation changes');
      if (parsed.isValidationError && Object.keys(parsed.fieldErrors).length > 0) {
        setMenuErrors(parsed.fieldErrors);
      }
      toast.error(parsed.message);
      // Refetch persisted state without touching draftMenus so dirty state stays truthful
      invalidateNavigation();
    },
  });

  const createMenuMutation = useMutation({
    mutationFn: () => {
      const dept = createMenuForm.department.toLowerCase().trim();
      const key = (createMenuForm.menuKey || dept).toLowerCase().trim();
      return navigationApi.createMenu({
        name: createMenuForm.name.trim(),
        department: dept,
        menuKey: key,
        slug: key,
        isActive: createMenuForm.isActive,
        isDraft: createMenuForm.isDraft,
        sortOrder: menus.length,
        payload: {
          href: createMenuForm.href.trim() || `/${key}`,
          footerIdentity: { brand: 'AuraAdorn', departmentLabel: createMenuForm.name.trim() },
          bottomCta: null,
        },
      });
    },
    onMutate: () => setCreateMenuErrors({}),
    onSuccess: (created) => {
      if ((created as any)?._translationStatus?.failed) {
        toast.error(
          `Menu "${created.name}" created, but automatic Italian translation failed. Use Translate to Italian to retry.`
        );
      } else {
        toast.success(`Menu "${created.name}" created & translated to Italian`);
      }
      setCreateMenuModalOpen(false);
      setSelectedMenuId(created.id);
      invalidateNavigation();
    },
    onError: (err: any) => {
      const parsed = parseApiError(err, 'Failed to create menu');
      if (parsed.isValidationError && Object.keys(parsed.fieldErrors).length > 0) {
        setCreateMenuErrors(parsed.fieldErrors);
      }
      toast.error(parsed.message);
    },
  });

  const deleteMenuMutation = useMutation({
    mutationFn: (id: string) => navigationApi.deleteMenu(id),
    onSuccess: () => {
      toast.success('Top-level menu deleted');
      setDeleteMenuTarget(null);
      setSelectedMenuId('');
      invalidateNavigation();
    },
    onError: (err: any) => toast.error(parseApiError(err, 'Failed to delete menu').message),
  });

  const stageToggleMenuActive = (menuId: string, nextActive: boolean) => {
    updateActiveDraftMenu((m) => ({ ...m, isActive: nextActive }), menuId);
    if (menuId === selectedMenuId) {
      setMenuForm((p) => ({ ...p, isActive: nextActive }));
    }
  };

  const stageReorderMenus = (indexA: number, indexB: number) => {
    if (indexA < 0 || indexB < 0 || indexA >= draftMenus.length || indexB >= draftMenus.length) return;
    setHeaderSaveStatus('idle');
    setDraftMenus((prev) => {
      const next = [...prev];
      const [moved] = next.splice(indexA, 1);
      next.splice(indexB, 0, moved);
      return next.map((m, idx) => ({ ...m, sortOrder: idx }));
    });
  };

  const reconcileMissingCanonicalMutation = useMutation({
    mutationFn: async () => {
      const existingKeys = new Set(menus.map((m) => (m.menuKey || m.department || '').toLowerCase()));
      for (const canon of CANONICAL_NAVIGATION_MENUS) {
        if (existingKeys.has(canon.menuKey)) continue;
        const createdMenu = await navigationApi.createMenu({
          name: canon.name,
          department: canon.department,
          menuKey: canon.menuKey,
          slug: canon.menuKey,
          sortOrder: canon.sortOrder,
          isActive: true,
          isDraft: false,
          payload: {
            href: canon.href,
            footerIdentity: canon.footerIdentity,
            bottomCta: canon.bottomCta,
          },
        });
        for (let gIdx = 0; gIdx < canon.groups.length; gIdx++) {
          const group = canon.groups[gIdx];
          const createdSection = await navigationApi.createSection(createdMenu.id, {
            name: group.name,
            slug: group.headingUrl,
            sortOrder: gIdx,
            isActive: true,
            isDraft: false,
          });
          for (let iIdx = 0; iIdx < group.items.length; iIdx++) {
            const item = group.items[iIdx];
            await navigationApi.createItem(createdSection.id, {
              type: 'CUSTOM_LINK',
              label: item.label,
              url: item.url,
              sortOrder: iIdx,
              isActive: true,
              isDraft: false,
            });
          }
        }
      }
    },
    onSuccess: () => {
      toast.success('Missing canonical menus created');
      setShowReconcileConfirm(false);
      invalidateNavigation();
    },
    onError: (err: any) => toast.error(parseApiError(err, 'Failed to reconcile canonical menus').message),
  });

  const reconciliation = diffMenusAgainstCanonical(menus);

  const publishMenuMutation = useMutation({
    mutationFn: ({ id, mode }: { id: string; mode: 'publish' | 'unpublish' }) =>
      navigationApi.publishMenu(
        id,
        mode === 'publish' ? { isDraft: false, isActive: true } : { isDraft: true }
      ),
    onSuccess: (_data, vars) => {
      toast.success(vars.mode === 'publish' ? 'Menu published to storefront' : 'Menu moved to draft');
      setPublishConfirmMenu(null);
      invalidateNavigation();
    },
    onError: (err: any) => {
      toast.error(parseApiError(err, 'Failed to update publication state').message);
    },
  });

  // Draft Staging Helpers: Sections, Items, Features
  const stageSaveSection = () => {
    if (!selectedMenuId) return;
    setSectionErrors({});
    if (editingSection) {
      updateActiveDraftMenu((menu) => ({
        ...menu,
        sections: (menu.sections || []).map((s) =>
          s.id === editingSection.id
            ? {
                ...s,
                name: sectionForm.name.trim(),
                slug: sectionForm.slug.trim() || null,
                description: sectionForm.description.trim() || null,
                isActive: sectionForm.isActive,
                isDraft: sectionForm.isDraft,
              }
            : s
        ),
      }));
    } else {
      const newSec: NavigationSectionRecord = {
        id: createTempNavId('sec'),
        navigationMenuId: selectedMenuId,
        name: sectionForm.name.trim(),
        slug: sectionForm.slug.trim() || null,
        description: sectionForm.description.trim() || null,
        sortOrder: sections.length,
        isActive: sectionForm.isActive,
        isDraft: sectionForm.isDraft,
        items: [],
      };
      updateActiveDraftMenu((menu) => ({
        ...menu,
        sections: [...(menu.sections || []), newSec],
      }));
      setSelectedSectionId(newSec.id);
    }
    setSectionModalOpen(false);
    setEditingSection(null);
  };

  const stageDeleteSection = (sectionId: string) => {
    updateActiveDraftMenu((menu) => ({
      ...menu,
      sections: (menu.sections || []).filter((s) => s.id !== sectionId),
    }));
    setDeleteSectionTarget(null);
  };

  const stageReorderSections = (nextSections: NavigationSectionRecord[]) => {
    updateActiveDraftMenu((menu) => ({
      ...menu,
      sections: nextSections.map((s, idx) => ({ ...s, sortOrder: idx })),
    }));
  };

  const stageToggleSectionActive = (sectionId: string, isActive: boolean) => {
    updateActiveDraftMenu((menu) => ({
      ...menu,
      sections: (menu.sections || []).map((s) => (s.id === sectionId ? { ...s, isActive } : s)),
    }));
  };

  const stageSaveItem = () => {
    if (!selectedSectionId) return;
    setItemErrors({});
    const selectedCategory =
      itemForm.type === 'CATEGORY' ? categories.find((c) => c.id === itemForm.categoryId) || null : null;
    const selectedProduct =
      itemForm.type === 'PRODUCT' ? products.find((p) => p.id === itemForm.productId) || null : null;

    updateActiveDraftMenu((menu) => ({
      ...menu,
      sections: (menu.sections || []).map((sec) => {
        if (sec.id !== selectedSectionId) return sec;
        const secItems = sec.items || [];
        if (editingItem) {
          return {
            ...sec,
            items: secItems.map((it) =>
              it.id === editingItem.id
                ? {
                    ...it,
                    type: itemForm.type,
                    label: itemForm.label.trim(),
                    labelKey: itemForm.labelKey.trim() || null,
                    url: itemForm.type === 'CUSTOM_LINK' ? itemForm.url.trim() || null : null,
                    categoryId: itemForm.type === 'CATEGORY' ? itemForm.categoryId || null : null,
                    productId: itemForm.type === 'PRODUCT' ? itemForm.productId || null : null,
                    category: selectedCategory ? { id: selectedCategory.id, name: selectedCategory.name, slug: selectedCategory.slug } : null,
                    product: selectedProduct ? { id: selectedProduct.id, name: selectedProduct.name, slug: selectedProduct.slug } : null,
                    badge: itemForm.badge.trim() || null,
                    isActive: itemForm.isActive,
                    isDraft: itemForm.isDraft,
                  }
                : it
            ),
          };
        }
        const newItem: NavigationItemRecord = {
          id: createTempNavId('item'),
          navigationSectionId: selectedSectionId,
          type: itemForm.type,
          label: itemForm.label.trim(),
          labelKey: itemForm.labelKey.trim() || null,
          url: itemForm.type === 'CUSTOM_LINK' ? itemForm.url.trim() || null : null,
          categoryId: itemForm.type === 'CATEGORY' ? itemForm.categoryId || null : null,
          productId: itemForm.type === 'PRODUCT' ? itemForm.productId || null : null,
          category: selectedCategory ? { id: selectedCategory.id, name: selectedCategory.name, slug: selectedCategory.slug } : null,
          product: selectedProduct ? { id: selectedProduct.id, name: selectedProduct.name, slug: selectedProduct.slug } : null,
          badge: itemForm.badge.trim() || null,
          sortOrder: secItems.length,
          isActive: itemForm.isActive,
          isDraft: itemForm.isDraft,
        };
        return { ...sec, items: [...secItems, newItem] };
      }),
    }));
    setItemModalOpen(false);
    setEditingItem(null);
  };

  const stageDeleteItem = (itemId: string) => {
    updateActiveDraftMenu((menu) => ({
      ...menu,
      sections: (menu.sections || []).map((sec) => ({
        ...sec,
        items: (sec.items || []).filter((it) => it.id !== itemId),
      })),
    }));
    setDeleteItemTarget(null);
  };

  const stageReorderItems = (sectionId: string, nextItems: NavigationItemRecord[]) => {
    updateActiveDraftMenu((menu) => ({
      ...menu,
      sections: (menu.sections || []).map((sec) =>
        sec.id === sectionId
          ? { ...sec, items: nextItems.map((it, idx) => ({ ...it, sortOrder: idx })) }
          : sec
      ),
    }));
  };

  const stageToggleItemActive = (itemId: string, isActive: boolean) => {
    updateActiveDraftMenu((menu) => ({
      ...menu,
      sections: (menu.sections || []).map((sec) => ({
        ...sec,
        items: (sec.items || []).map((it) => (it.id === itemId ? { ...it, isActive } : it)),
      })),
    }));
  };

  const stageSaveFeature = () => {
    if (!selectedMenuId) return;
    setFeatureErrors({});
    if (editingFeature) {
      updateActiveDraftMenu((menu) => ({
        ...menu,
        features: (menu.features || []).map((f) =>
          f.id === editingFeature.id
            ? {
                ...f,
                title: featureForm.title.trim(),
                description: featureForm.description.trim() || null,
                imageUrl: featureForm.imageUrl.trim(),
                ctaText: featureForm.ctaText.trim() || null,
                ctaTextKey: featureForm.ctaTextKey.trim() || null,
                ctaUrl: featureForm.ctaUrl.trim(),
                badge: featureForm.badge.trim() || null,
                isActive: featureForm.isActive,
                isDraft: featureForm.isDraft,
              }
            : f
        ),
      }));
    } else {
      const newFeat: NavigationFeatureRecord = {
        id: createTempNavId('feat'),
        navigationMenuId: selectedMenuId,
        title: featureForm.title.trim(),
        description: featureForm.description.trim() || null,
        imageUrl: featureForm.imageUrl.trim(),
        ctaText: featureForm.ctaText.trim() || null,
        ctaTextKey: featureForm.ctaTextKey.trim() || null,
        ctaUrl: featureForm.ctaUrl.trim(),
        badge: featureForm.badge.trim() || null,
        sortOrder: features.length,
        isActive: featureForm.isActive,
        isDraft: featureForm.isDraft,
      };
      updateActiveDraftMenu((menu) => ({
        ...menu,
        features: [...(menu.features || []), newFeat],
      }));
    }
    setFeatureModalOpen(false);
    setEditingFeature(null);
  };

  const stageDeleteFeature = (featureId: string) => {
    updateActiveDraftMenu((menu) => ({
      ...menu,
      features: (menu.features || []).filter((f) => f.id !== featureId),
    }));
    setDeleteFeatureTarget(null);
  };

  const stageReorderFeatures = (nextFeatures: NavigationFeatureRecord[]) => {
    updateActiveDraftMenu((menu) => ({
      ...menu,
      features: nextFeatures.map((f, idx) => ({ ...f, sortOrder: idx })),
    }));
  };

  // Helper to reorder arrays by ID
  const moveById = <T extends { id: string }>(list: T[], id: string, direction: -1 | 1): T[] | null => {
    const idx = list.findIndex((item) => item.id === id);
    const target = idx + direction;
    if (idx === -1 || target < 0 || target >= list.length) return null;
    const next = [...list];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    return next;
  };

  const dropById = <T extends { id: string }>(list: T[], fromId: string, toId: string): T[] | null => {
    if (!fromId || !toId || fromId === toId) return null;
    const fromIdx = list.findIndex((x) => x.id === fromId);
    const toIdx = list.findIndex((x) => x.id === toId);
    if (fromIdx === -1 || toIdx === -1) return null;
    const next = [...list];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    return next;
  };

  // Form submit validators
  const handleSaveItem = () => {
    const errs: Record<string, string[]> = {};
    if (!itemForm.label.trim()) errs.label = ['Item label is required.'];
    if (itemForm.type === 'CUSTOM_LINK' && !isValidSafeNavUrl(itemForm.url, { required: true })) {
      errs.url = ['Enter a valid relative (/shop) or https:// URL.'];
    }
    if (itemForm.type === 'CATEGORY' && !itemForm.categoryId) {
      errs.categoryId = ['Select a catalog category.'];
    }
    if (itemForm.type === 'PRODUCT' && !itemForm.productId) {
      errs.productId = ['Select a catalog product.'];
    }
    if (Object.keys(errs).length > 0) {
      setItemErrors(errs);
      return;
    }
    stageSaveItem();
  };

  const handleSaveFeature = () => {
    const errs: Record<string, string[]> = {};
    if (!featureForm.title.trim()) errs.title = ['Feature title is required.'];
    if (!isValidSafeNavUrl(featureForm.imageUrl, { required: true })) {
      errs.imageUrl = ['Provide a valid image URL (https:// or /...).'];
    }
    if (!isValidSafeNavUrl(featureForm.ctaUrl, { required: true })) {
      errs.ctaUrl = ['Provide a valid CTA URL (https:// or /...).'];
    }
    if (Object.keys(errs).length > 0) {
      setFeatureErrors(errs);
      return;
    }
    stageSaveFeature();
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-serif-luxury text-primary flex items-center gap-2.5">
            <Compass className="w-6 h-6 text-amber-400" />
            Navigation Management
          </h1>
          <p className="text-xs text-muted mt-0.5">
            Manage header menus, groups, links, promotional features, and footer navigation
          </p>
        </div>
        <div className="flex items-center gap-2">
          <RefreshButton
            onRefresh={() => {
              refetchMenus();
              if (selectedMenuId) refetchMenuDetail();
            }}
            isRefreshing={isMenusFetching}
            title="Refresh navigation"
          />
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-theme pb-3">
        {TAB_ITEMS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => handleTabSwitch(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
              activeTab === tab.id
                ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                : 'text-muted hover:text-primary hover:bg-surface-hover border border-transparent'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Localization Scope Notice */}
      {activeTab !== 'footer' && (
        <div className="p-3 rounded-xl bg-surface border border-theme flex items-start gap-2.5 text-xs text-muted">
          <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-primary">Localization note:</strong>{' '}
            <span className="font-mono">labelKey</span> and <span className="font-mono">ctaTextKey</span> map to static
            Storefront i18n keys. Database-authored Italian translations for navigation items are not yet supported by
            the Backend.
          </span>
        </div>
      )}

      {/* Department / Menu Selector + Canonical Reconciliation */}
      {activeTab !== 'footer' && (
        <div className="space-y-3">
          {!isMenusLoading && !reconciliation.isAligned && (
            <div
              data-testid="navigation-reconciliation-banner"
              className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-amber-300">
                  Persisted navigation differs from canonical AuraAdorn structure (4 top-level menus)
                </span>
                {canDelete && reconciliation.missingMenus.length > 0 && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setShowReconcileConfirm(true)}
                  >
                    Create Missing Canonical Menus ({reconciliation.missingMenus.length})
                  </Button>
                )}
              </div>
              <ul className="list-disc pl-5 text-amber-200/80 space-y-0.5">
                {reconciliation.missingMenus.length > 0 && (
                  <li>Missing top-level menus: {reconciliation.missingMenus.join(', ')}</li>
                )}
                {reconciliation.unexpectedMenus.length > 0 && (
                  <li>Unexpected extra menus: {reconciliation.unexpectedMenus.join(', ')}</li>
                )}
                {reconciliation.mismatchedMenus.slice(0, 3).map((m) => (
                  <li key={m.menuKey}>
                    <span className="font-mono uppercase">{m.menuKey}</span>: {m.reasons[0]}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="p-4 rounded-2xl bg-surface border border-theme space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Header Menus</h2>
                <p className="text-[11px] text-muted">
                  Select a top-level menu to edit its settings, groups, links, and promotional cards.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canEdit && (
                  <>
                    <span
                      data-testid="header-save-status"
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                        saveHeaderChangesMutation.isPending
                          ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                          : headerSaveStatus === 'error'
                            ? 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                            : isHeaderDirty
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                              : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                      }`}
                    >
                      {saveHeaderChangesMutation.isPending ? (
                        <>
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Saving...
                        </>
                      ) : headerSaveStatus === 'error' ? (
                        <>
                          <AlertTriangle className="w-3 h-3" />
                          Save failed
                        </>
                      ) : isHeaderDirty ? (
                        <>
                          <AlertTriangle className="w-3 h-3" />
                          Unsaved changes
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3 h-3" />
                          All changes saved
                        </>
                      )}
                    </span>
                    {isHeaderDirty && (
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                        disabled={saveHeaderChangesMutation.isPending}
                        onClick={() => setShowDiscardHeaderConfirm(true)}
                      >
                        Discard Changes
                      </Button>
                    )}
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<Save className="w-3.5 h-3.5" />}
                      isLoading={saveHeaderChangesMutation.isPending}
                      disabled={!isHeaderDirty || saveHeaderChangesMutation.isPending}
                      onClick={() => saveHeaderChangesMutation.mutate()}
                    >
                      {saveHeaderChangesMutation.isPending ? 'Saving...' : 'Save Changes'}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<Languages className="w-3.5 h-3.5" />}
                      isLoading={generateHeaderItMutation.isPending}
                      disabled={generateHeaderItMutation.isPending || menus.length === 0}
                      onClick={() => generateHeaderItMutation.mutate()}
                    >
                      {generateHeaderItMutation.isPending ? 'Translating...' : 'Translate to Italian'}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<Plus className="w-3.5 h-3.5" />}
                      onClick={() => {
                        setCreateMenuForm({
                          name: '',
                          department: '',
                          menuKey: '',
                          href: '/',
                          isActive: true,
                          isDraft: false,
                        });
                        setCreateMenuErrors({});
                        setCreateMenuModalOpen(true);
                      }}
                    >
                      Add Menu
                    </Button>
                  </>
                )}
              </div>
            </div>

            {isMenusLoading ? (
              <div className="py-4 text-xs text-muted inline-flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading menus...
              </div>
            ) : draftMenus.length === 0 ? (
              <p className="text-xs text-muted italic py-3">No navigation menus found.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {draftMenus.map((menu) => {
                  const lifecycle = resolveNavigationLifecycle(menu);
                  const selected = menu.id === selectedMenuId;
                  const menuPayload =
                    menu.payload && typeof menu.payload === 'object' ? (menu.payload as Record<string, unknown>) : {};
                  const menuHref =
                    typeof menuPayload.href === 'string' && menuPayload.href
                      ? menuPayload.href
                      : `/${menu.department}`;
                  return (
                    <button
                      key={menu.id}
                      type="button"
                      onClick={() => setSelectedMenuId(menu.id)}
                      className={`text-left p-3 rounded-xl border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
                        selected
                          ? 'bg-amber-500/10 border-amber-500/40'
                          : 'bg-background border-theme hover:bg-surface-hover'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-semibold truncate ${selected ? 'text-amber-300' : 'text-primary'}`}>
                          {menu.name}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] shrink-0 ${
                            lifecycle.tone === 'emerald'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : lifecycle.tone === 'amber'
                                ? 'bg-amber-500/15 text-amber-400'
                                : 'bg-zinc-500/15 text-zinc-400'
                          }`}
                        >
                          {lifecycle.label}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-muted truncate mt-1">{menuHref}</div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {menusError && activeTab !== 'footer' ? (
        <div className="p-6 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-between">
          <span className="text-sm">{parseApiError(menusError, 'Failed to load navigation menus.').message}</span>
          <Button variant="secondary" size="sm" onClick={() => refetchMenus()}>
            Retry
          </Button>
        </div>
      ) : null}

      {/* TAB 1: HEADER NAVIGATION (Selected Menu + Inline Groups & Links + Optional Promotional Features + Preview) */}
      {activeTab === 'header' && activeMenu && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-surface border border-theme space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-theme pb-3">
              <div>
                <h2 className="text-sm font-semibold text-primary">Selected Menu: {activeMenu.name}</h2>
                <p className="text-xs text-muted">
                  Slug/Key: <span className="font-mono text-primary">{activeMenu.menuKey || activeMenu.department}</span> · Status:{' '}
                  <span className="text-primary">{resolveNavigationLifecycle(activeMenu).label}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canEdit && (() => {
                  const idx = draftMenus.findIndex((m) => m.id === activeMenu.id);
                  return (
                    <>
                      <button
                        type="button"
                        disabled={idx <= 0 || saveHeaderChangesMutation.isPending}
                        onClick={() => idx > 0 && stageReorderMenus(idx, idx - 1)}
                        className="p-1.5 rounded border border-theme hover:bg-surface-hover text-muted hover:text-primary cursor-pointer disabled:cursor-not-allowed disabled:opacity-35"
                        title="Move menu left / earlier"
                        aria-label="Move top-level menu earlier"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === -1 || idx >= draftMenus.length - 1 || saveHeaderChangesMutation.isPending}
                        onClick={() => idx < draftMenus.length - 1 && stageReorderMenus(idx, idx + 1)}
                        className="p-1.5 rounded border border-theme hover:bg-surface-hover text-muted hover:text-primary cursor-pointer disabled:cursor-not-allowed disabled:opacity-35"
                        title="Move menu right / later"
                        aria-label="Move top-level menu later"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={saveHeaderChangesMutation.isPending}
                        onClick={() => stageToggleMenuActive(activeMenu.id, !activeMenu.isActive)}
                      >
                        {activeMenu.isActive ? 'Disable' : 'Enable'}
                      </Button>
                    </>
                  );
                })()}
                {canPublish && (
                  activeMenu.isDraft ? (
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<Send className="w-3.5 h-3.5" />}
                      isLoading={publishMenuMutation.isPending}
                      onClick={() => setPublishConfirmMenu({ menu: activeMenu, mode: 'publish' })}
                    >
                      Publish
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<Archive className="w-3.5 h-3.5" />}
                      isLoading={publishMenuMutation.isPending}
                      onClick={() => setPublishConfirmMenu({ menu: activeMenu, mode: 'unpublish' })}
                    >
                      Move to Draft
                    </Button>
                  )
                )}
                {canDelete && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => setDeleteMenuTarget(activeMenu)}
                  >
                    Delete Menu
                  </Button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block text-muted mb-1">Display Name *</label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={menuForm.name}
                  onChange={(e) => {
                    applyMenuFormField({ name: e.target.value });
                    setMenuErrors((p) => clearFieldError(p, 'name'));
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm disabled:opacity-60"
                />
                {getFieldError(menuErrors, 'name') && (
                  <p className="text-[11px] text-rose-400 mt-1">{getFieldError(menuErrors, 'name')}</p>
                )}
              </div>
              <div>
                <label className="block text-muted mb-1">Destination URL *</label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={menuForm.href}
                  onChange={(e) => {
                    applyMenuFormField({ href: e.target.value });
                    setMenuErrors((p) => clearFieldError(p, 'href'));
                  }}
                  placeholder="/men or /shop?category=leather-accessories"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm font-mono disabled:opacity-60"
                />
                {getFieldError(menuErrors, 'href') && (
                  <p className="text-[11px] text-rose-400 mt-1">{getFieldError(menuErrors, 'href')}</p>
                )}
              </div>
              <div>
                <label className="block text-muted mb-1">Slug</label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={menuForm.slug}
                  onChange={(e) => applyMenuFormField({ slug: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm font-mono disabled:opacity-60"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block text-muted mb-1">Description</label>
              <textarea
                rows={2}
                disabled={!canEdit}
                value={menuForm.description}
                onChange={(e) => applyMenuFormField({ description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm disabled:opacity-60"
              />
            </div>

            {/* Department Footer Identity & Bottom CTA */}
            <div className="p-3.5 rounded-xl bg-background border border-theme space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-primary uppercase tracking-wider">
                  Department Footer Identity & Bottom CTA
                </span>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={menuForm.bottomCtaEnabled}
                    onChange={(e) => applyMenuFormField({ bottomCtaEnabled: e.target.checked })}
                  />
                  <span>Enable Bottom CTA</span>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-muted mb-1">Brand Label</label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={menuForm.brand}
                    onChange={(e) => applyMenuFormField({ brand: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
                  />
                </div>
                <div>
                  <label className="block text-muted mb-1">Department Label</label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={menuForm.departmentLabel}
                    onChange={(e) => applyMenuFormField({ departmentLabel: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
                  />
                </div>
              </div>
              {menuForm.bottomCtaEnabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-muted mb-1">CTA Label *</label>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={menuForm.bottomCtaLabel}
                      onChange={(e) => applyMenuFormField({ bottomCtaLabel: e.target.value })}
                      placeholder="e.g. Shop Men or View All Leather Accessories"
                      className="w-full px-3 py-2 rounded-lg bg-surface border border-theme text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-muted mb-1">CTA Destination URL *</label>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={menuForm.bottomCtaUrl}
                      onChange={(e) => {
                        applyMenuFormField({ bottomCtaUrl: e.target.value });
                        setMenuErrors((p) => clearFieldError(p, 'bottomCtaUrl'));
                      }}
                      placeholder="e.g. /men or /shop?category=leather-accessories"
                      className="w-full px-3 py-2 rounded-lg bg-surface border border-theme text-sm font-mono"
                    />
                    {getFieldError(menuErrors, 'bottomCtaUrl') && (
                      <p className="text-[11px] text-rose-400 mt-1">{getFieldError(menuErrors, 'bottomCtaUrl')}</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-theme text-xs">
              <div className="flex items-center gap-5">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={menuForm.isActive}
                    onChange={(e) => applyMenuFormField({ isActive: e.target.checked })}
                  />
                  <span>Active (Visible when published)</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={menuForm.isDraft}
                    onChange={(e) => applyMenuFormField({ isDraft: e.target.checked })}
                  />
                  <span>Save as Draft</span>
                </label>
              </div>
              {isHeaderDirty && (
                <span className="text-[11px] text-amber-300">
                  Pending changes will be persisted when you click Save Changes.
                </span>
              )}
            </div>
          </div>

          {/* Inline Menu → Groups → Links */}
          <div className="p-5 rounded-2xl bg-surface border border-theme space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-primary">
                  Menu Groups &amp; Links ({sections.length})
                </h2>
                <p className="text-xs text-muted">
                  Expand a group to add, edit, reorder, enable/disable, or remove links inside {activeMenu.name}.
                </p>
              </div>
              {canEdit && (
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={() => {
                    setEditingSection(null);
                    setSectionForm({ name: '', slug: '', description: '', isActive: true, isDraft: false });
                    setSectionErrors({});
                    setSectionModalOpen(true);
                  }}
                >
                  Add Group
                </Button>
              )}
            </div>

            {sections.length === 0 ? (
              <p className="text-xs text-muted italic py-6 text-center">No groups created for this menu yet.</p>
            ) : (
              <div className="space-y-3">
                {sections.map((sec, idx) => {
                  const secItems = sec.items || [];
                  const isCollapsed =
                    collapsedSectionIds[sec.id] !== undefined
                      ? collapsedSectionIds[sec.id]
                      : !sec.isActive;
                  return (
                    <div
                      key={sec.id}
                      draggable={canEdit && !saveHeaderChangesMutation.isPending}
                      onDragStart={() => setDraggedSectionId(sec.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (!draggedSectionId) return;
                        const reordered = dropById(sections, draggedSectionId, sec.id);
                        setDraggedSectionId(null);
                        if (reordered) stageReorderSections(reordered);
                      }}
                      className="rounded-xl bg-background border border-theme overflow-hidden"
                    >
                      <div className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {canEdit && <GripVertical className="w-4 h-4 text-muted cursor-grab shrink-0" />}
                          <button
                            type="button"
                            onClick={() =>
                              setCollapsedSectionIds((prev) => ({
                                ...prev,
                                [sec.id]: !isCollapsed,
                              }))
                            }
                            className="p-1 rounded hover:bg-surface-hover text-muted hover:text-primary cursor-pointer"
                            aria-label={isCollapsed ? `Expand group ${sec.name}` : `Collapse group ${sec.name}`}
                          >
                            {isCollapsed ? (
                              <ChevronRight className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-medium text-primary truncate">{sec.name}</span>
                              {sec.slug && <span className="text-[11px] font-mono text-muted">/{sec.slug}</span>}
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] ${
                                  sec.isActive
                                    ? 'bg-emerald-500/15 text-emerald-400'
                                    : 'bg-zinc-500/15 text-zinc-400'
                                }`}
                              >
                                {sec.isActive ? 'Active' : 'Inactive'}
                              </span>
                              {sec.isDraft && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-500/15 text-amber-400">
                                  Draft
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-muted">{secItems.length} links</p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {canEdit && (
                            <>
                              <Button
                                variant="secondary"
                                size="sm"
                                leftIcon={<Plus className="w-3.5 h-3.5" />}
                                onClick={() => {
                                  setSelectedSectionId(sec.id);
                                  setEditingItem(null);
                                  setItemForm({
                                    type: 'CUSTOM_LINK',
                                    label: '',
                                    labelKey: '',
                                    url: '',
                                    categoryId: '',
                                    productId: '',
                                    badge: '',
                                    isActive: true,
                                    isDraft: false,
                                  });
                                  setItemErrors({});
                                  setItemModalOpen(true);
                                }}
                              >
                                Add Link
                              </Button>
                              <button
                                type="button"
                                disabled={saveHeaderChangesMutation.isPending}
                                onClick={() => stageToggleSectionActive(sec.id, !sec.isActive)}
                                className="px-2 py-1 rounded border border-theme text-[11px] text-muted hover:text-primary hover:bg-surface-hover cursor-pointer"
                              >
                                {sec.isActive ? 'Disable' : 'Enable'}
                              </button>
                              <button
                                type="button"
                                disabled={idx === 0 || saveHeaderChangesMutation.isPending}
                                onClick={() => {
                                  const next = moveById(sections, sec.id, -1);
                                  if (next) stageReorderSections(next);
                                }}
                                className="p-1.5 rounded hover:bg-surface-hover text-muted hover:text-primary cursor-pointer disabled:cursor-not-allowed disabled:opacity-35"
                                aria-label={`Move group ${sec.name} up`}
                                title="Move up"
                              >
                                <ArrowUp className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === sections.length - 1 || saveHeaderChangesMutation.isPending}
                                onClick={() => {
                                  const next = moveById(sections, sec.id, 1);
                                  if (next) stageReorderSections(next);
                                }}
                                className="p-1.5 rounded hover:bg-surface-hover text-muted hover:text-primary cursor-pointer disabled:cursor-not-allowed disabled:opacity-35"
                                aria-label={`Move group ${sec.name} down`}
                                title="Move down"
                              >
                                <ArrowDown className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSection(sec);
                                  setSectionForm({
                                    name: sec.name,
                                    slug: sec.slug || '',
                                    description: sec.description || '',
                                    isActive: sec.isActive,
                                    isDraft: sec.isDraft,
                                  });
                                  setSectionErrors({});
                                  setSectionModalOpen(true);
                                }}
                                className="p-1.5 rounded hover:bg-surface-hover text-muted hover:text-primary cursor-pointer"
                                aria-label={`Edit group ${sec.name}`}
                                title="Edit group"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleteSectionTarget(sec)}
                              className="p-1.5 rounded hover:bg-surface-hover text-rose-400 cursor-pointer"
                              aria-label={`Delete group ${sec.name}`}
                              title="Delete group"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {!isCollapsed && (
                        <div className="border-t border-theme bg-surface/40 p-3 space-y-2">
                          {secItems.length === 0 ? (
                            <p className="text-xs text-muted italic py-3 text-center">No links in this group yet.</p>
                          ) : (
                            secItems.map((item, itemIdx) => (
                              <div
                                key={item.id}
                                draggable={canEdit && !saveHeaderChangesMutation.isPending}
                                onDragStart={() => setDraggedItemId(item.id)}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={() => {
                                  if (!draggedItemId) return;
                                  const reordered = dropById(secItems, draggedItemId, item.id);
                                  setDraggedItemId(null);
                                  if (reordered) {
                                    stageReorderItems(sec.id, reordered);
                                  }
                                }}
                                className="p-2.5 rounded-lg bg-background border border-theme flex flex-wrap items-center justify-between gap-2"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  {canEdit && <GripVertical className="w-3.5 h-3.5 text-muted cursor-grab shrink-0" />}
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-surface border border-theme text-[10px] font-mono text-amber-400">
                                        {item.type === 'CATEGORY' && <FolderTree className="w-3 h-3" />}
                                        {item.type === 'PRODUCT' && <Layers className="w-3 h-3" />}
                                        {item.type === 'CUSTOM_LINK' && <ExternalLink className="w-3 h-3" />}
                                        {item.type}
                                      </span>
                                      <span className="text-xs font-medium text-primary">{item.label}</span>
                                      {item.badge && (
                                        <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-500/15 text-amber-400">
                                          {item.badge}
                                        </span>
                                      )}
                                      <span
                                        className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                                          item.isActive
                                            ? 'bg-emerald-500/15 text-emerald-400'
                                            : 'bg-zinc-500/15 text-zinc-400'
                                        }`}
                                      >
                                        {item.isActive ? 'Active' : 'Inactive'}
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-muted font-mono truncate">
                                      {item.type === 'CATEGORY' &&
                                        (item.category ? `Category: ${item.category.name}` : item.categoryId)}
                                      {item.type === 'PRODUCT' &&
                                        (item.product ? `Product: ${item.product.name}` : item.productId)}
                                      {item.type === 'CUSTOM_LINK' && (item.url || 'No URL')}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1">
                                  {canEdit && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={saveHeaderChangesMutation.isPending}
                                        onClick={() => stageToggleItemActive(item.id, !item.isActive)}
                                        className="px-2 py-0.5 rounded border border-theme text-[10px] text-muted hover:text-primary hover:bg-surface-hover cursor-pointer"
                                      >
                                        {item.isActive ? 'Disable' : 'Enable'}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={itemIdx === 0 || saveHeaderChangesMutation.isPending}
                                        onClick={() => {
                                          const next = moveById(secItems, item.id, -1);
                                          if (next) {
                                            stageReorderItems(sec.id, next);
                                          }
                                        }}
                                        className="p-1 rounded hover:bg-surface-hover text-muted hover:text-primary cursor-pointer disabled:cursor-not-allowed disabled:opacity-35"
                                        aria-label={`Move link ${item.label} up`}
                                        title="Move up"
                                      >
                                        <ArrowUp className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={itemIdx === secItems.length - 1 || saveHeaderChangesMutation.isPending}
                                        onClick={() => {
                                          const next = moveById(secItems, item.id, 1);
                                          if (next) {
                                            stageReorderItems(sec.id, next);
                                          }
                                        }}
                                        className="p-1 rounded hover:bg-surface-hover text-muted hover:text-primary cursor-pointer disabled:cursor-not-allowed disabled:opacity-35"
                                        aria-label={`Move link ${item.label} down`}
                                        title="Move down"
                                      >
                                        <ArrowDown className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSelectedSectionId(sec.id);
                                          setEditingItem(item);
                                          setItemForm({
                                            type: item.type,
                                            label: item.label,
                                            labelKey: item.labelKey || '',
                                            url: item.url || '',
                                            categoryId: item.categoryId || '',
                                            productId: item.productId || '',
                                            badge: item.badge || '',
                                            isActive: item.isActive,
                                            isDraft: item.isDraft,
                                          });
                                          setItemErrors({});
                                          setItemModalOpen(true);
                                        }}
                                        className="p-1 rounded hover:bg-surface-hover text-muted hover:text-primary cursor-pointer"
                                        aria-label={`Edit link ${item.label}`}
                                        title="Edit link"
                                      >
                                        <Edit3 className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                  {canDelete && (
                                    <button
                                      type="button"
                                      onClick={() => setDeleteItemTarget(item)}
                                      className="p-1 rounded hover:bg-surface-hover text-rose-400 cursor-pointer"
                                      aria-label={`Delete link ${item.label}`}
                                      title="Delete link"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Optional Compact Promotional Features inside Selected Menu */}
          <div className="p-5 rounded-2xl bg-surface border border-theme space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" /> Promotional Features (Optional)
                </h2>
                <p className="text-xs text-muted">
                  Featured editorial cards displayed alongside groups in {activeMenu.name}.
                </p>
              </div>
              {canEdit && (
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => {
                    setEditingFeature(null);
                    setFeatureForm({
                      title: '',
                      description: '',
                      imageUrl: '',
                      ctaText: '',
                      ctaTextKey: '',
                      ctaUrl: '/shop',
                      badge: '',
                      isActive: true,
                      isDraft: false,
                    });
                    setFeatureErrors({});
                    setFeatureModalOpen(true);
                  }}
                >
                  Add Feature Card
                </Button>
              )}
            </div>

            {features.length === 0 ? (
              <p className="text-xs text-muted italic">No promotional feature configured for this menu.</p>
            ) : (
              <div className="space-y-2">
                {features.map((feat, idx) => (
                  <div
                    key={feat.id}
                    draggable={canEdit && !saveHeaderChangesMutation.isPending}
                    onDragStart={() => setDraggedFeatureId(feat.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (!draggedFeatureId) return;
                      const reordered = dropById(features, draggedFeatureId, feat.id);
                      setDraggedFeatureId(null);
                      if (reordered) stageReorderFeatures(reordered);
                    }}
                    className="p-3 rounded-xl bg-background border border-theme flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {canEdit && <GripVertical className="w-4 h-4 text-muted cursor-grab shrink-0" />}
                      <div className="w-12 h-9 rounded-lg overflow-hidden bg-surface border border-theme shrink-0">
                        {feat.imageUrl ? (
                          <img src={feat.imageUrl} alt={feat.title} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-muted">
                            <ImageIcon className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-primary truncate">{feat.title}</span>
                          {feat.badge && (
                            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-500/15 text-amber-400">
                              {feat.badge}
                            </span>
                          )}
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                              feat.isActive
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : 'bg-zinc-500/15 text-zinc-400'
                            }`}
                          >
                            {feat.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                        <div className="text-[11px] text-muted font-mono truncate">
                          {feat.ctaText || 'CTA'} → {feat.ctaUrl}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      {canEdit && (
                        <>
                          <button
                            type="button"
                            disabled={idx === 0 || saveHeaderChangesMutation.isPending}
                            onClick={() => {
                              const next = moveById(features, feat.id, -1);
                              if (next) stageReorderFeatures(next);
                            }}
                            className="p-1 rounded hover:bg-surface-hover text-muted hover:text-primary cursor-pointer disabled:cursor-not-allowed disabled:opacity-35"
                            aria-label={`Move feature ${feat.title} up`}
                            title="Move up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === features.length - 1 || saveHeaderChangesMutation.isPending}
                            onClick={() => {
                              const next = moveById(features, feat.id, 1);
                              if (next) stageReorderFeatures(next);
                            }}
                            className="p-1 rounded hover:bg-surface-hover text-muted hover:text-primary cursor-pointer disabled:cursor-not-allowed disabled:opacity-35"
                            aria-label={`Move feature ${feat.title} down`}
                            title="Move down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingFeature(feat);
                              setFeatureForm({
                                title: feat.title,
                                description: feat.description || '',
                                imageUrl: feat.imageUrl,
                                ctaText: feat.ctaText || '',
                                ctaTextKey: feat.ctaTextKey || '',
                                ctaUrl: feat.ctaUrl,
                                badge: feat.badge || '',
                                isActive: feat.isActive,
                                isDraft: feat.isDraft,
                              });
                              setFeatureErrors({});
                              setFeatureModalOpen(true);
                            }}
                            className="p-1 rounded hover:bg-surface-hover text-muted hover:text-primary cursor-pointer"
                            aria-label={`Edit feature ${feat.title}`}
                            title="Edit feature"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setDeleteFeatureTarget(feat)}
                          className="p-1 rounded hover:bg-surface-hover text-rose-400 cursor-pointer"
                          aria-label={`Delete feature ${feat.title}`}
                          title="Delete feature"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {isMenuDetailLoading ? (
            <div className="p-8 rounded-2xl bg-surface border border-theme text-center text-xs text-muted">
              <Loader2 className="w-4 h-4 animate-spin inline mr-2" /> Loading navigation preview...
            </div>
          ) : (
            <NavigationPreviewPanel menu={activeMenu} allMenus={draftMenus} />
          )}

          {canEdit && (isHeaderDirty || saveHeaderChangesMutation.isPending || headerSaveStatus === 'error') && (
            <div className="sticky bottom-4 z-30 p-3.5 rounded-2xl bg-surface/95 backdrop-blur border border-amber-500/35 shadow-xl flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                {saveHeaderChangesMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
                    <span className="text-primary font-medium">Saving header navigation changes...</span>
                  </>
                ) : headerSaveStatus === 'error' ? (
                  <>
                    <AlertTriangle className="w-4 h-4 text-rose-400" />
                    <span className="text-rose-300 font-medium">Save failed — your draft changes are preserved.</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4 text-amber-300" />
                    <span className="text-primary font-medium">You have unsaved Header Navigation changes.</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                  disabled={!isHeaderDirty || saveHeaderChangesMutation.isPending}
                  onClick={() => setShowDiscardHeaderConfirm(true)}
                >
                  Discard Changes
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Save className="w-3.5 h-3.5" />}
                  isLoading={saveHeaderChangesMutation.isPending}
                  disabled={!isHeaderDirty || saveHeaderChangesMutation.isPending}
                  onClick={() => saveHeaderChangesMutation.mutate()}
                >
                  {saveHeaderChangesMutation.isPending ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: FOOTER NAVIGATION (Simplified 5-Column + Brand Description Editor) */}
      {activeTab === 'footer' && <FooterNavigationEditor onDirtyChange={setIsFooterDirty} />}

      {/* Section Modal */}
      {sectionModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-surface border border-theme rounded-2xl w-full max-w-lg p-6 space-y-4">
            <h3 className="text-base font-semibold text-primary">
              {editingSection ? `Edit Section: ${editingSection.name}` : 'Create Navigation Section'}
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-muted mb-1">Section Title *</label>
                <input
                  type="text"
                  value={sectionForm.name}
                  onChange={(e) => {
                    setSectionForm((p) => ({ ...p, name: e.target.value }));
                    setSectionErrors((p) => clearFieldError(p, 'name'));
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                />
                {getFieldError(sectionErrors, 'name') && (
                  <p className="text-[11px] text-rose-400 mt-1">{getFieldError(sectionErrors, 'name')}</p>
                )}
              </div>
              <div>
                <label className="block text-muted mb-1">Heading URL / Slug</label>
                <input
                  type="text"
                  value={sectionForm.slug}
                  onChange={(e) => setSectionForm((p) => ({ ...p, slug: e.target.value }))}
                  placeholder="e.g. /men/leather-bags"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-muted mb-1">Description</label>
                <textarea
                  rows={2}
                  value={sectionForm.description}
                  onChange={(e) => setSectionForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                />
              </div>
              <div className="flex items-center gap-5 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sectionForm.isActive}
                    onChange={(e) => setSectionForm((p) => ({ ...p, isActive: e.target.checked }))}
                  />
                  <span>Active</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sectionForm.isDraft}
                    onChange={(e) => setSectionForm((p) => ({ ...p, isDraft: e.target.checked }))}
                  />
                  <span>Draft</span>
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-theme">
              <Button variant="secondary" size="sm" onClick={() => setSectionModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  if (!sectionForm.name.trim()) {
                    setSectionErrors({ name: ['Section name is required.'] });
                    return;
                  }
                  stageSaveSection();
                }}
              >
                {editingSection ? 'Save Section' : 'Create Section'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Item Modal */}
      {itemModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-surface border border-theme rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <h3 className="text-base font-semibold text-primary">
              {editingItem ? `Edit Item: ${editingItem.label}` : 'Add Navigation Item'}
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-muted mb-1">Item Type *</label>
                <select
                  aria-label="Navigation Item Type"
                  value={itemForm.type}
                  onChange={(e) => {
                    const nextType = e.target.value as NavigationItemType;
                    setItemForm((p) => ({ ...p, type: nextType }));
                    setItemErrors({});
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                >
                  <option value="CATEGORY">CATEGORY (Existing Category)</option>
                  <option value="PRODUCT">PRODUCT (Existing Product)</option>
                  <option value="CUSTOM_LINK">CUSTOM_LINK (Custom URL)</option>
                </select>
              </div>

              {itemForm.type === 'CATEGORY' && (
                <div>
                  <label className="block text-muted mb-1">Select Category *</label>
                  <select
                    aria-label="Select Category"
                    value={itemForm.categoryId}
                    onChange={(e) => {
                      const cat = categories.find((c) => c.id === e.target.value);
                      setItemForm((p) => ({
                        ...p,
                        categoryId: e.target.value,
                        label: p.label || cat?.name || '',
                      }));
                      setItemErrors((p) => clearFieldError(p, 'categoryId'));
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                  >
                    <option value="">-- Choose a category --</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name} (/{cat.slug})
                      </option>
                    ))}
                  </select>
                  {getFieldError(itemErrors, 'categoryId') && (
                    <p className="text-[11px] text-rose-400 mt-1">{getFieldError(itemErrors, 'categoryId')}</p>
                  )}
                </div>
              )}

              {itemForm.type === 'PRODUCT' && (
                <div>
                  <label className="block text-muted mb-1">Select Product *</label>
                  <select
                    aria-label="Select Product"
                    value={itemForm.productId}
                    onChange={(e) => {
                      const prod = products.find((p) => p.id === e.target.value);
                      setItemForm((p) => ({
                        ...p,
                        productId: e.target.value,
                        label: p.label || prod?.name || '',
                      }));
                      setItemErrors((p) => clearFieldError(p, 'productId'));
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                  >
                    <option value="">-- Choose a product --</option>
                    {products.map((prod) => (
                      <option key={prod.id} value={prod.id}>
                        {prod.name} (/{prod.slug})
                      </option>
                    ))}
                  </select>
                  {getFieldError(itemErrors, 'productId') && (
                    <p className="text-[11px] text-rose-400 mt-1">{getFieldError(itemErrors, 'productId')}</p>
                  )}
                </div>
              )}

              {itemForm.type === 'CUSTOM_LINK' && (
                <div>
                  <label className="block text-muted mb-1">Destination URL *</label>
                  <input
                    type="text"
                    value={itemForm.url}
                    onChange={(e) => {
                      setItemForm((p) => ({ ...p, url: e.target.value }));
                      setItemErrors((p) => clearFieldError(p, 'url'));
                    }}
                    placeholder="/shop or https://..."
                    className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm font-mono"
                  />
                  {getFieldError(itemErrors, 'url') && (
                    <p className="text-[11px] text-rose-400 mt-1">{getFieldError(itemErrors, 'url')}</p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-muted mb-1">Label *</label>
                  <input
                    type="text"
                    value={itemForm.label}
                    onChange={(e) => {
                      setItemForm((p) => ({ ...p, label: e.target.value }));
                      setItemErrors((p) => clearFieldError(p, 'label'));
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                  />
                  {getFieldError(itemErrors, 'label') && (
                    <p className="text-[11px] text-rose-400 mt-1">{getFieldError(itemErrors, 'label')}</p>
                  )}
                </div>
                <div>
                  <label className="block text-muted mb-1">Static i18n Key (labelKey)</label>
                  <input
                    type="text"
                    value={itemForm.labelKey}
                    onChange={(e) => setItemForm((p) => ({ ...p, labelKey: e.target.value }))}
                    placeholder="e.g. nav.men.jackets"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-muted mb-1">Badge (Optional)</label>
                <input
                  type="text"
                  value={itemForm.badge}
                  onChange={(e) => setItemForm((p) => ({ ...p, badge: e.target.value }))}
                  placeholder="e.g. New, Capsule"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                />
              </div>

              <div className="flex items-center gap-5 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={itemForm.isActive}
                    onChange={(e) => setItemForm((p) => ({ ...p, isActive: e.target.checked }))}
                  />
                  <span>Active</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={itemForm.isDraft}
                    onChange={(e) => setItemForm((p) => ({ ...p, isDraft: e.target.checked }))}
                  />
                  <span>Draft</span>
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-theme">
              <Button variant="secondary" size="sm" onClick={() => setItemModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSaveItem}
              >
                {editingItem ? 'Save Item' : 'Create Item'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Promotional Feature Modal */}
      {featureModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-surface border border-theme rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <h3 className="text-base font-semibold text-primary">
              {editingFeature ? `Edit Feature: ${editingFeature.title}` : 'Add Promotional Feature'}
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-muted mb-1">Title *</label>
                <input
                  type="text"
                  value={featureForm.title}
                  onChange={(e) => {
                    setFeatureForm((p) => ({ ...p, title: e.target.value }));
                    setFeatureErrors((p) => clearFieldError(p, 'title'));
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                />
                {getFieldError(featureErrors, 'title') && (
                  <p className="text-[11px] text-rose-400 mt-1">{getFieldError(featureErrors, 'title')}</p>
                )}
              </div>
              <div>
                <label className="block text-muted mb-1">Description</label>
                <textarea
                  rows={2}
                  value={featureForm.description}
                  onChange={(e) => setFeatureForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                />
              </div>
              <div>
                <ImageUploader
                  folder="navigation"
                  value={featureForm.imageUrl}
                  onChange={(url: string) => {
                    setFeatureForm((p) => ({ ...p, imageUrl: url }));
                    setFeatureErrors((p) => clearFieldError(p, 'imageUrl'));
                  }}
                  label="Feature Image *"
                />
                {getFieldError(featureErrors, 'imageUrl') && (
                  <p className="text-[11px] text-rose-400 mt-1">{getFieldError(featureErrors, 'imageUrl')}</p>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-muted mb-1">CTA Label</label>
                  <input
                    type="text"
                    value={featureForm.ctaText}
                    onChange={(e) => setFeatureForm((p) => ({ ...p, ctaText: e.target.value }))}
                    placeholder="Explore Collection"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                  />
                </div>
                <div>
                  <label className="block text-muted mb-1">CTA Static i18n Key (ctaTextKey)</label>
                  <input
                    type="text"
                    value={featureForm.ctaTextKey}
                    onChange={(e) => setFeatureForm((p) => ({ ...p, ctaTextKey: e.target.value }))}
                    placeholder="nav.featured.cta"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-muted mb-1">CTA URL *</label>
                  <input
                    type="text"
                    value={featureForm.ctaUrl}
                    onChange={(e) => {
                      setFeatureForm((p) => ({ ...p, ctaUrl: e.target.value }));
                      setFeatureErrors((p) => clearFieldError(p, 'ctaUrl'));
                    }}
                    placeholder="/shop"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm font-mono"
                  />
                  {getFieldError(featureErrors, 'ctaUrl') && (
                    <p className="text-[11px] text-rose-400 mt-1">{getFieldError(featureErrors, 'ctaUrl')}</p>
                  )}
                </div>
                <div>
                  <label className="block text-muted mb-1">Badge</label>
                  <input
                    type="text"
                    value={featureForm.badge}
                    onChange={(e) => setFeatureForm((p) => ({ ...p, badge: e.target.value }))}
                    placeholder="Featured"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                  />
                </div>
              </div>
              <div className="flex items-center gap-5 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={featureForm.isActive}
                    onChange={(e) => setFeatureForm((p) => ({ ...p, isActive: e.target.checked }))}
                  />
                  <span>Active</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={featureForm.isDraft}
                    onChange={(e) => setFeatureForm((p) => ({ ...p, isDraft: e.target.checked }))}
                  />
                  <span>Draft</span>
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-theme">
              <Button variant="secondary" size="sm" onClick={() => setFeatureModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSaveFeature}
              >
                {editingFeature ? 'Save Feature' : 'Create Feature'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Create Top-Level Menu Modal */}
      {createMenuModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-surface border border-theme rounded-2xl w-full max-w-md p-6 space-y-4">
            <h3 className="text-base font-semibold text-primary">Create Top-Level Navigation Menu</h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-muted mb-1">Display Name *</label>
                <input
                  type="text"
                  value={createMenuForm.name}
                  onChange={(e) => {
                    setCreateMenuForm((p) => ({ ...p, name: e.target.value }));
                    setCreateMenuErrors((p) => clearFieldError(p, 'name'));
                  }}
                  placeholder="e.g. LEATHER BAGS"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                />
                {getFieldError(createMenuErrors, 'name') && (
                  <p className="text-[11px] text-rose-400 mt-1">{getFieldError(createMenuErrors, 'name')}</p>
                )}
              </div>
              <div>
                <label className="block text-muted mb-1">Department / Key *</label>
                <input
                  type="text"
                  value={createMenuForm.department}
                  onChange={(e) => {
                    setCreateMenuForm((p) => ({
                      ...p,
                      department: e.target.value,
                      menuKey: e.target.value,
                    }));
                    setCreateMenuErrors((p) => clearFieldError(p, 'department'));
                  }}
                  placeholder="e.g. leather-bags"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm font-mono"
                />
                {getFieldError(createMenuErrors, 'department') && (
                  <p className="text-[11px] text-rose-400 mt-1">{getFieldError(createMenuErrors, 'department')}</p>
                )}
              </div>
              <div>
                <label className="block text-muted mb-1">Destination URL *</label>
                <input
                  type="text"
                  value={createMenuForm.href}
                  onChange={(e) => {
                    setCreateMenuForm((p) => ({ ...p, href: e.target.value }));
                    setCreateMenuErrors((p) => clearFieldError(p, 'href'));
                  }}
                  placeholder="/leather-bags"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm font-mono"
                />
                {getFieldError(createMenuErrors, 'href') && (
                  <p className="text-[11px] text-rose-400 mt-1">{getFieldError(createMenuErrors, 'href')}</p>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-theme">
              <Button variant="secondary" size="sm" onClick={() => setCreateMenuModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={createMenuMutation.isPending}
                onClick={() => {
                  const errs: Record<string, string[]> = {};
                  if (!createMenuForm.name.trim()) errs.name = ['Display name is required.'];
                  if (!createMenuForm.department.trim()) errs.department = ['Department key is required.'];
                  if (!isValidSafeNavUrl(createMenuForm.href, { required: true })) {
                    errs.href = ['Enter a valid relative (/...) or https:// URL.'];
                  }
                  if (Object.keys(errs).length > 0) {
                    setCreateMenuErrors(errs);
                    return;
                  }
                  createMenuMutation.mutate();
                }}
              >
                Create Menu
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialogs */}
      <ConfirmDialog
        isOpen={Boolean(publishConfirmMenu)}
        onClose={() => !publishMenuMutation.isPending && setPublishConfirmMenu(null)}
        onConfirm={() => {
          if (publishConfirmMenu && !publishMenuMutation.isPending) {
            publishMenuMutation.mutate({
              id: publishConfirmMenu.menu.id,
              mode: publishConfirmMenu.mode,
            });
          }
        }}
        title={publishConfirmMenu?.mode === 'publish' ? 'Publish Navigation Menu' : 'Move Menu to Draft'}
        message={
          publishConfirmMenu?.mode === 'publish'
            ? `Publish "${publishConfirmMenu?.menu.name}" to the public storefront navigation?`
            : `Move "${publishConfirmMenu?.menu.name}" back to draft state?`
        }
        confirmText={publishConfirmMenu?.mode === 'publish' ? 'Publish Menu' : 'Move to Draft'}
        isDestructive={false}
        icon={publishConfirmMenu?.mode === 'publish' ? <Send className="w-5 h-5" /> : <Archive className="w-5 h-5" />}
        isLoading={publishMenuMutation.isPending}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteSectionTarget)}
        onClose={() => setDeleteSectionTarget(null)}
        onConfirm={() => deleteSectionTarget && stageDeleteSection(deleteSectionTarget.id)}
        title="Delete Navigation Section"
        message={`Remove "${deleteSectionTarget?.name}" and its navigation items from draft? Click Save Changes to persist.`}
        confirmText="Remove"
      />

      <ConfirmDialog
        isOpen={Boolean(deleteItemTarget)}
        onClose={() => setDeleteItemTarget(null)}
        onConfirm={() => deleteItemTarget && stageDeleteItem(deleteItemTarget.id)}
        title="Delete Navigation Item"
        message={`Remove "${deleteItemTarget?.label}" from this section in draft? Click Save Changes to persist.`}
        confirmText="Remove"
      />

      <ConfirmDialog
        isOpen={Boolean(deleteFeatureTarget)}
        onClose={() => setDeleteFeatureTarget(null)}
        onConfirm={() => deleteFeatureTarget && stageDeleteFeature(deleteFeatureTarget.id)}
        title="Delete Promotional Feature"
        message={`Remove "${deleteFeatureTarget?.title}" from this menu in draft? Click Save Changes to persist.`}
        confirmText="Remove"
      />

      <ConfirmDialog
        isOpen={Boolean(deleteMenuTarget)}
        onClose={() => setDeleteMenuTarget(null)}
        onConfirm={() => deleteMenuTarget && deleteMenuMutation.mutate(deleteMenuTarget.id)}
        title="Delete Top-Level Menu"
        message={`Delete "${deleteMenuTarget?.name}" and all of its sections and items?`}
        confirmText="Delete"
        isLoading={deleteMenuMutation.isPending}
      />

      <ConfirmDialog
        isOpen={showReconcileConfirm}
        onClose={() => !reconcileMissingCanonicalMutation.isPending && setShowReconcileConfirm(false)}
        onConfirm={() =>
          !reconcileMissingCanonicalMutation.isPending &&
          reconcileMissingCanonicalMutation.mutate()
        }
        title="Create Missing Canonical Menus"
        message={`Create the missing canonical AuraAdorn top-level menu(s) (${reconciliation.missingMenus.join(', ')}) with their exact groups and links? Existing menus will not be overwritten.`}
        confirmText="Create Missing Menus"
        isDestructive={false}
        icon={<Compass className="w-5 h-5" />}
        isLoading={reconcileMissingCanonicalMutation.isPending}
      />

      <ConfirmDialog
        isOpen={showDiscardHeaderConfirm}
        onClose={() => setShowDiscardHeaderConfirm(false)}
        onConfirm={handleDiscardHeaderChanges}
        title="Discard unsaved header changes?"
        message="Restore Header Navigation to its last saved state? All pending unsaved edits will be lost."
        confirmText="Discard Changes"
        cancelText="Keep Editing"
      />

      <HeaderItalianTranslationModal
        isOpen={headerItModalOpen}
        drafts={headerItDrafts}
        onChangeDrafts={setHeaderItDrafts}
        onClose={() => {
          if (!saveHeaderItMutation.isPending) {
            setHeaderItModalOpen(false);
            setHeaderItError(null);
          }
        }}
        onSave={handleRequestSaveHeaderIt}
        isSaving={saveHeaderItMutation.isPending}
        errorMessage={headerItError}
      />

      <ConfirmDialog
        isOpen={showHeaderOverwriteConfirm}
        onClose={() => !saveHeaderItMutation.isPending && setShowHeaderOverwriteConfirm(false)}
        onConfirm={() => !saveHeaderItMutation.isPending && saveHeaderItMutation.mutate({ overwrite: true })}
        title="Overwrite Existing Italian Translation?"
        message="One or more header menus already have an Italian translation. Saving will replace the existing Italian text while keeping English navigation unchanged."
        confirmText="Overwrite Italian"
        cancelText="Cancel"
        isDestructive={false}
        icon={<Languages className="w-5 h-5" />}
        isLoading={saveHeaderItMutation.isPending}
      />

      <ConfirmDialog
        isOpen={Boolean(pendingTabSwitch)}
        onClose={() => setPendingTabSwitch(null)}
        onConfirm={() => {
          const next = pendingTabSwitch;
          setPendingTabSwitch(null);
          if (activeTab === 'header') {
            const restored = cloneNavigationMenus(persistedMenus);
            setDraftMenus(restored);
            syncMenuFormFromActive(restored.find((m) => m.id === selectedMenuId) || null);
            setHeaderSaveStatus('idle');
          }
          if (activeTab === 'footer') {
            setIsFooterDirty(false);
          }
          setMenuFormDirty(false);
          if (next) setActiveTab(next);
        }}
        title="Discard unsaved changes?"
        message="You have unsaved changes on this tab. Discard them and switch tabs?"
        confirmText="Discard Changes"
        cancelText="Keep Editing"
      />
    </div>
  );
};
