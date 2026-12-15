import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  Edit3,
  Globe,
  Languages,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { executeFooterLinkSave } from '@/lib/footerLinkSave';
import { settingsApi } from '@/lib/api/settings';
import { translationsApi } from '@/lib/api/translations';
import {
  FooterTranslationDraft,
  buildFooterTranslationSavePayload,
  computeFooterSourceHashClient,
  generateFooterItalianPreview,
  hasExistingFooterTranslation,
  isFooterTranslationStale,
  isTranslationOverwriteError,
} from '@/lib/navigationTranslationHelpers';
import {
  NavigationItemRecord,
  NavigationMenuRecord,
  canDeleteNavigation,
  canEditNavigation,
  isValidSafeNavUrl,
  navigationApi,
} from '@/lib/api/navigation';
import { FooterLink, FooterSettings } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useBranding } from '@/context/BrandingContext';
import { useToast } from '@/context/ToastContext';
import { clearFieldError, getFieldError, parseApiError } from '@/lib/apiErrors';
import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FormSettingsSkeleton } from '@/components/common/Skeleton';
import { FooterItalianTranslationModal } from '@/components/navigation/FooterItalianTranslationModal';

interface FooterNavigationEditorProps {
  onDirtyChange?: (isDirty: boolean) => void;
}

const APPROVED_FOOTER_MENU_KEYS = ['men', 'women', 'leather-bags', 'leather-accessories'] as const;

const DEFAULT_INFORMATION_LINKS: FooterLink[] = [
  { label: 'Client Care', href: '/client-care' },
  { label: 'Our Craft', href: '/our-craft' },
  { label: 'Europe & Legal', href: '/europe-legal' },
];

const SOCIAL_PLATFORMS = [
  { id: 'instagram', label: 'Instagram', placeholder: 'https://www.instagram.com/auraadornpk_official/' },
  { id: 'facebook', label: 'Facebook', placeholder: 'https://www.facebook.com/...' },
  { id: 'pinterest', label: 'Pinterest', placeholder: 'https://www.pinterest.com/...' },
  { id: 'tiktok', label: 'TikTok', placeholder: 'https://www.tiktok.com/@...' },
  { id: 'youtube', label: 'YouTube', placeholder: 'https://www.youtube.com/@...' },
  { id: 'linkedin', label: 'LinkedIn', placeholder: 'https://www.linkedin.com/company/...' },
] as const;

export const FooterNavigationEditor: React.FC<FooterNavigationEditorProps> = ({ onDirtyChange }) => {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { user, hasRole } = useAuth();
  const { branding } = useBranding();

  const canEditFooterSettings = hasRole(['super_admin', 'store_manager']);
  const canEditNav = canEditNavigation(user?.role);
  const canDeleteNav = canDeleteNavigation(user?.role);

  // 1. Fetch Footer Settings (brandDescription, socialLinks, copyrightText, Information column)
  const {
    data: footerData,
    isLoading: isFooterLoading,
    error: footerLoadError,
    refetch: refetchFooter,
  } = useQuery({
    queryKey: ['admin-footer'],
    queryFn: () => settingsApi.getFooterSettings(),
    staleTime: 60_000,
  });

  // 2. Fetch Canonical Navigation Menus (Men, Women, Leather Bags, Leather Accessories)
  const {
    data: allMenus = [],
    isLoading: isMenusLoading,
    refetch: refetchMenus,
  } = useQuery({
    queryKey: ['admin-navigation-menus'],
    queryFn: () => navigationApi.listMenus(),
  });

  const footerMenus = useMemo(() => {
    const byKey = new Map<string, NavigationMenuRecord>();
    for (const m of allMenus) {
      const k = (m.menuKey || m.department || '').toLowerCase();
      if (APPROVED_FOOTER_MENU_KEYS.includes(k as any) && !byKey.has(k)) {
        byKey.set(k, m);
      }
    }
    return APPROVED_FOOTER_MENU_KEYS.map((k) => byKey.get(k)).filter(
      (m): m is NavigationMenuRecord => Boolean(m)
    );
  }, [allMenus]);

  // Footer Brand & Information state
  const [baseline, setBaseline] = useState<FooterSettings | null>(null);
  const [brandDescription, setBrandDescription] = useState('');
  const [instagramHandle, setInstagramHandle] = useState('');
  const [copyrightText, setCopyrightText] = useState('');
  const [socialLinks, setSocialLinks] = useState<Record<string, string>>({
    instagram: '',
    facebook: '',
    pinterest: '',
    tiktok: '',
    youtube: '',
    linkedin: '',
  });
  const [infoLinks, setInfoLinks] = useState<FooterLink[]>(DEFAULT_INFORMATION_LINKS);
  const [editingInfoIdx, setEditingInfoIdx] = useState<number | null>(null);
  const [infoDraft, setInfoDraft] = useState<FooterLink>({ label: '', href: '/' });
  const [addingInfoOpen, setAddingInfoOpen] = useState(false);
  const [deleteInfoIdx, setDeleteInfoIdx] = useState<number | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [footerItModalOpen, setFooterItModalOpen] = useState(false);
  const [footerItDraft, setFooterItDraft] = useState<FooterTranslationDraft | null>(null);
  const [footerItError, setFooterItError] = useState<string | null>(null);
  const [showFooterOverwriteConfirm, setShowFooterOverwriteConfirm] = useState(false);

  // Inline Canonical Nav Item Add/Edit/Delete state
  const [addingNavSectionId, setAddingNavSectionId] = useState<string | null>(null);
  const [newNavItem, setNewNavItem] = useState({ label: '', url: '/' });
  const [editingNavItemId, setEditingNavItemId] = useState<string | null>(null);
  const [savingNavItemId, setSavingNavItemId] = useState<string | null>(null);
  const [editNavItemForm, setEditNavItemForm] = useState({ label: '', url: '/' });
  const [navItemError, setNavItemError] = useState('');
  const [deleteNavItemTarget, setDeleteNavItemTarget] = useState<NavigationItemRecord | null>(null);

  const hydrateFromFooterData = (data: FooterSettings) => {
    setBaseline(data);
    setBrandDescription(typeof data.brandDescription === 'string' ? data.brandDescription : '');
    setInstagramHandle(typeof data.instagramHandle === 'string' ? data.instagramHandle : '');
    setCopyrightText(typeof data.copyrightText === 'string' ? data.copyrightText : '');

    const loadedSocial: Record<string, string> = {
      instagram: '',
      facebook: '',
      pinterest: '',
      tiktok: '',
      youtube: '',
      linkedin: '',
    };
    if (data.socialLinks && typeof data.socialLinks === 'object') {
      for (const [k, v] of Object.entries(data.socialLinks)) {
        if (typeof v === 'string') loadedSocial[k] = v;
      }
    }
    setSocialLinks(loadedSocial);

    const existingInfoCol = Array.isArray(data.columns)
      ? data.columns.find((c) => /^information$/i.test((c.title || '').trim()))
      : undefined;
    if (existingInfoCol && Array.isArray(existingInfoCol.links)) {
      setInfoLinks(
        existingInfoCol.links.map((l) => ({ label: l.label || '', href: l.href || '' }))
      );
    } else {
      setInfoLinks(DEFAULT_INFORMATION_LINKS.map((l) => ({ ...l })));
    }
    setFieldErrors({});
  };

  useEffect(() => {
    if (footerData) {
      hydrateFromFooterData(footerData);
    }
  }, [footerData]);

  const isDirty = useMemo(() => {
    if (!baseline) return false;
    if (brandDescription !== (baseline.brandDescription || '')) return true;
    if (instagramHandle !== (baseline.instagramHandle || '')) return true;
    if (copyrightText !== (baseline.copyrightText || '')) return true;
    const socialChanged = SOCIAL_PLATFORMS.some(
      (p) => (socialLinks[p.id] || '').trim() !== ((baseline.socialLinks as any)?.[p.id] || '').trim()
    );
    if (socialChanged) return true;

    const baseInfoCol = Array.isArray(baseline.columns)
      ? baseline.columns.find((c) => /^information$/i.test((c.title || '').trim()))
      : undefined;
    const baseInfoLinks = (baseInfoCol?.links || DEFAULT_INFORMATION_LINKS).map((l) => ({
      label: (l.label || '').trim(),
      href: (l.href || '').trim(),
    }));
    const currentInfoLinks = infoLinks.map((l) => ({
      label: (l.label || '').trim(),
      href: (l.href || '').trim(),
    }));
    return JSON.stringify(currentInfoLinks) !== JSON.stringify(baseInfoLinks);
  }, [baseline, brandDescription, instagramHandle, copyrightText, socialLinks, infoLinks]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  // Save Footer Settings Mutation (preserves existing unrelated footer fields)
  const saveFooterMutation = useMutation({
    mutationFn: () => {
      const cleanedSocial: Record<string, string> = {};
      for (const [k, v] of Object.entries(socialLinks)) {
        if (v.trim()) cleanedSocial[k] = v.trim();
      }
      const cleanedInfoLinks = infoLinks
        .filter((l) => l.label.trim() && l.href.trim())
        .map((l) => ({ label: l.label.trim(), href: l.href.trim() }));

      const existingCols = Array.isArray(baseline?.columns) ? baseline!.columns : [];
      const otherCols = existingCols.filter((c) => !/^information$/i.test((c.title || '').trim()));
      const nextColumns = [
        { title: 'Information', links: cleanedInfoLinks },
        ...otherCols,
      ];

      return settingsApi.updateFooterSettings({
        ...(baseline || {}),
        brandDescription: brandDescription.trim() || null,
        instagramHandle: instagramHandle.trim() || null,
        copyrightText: copyrightText.trim() || null,
        socialLinks: cleanedSocial,
        columns: nextColumns,
      });
    },
    onMutate: () => setFieldErrors({}),
    onSuccess: (saved) => {
      if ((saved as any)?._translationStatus?.failed) {
        setFooterItError(
          (saved as any)._translationStatus.error ||
          'Automatic Italian translation failed. Use Translate to Italian to retry.'
        );
        toast.error(
          'Footer settings saved, but automatic Italian translation failed. Click Translate to Italian to retry.'
        );
      } else {
        setFooterItError(null);
        toast.success(
          saved?.translations_it
            ? 'Footer settings saved & Italian translation synced'
            : 'Footer settings saved'
        );
      }
      queryClient.setQueryData(['admin-footer'], saved);
      queryClient.invalidateQueries({ queryKey: ['admin-footer'] });
      hydrateFromFooterData(saved);
      setFooterItModalOpen(false);
      setFooterItDraft(null);
    },
    onError: (err: any) => {
      const parsed = parseApiError(err, 'Failed to save footer settings');
      if (parsed.isValidationError && Object.keys(parsed.fieldErrors).length > 0) {
        setFieldErrors(parsed.fieldErrors);
      }
      toast.error(parsed.message);
    },
  });

  const handleSaveFooterSettings = () => {
    const errs: Record<string, string[]> = {};
    if (brandDescription.length > 600) {
      errs.brandDescription = ['Footer brand description must be 600 characters or fewer.'];
    }
    for (const p of SOCIAL_PLATFORMS) {
      const val = (socialLinks[p.id] || '').trim();
      if (val && !isValidSafeNavUrl(val, { required: false })) {
        errs[`social_${p.id}`] = [`Enter a valid ${p.label} URL (https://...).`];
      }
    }
    infoLinks.forEach((l, idx) => {
      if (!l.label.trim()) errs[`info_${idx}_label`] = ['Link label is required.'];
      if (!isValidSafeNavUrl(l.href, { required: true })) {
        errs[`info_${idx}_href`] = ['Enter a valid destination URL (/... or https://).'];
      }
    });
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    saveFooterMutation.mutate();
  };

  const hasFooterIt = hasExistingFooterTranslation(footerData);
  const [footerCurrentHash, setFooterCurrentHash] = useState<string>('');
  useEffect(() => {
    let cancelled = false;
    if (!hasFooterIt) {
      setFooterCurrentHash('');
      return;
    }
    computeFooterSourceHashClient(
      {
        ...(footerData || {}),
        brandDescription,
        infoHeading: footerData?.infoHeading || '',
        copyrightText,
      },
      infoLinks
    ).then((hash) => {
      if (!cancelled) setFooterCurrentHash(hash);
    });
    return () => {
      cancelled = true;
    };
  }, [hasFooterIt, footerData, brandDescription, copyrightText, infoLinks]);

  const isFooterItStale = isFooterTranslationStale(footerData, footerCurrentHash || undefined);

  const generateFooterItMutation = useMutation({
    mutationFn: () =>
      generateFooterItalianPreview(
        {
          ...(footerData || {}),
          brandDescription,
          infoHeading: footerData?.infoHeading || 'Information',
          copyrightText,
        },
        infoLinks,
        translationsApi.generateItalianPreview
      ),
    onMutate: () => setFooterItError(null),
    onSuccess: (draft) => {
      setFooterItDraft(draft);
      setFooterItModalOpen(true);
      toast.success('Italian footer preview generated for review. Click Save Italian Translation to persist.');
    },
    onError: (err: any) => {
      const msg = parseApiError(err, 'Failed to generate Italian footer translation').message;
      setFooterItError(msg);
      toast.error(msg);
    },
  });

  const saveFooterItMutation = useMutation({
    mutationFn: ({ overwrite }: { overwrite: boolean }) => {
      if (!footerItDraft) throw new Error('No Italian footer translation preview to save.');
      return translationsApi.saveFooterTranslationIt(
        buildFooterTranslationSavePayload(footerItDraft, { overwrite })
      );
    },
    onMutate: () => setFooterItError(null),
    onSuccess: () => {
      setShowFooterOverwriteConfirm(false);
      setFooterItModalOpen(false);
      setFooterItDraft(null);
      toast.success('Footer Italian translation saved');
      queryClient.invalidateQueries({ queryKey: ['admin-footer'] });
    },
    onError: (err: any) => {
      if (isTranslationOverwriteError(err)) {
        setShowFooterOverwriteConfirm(true);
        return;
      }
      const msg = parseApiError(err, 'Failed to save Italian footer translation').message;
      setFooterItError(msg);
      toast.error(msg);
    },
  });

  const handleRequestSaveFooterIt = () => {
    if (hasFooterIt) {
      setShowFooterOverwriteConfirm(true);
      return;
    }
    saveFooterItMutation.mutate({ overwrite: false });
  };

  // Canonical Navigation Item Mutations (for Men, Women, Leather Bags, Leather Accessories)
  const createNavItemMutation = useMutation({
    mutationFn: ({ sectionId, label, url, sortOrder }: { sectionId: string; label: string; url: string; sortOrder: number }) =>
      navigationApi.createItem(sectionId, {
        type: 'CUSTOM_LINK',
        label: label.trim(),
        url: url.trim(),
        sortOrder,
        isActive: true,
        isDraft: false,
      }),
    onSuccess: () => {
      toast.success('Footer link added');
      setAddingNavSectionId(null);
      setNewNavItem({ label: '', url: '/' });
      setNavItemError('');
      queryClient.invalidateQueries({ queryKey: ['admin-navigation-menus'] });
    },
    onError: (err: any) => toast.error(parseApiError(err, 'Failed to add link').message),
  });

  const handleSaveNavItem = async (id: string) => {
    if (!editNavItemForm.label.trim() || !isValidSafeNavUrl(editNavItemForm.url, { required: true })) {
      toast.error('Valid label and URL are required.');
      return;
    }
    await executeFooterLinkSave({
      id,
      label: editNavItemForm.label,
      url: editNavItemForm.url,
      savingLinkId: savingNavItemId,
      setSavingLinkId: setSavingNavItemId,
      saveFn: (itemId, payload) => navigationApi.updateItem(itemId, payload),
      onSuccess: () => {
        toast.success('Footer link updated');
        setEditingNavItemId(null);
        setNavItemError('');
        queryClient.invalidateQueries({ queryKey: ['admin-navigation-menus'] });
      },
      onError: (err: any) => {
        toast.error(parseApiError(err, 'Failed to update link').message);
      },
    });
  };

  const deleteNavItemMutation = useMutation({
    mutationFn: (id: string) => navigationApi.deleteItem(id),
    onSuccess: () => {
      toast.success('Footer link removed');
      setDeleteNavItemTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin-navigation-menus'] });
    },
    onError: (err: any) => toast.error(parseApiError(err, 'Failed to remove link').message),
  });

  const reorderNavItemsMutation = useMutation({
    mutationFn: (items: NavigationItemRecord[]) =>
      navigationApi.reorderItems(items.map((it, idx) => ({ id: it.id, sortOrder: idx }))),
    onSuccess: () => {
      toast.success('Links reordered');
      queryClient.invalidateQueries({ queryKey: ['admin-navigation-menus'] });
    },
    onError: (err: any) => toast.error(parseApiError(err, 'Failed to reorder links').message),
  });

  const moveItem = <T,>(arr: T[], idx: number, dir: -1 | 1): T[] | null => {
    const target = idx + dir;
    if (target < 0 || target >= arr.length) return null;
    const next = [...arr];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    return next;
  };

  if (isFooterLoading || isMenusLoading) {
    return <FormSettingsSkeleton />;
  }

  if (footerLoadError) {
    return (
      <div className="p-6 rounded-2xl bg-surface border border-theme space-y-3">
        <div className="flex items-center gap-2.5 text-rose-400 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{parseApiError(footerLoadError, 'Failed to load footer settings').message}</span>
        </div>
        <Button variant="secondary" size="sm" onClick={() => { refetchFooter(); refetchMenus(); }}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {!canEditFooterSettings && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>Read-only footer settings. Only super_admin or store_manager can save Brand & Information settings.</span>
        </div>
      )}

      {/* A. Brand Section */}
      <section className="p-5 rounded-2xl bg-surface border border-theme space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-theme pb-3">
          <div>
            <h2 className="text-sm font-semibold text-primary">Footer Brand Section</h2>
            <p className="text-xs text-muted">
              Leftmost storefront footer column: brand logo, brand description paragraph, social profiles, and copyright.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {canEditFooterSettings && (
              <div className="flex flex-wrap items-center gap-2">
                <span
                  data-testid="footer-it-status"
                  className={`px-2 py-0.5 rounded-full text-[10px] border ${isFooterItStale
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    : hasFooterIt
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
                      : 'bg-zinc-500/15 text-zinc-400 border-zinc-500/25'
                    }`}
                >
                  {isFooterItStale
                    ? 'IT: Source changed'
                    : hasFooterIt
                      ? 'IT: Translated'
                      : 'IT: Not translated'}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Languages className="w-3.5 h-3.5" />}
                  isLoading={generateFooterItMutation.isPending}
                  disabled={generateFooterItMutation.isPending}
                  onClick={() => generateFooterItMutation.mutate()}
                >
                  {generateFooterItMutation.isPending ? 'Translating...' : 'Translate to Italian'}
                </Button>
              </div>
            )}
            {branding.logoLightUrl || branding.logoUrl ? (
              <img
                src={branding.logoLightUrl || branding.logoUrl || ''}
                alt={branding.platformName || 'AuraAdorn'}
                className="h-7 w-auto object-contain bg-[#0A0908] px-3 py-1 rounded border border-theme"
              />
            ) : null}
          </div>
        </div>

        <div className="space-y-1.5 text-xs">
          <div className="flex items-center justify-between">
            <label htmlFor="footer-brand-description" className="font-medium text-primary">
              Footer Brand Description
            </label>
            <span className="text-[11px] font-mono text-muted">{brandDescription.length}/600</span>
          </div>
          <textarea
            id="footer-brand-description"
            rows={3}
            maxLength={600}
            disabled={!canEditFooterSettings}
            value={brandDescription}
            onChange={(e) => {
              setBrandDescription(e.target.value);
              setFieldErrors((p) => clearFieldError(p, 'brandDescription'));
            }}
            placeholder="Enter the brand description displayed beneath the logo in the storefront footer..."
            className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm disabled:opacity-60"
          />
          {getFieldError(fieldErrors, 'brandDescription') && (
            <p className="text-[11px] text-rose-400">{getFieldError(fieldErrors, 'brandDescription')}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-muted mb-1">Instagram Handle</label>
            <input
              type="text"
              disabled={!canEditFooterSettings}
              value={instagramHandle}
              onChange={(e) => setInstagramHandle(e.target.value)}
              placeholder="@auraadorn"
              className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm disabled:opacity-60"
            />
          </div>
          <div>
            <label className="block text-muted mb-1">Copyright Text</label>
            <input
              type="text"
              disabled={!canEditFooterSettings}
              value={copyrightText}
              onChange={(e) => setCopyrightText(e.target.value)}
              placeholder="© 2026 AuraAdorn. All rights reserved."
              className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm disabled:opacity-60"
            />
          </div>
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex items-center gap-1.5 font-medium text-primary">
            <Globe className="w-3.5 h-3.5 text-amber-400" /> Social Profile Links
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {SOCIAL_PLATFORMS.map((p) => (
              <div key={p.id}>
                <label className="block text-[11px] text-muted mb-0.5">{p.label}</label>
                <input
                  type="text"
                  disabled={!canEditFooterSettings}
                  value={socialLinks[p.id] || ''}
                  onChange={(e) => {
                    setSocialLinks((prev) => ({ ...prev, [p.id]: e.target.value }));
                    setFieldErrors((prev) => clearFieldError(prev, `social_${p.id}`));
                  }}
                  placeholder={p.placeholder}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-background border border-theme text-xs font-mono disabled:opacity-60"
                />
                {getFieldError(fieldErrors, `social_${p.id}`) && (
                  <p className="text-[10px] text-rose-400 mt-0.5">
                    {getFieldError(fieldErrors, `social_${p.id}`)}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>

        {canEditFooterSettings && (
          <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-theme">
            <Button
              variant="outline"
              size="sm"
              disabled={!isDirty || saveFooterMutation.isPending}
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={() => footerData && hydrateFromFooterData(footerData)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={saveFooterMutation.isPending}
              disabled={saveFooterMutation.isPending}
              leftIcon={<Save className="w-3.5 h-3.5" />}
              onClick={handleSaveFooterSettings}
            >
              Save Footer Settings
            </Button>
          </div>
        )}
      </section>

      {/* B. Footer Navigation Columns (5 Storefront Columns Only) */}
      <section className="space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-primary">Footer Navigation Columns (5 Columns)</h2>
          <p className="text-xs text-muted">
            Men, Women, Leather Bags, and Leather Accessories sync directly with the canonical Navigation CMS. Information manages informational footer links.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Columns 1-4: Canonical Navigation Menus */}
          {footerMenus.map((menu) => {
            const activeSections = (menu.sections || []).filter((s) => s.isActive);
            return (
              <div
                key={menu.id}
                data-testid={`footer-col-${menu.menuKey || menu.department}`}
                className="p-4 rounded-2xl bg-surface border border-theme space-y-3"
              >
                <div className="flex items-center justify-between border-b border-theme pb-2">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                      {menu.name}
                    </h3>
                    <span className="text-[11px] font-mono text-muted">
                      {(menu.payload as any)?.href || `/${menu.department}`}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-muted uppercase">Canonical CMS</span>
                </div>

                {activeSections.length === 0 ? (
                  <p className="text-xs text-muted italic">No active groups in this menu.</p>
                ) : (
                  <div className="space-y-3">
                    {activeSections.map((sec) => {
                      const activeItems = (sec.items || []).filter((i) => i.isActive);
                      const isAddingHere = addingNavSectionId === sec.id;
                      return (
                        <div key={sec.id} className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-medium text-muted">{sec.name}</span>
                            {canEditNav && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAddingNavSectionId(isAddingHere ? null : sec.id);
                                  setNewNavItem({ label: '', url: '/' });
                                  setNavItemError('');
                                }}
                                className="inline-flex items-center gap-1 text-[11px] text-amber-400 hover:underline cursor-pointer"
                              >
                                <Plus className="w-3 h-3" /> Add Link
                              </button>
                            )}
                          </div>

                          {isAddingHere && (
                            <div className="p-2.5 rounded-lg bg-background border border-theme space-y-2">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  placeholder="Label *"
                                  value={newNavItem.label}
                                  onChange={(e) => setNewNavItem((p) => ({ ...p, label: e.target.value }))}
                                  className="px-2.5 py-1.5 rounded bg-surface border border-theme text-xs"
                                />
                                <input
                                  type="text"
                                  placeholder="Destination URL (/men/...)"
                                  value={newNavItem.url}
                                  onChange={(e) => setNewNavItem((p) => ({ ...p, url: e.target.value }))}
                                  className="px-2.5 py-1.5 rounded bg-surface border border-theme text-xs font-mono"
                                />
                              </div>
                              {navItemError && <p className="text-[11px] text-rose-400">{navItemError}</p>}
                              <div className="flex justify-end gap-1.5">
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => setAddingNavSectionId(null)}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  variant="primary"
                                  size="sm"
                                  isLoading={createNavItemMutation.isPending}
                                  onClick={() => {
                                    if (!newNavItem.label.trim()) {
                                      setNavItemError('Label is required.');
                                      return;
                                    }
                                    if (!isValidSafeNavUrl(newNavItem.url, { required: true })) {
                                      setNavItemError('Enter a valid relative (/...) or https:// URL.');
                                      return;
                                    }
                                    createNavItemMutation.mutate({
                                      sectionId: sec.id,
                                      label: newNavItem.label,
                                      url: newNavItem.url,
                                      sortOrder: (sec.items || []).length,
                                    });
                                  }}
                                >
                                  Add
                                </Button>
                              </div>
                            </div>
                          )}

                          <div className="space-y-1">
                            {activeItems.map((item, idx) => {
                              const isEditing = editingNavItemId === item.id;
                              const isSavingThisLink = savingNavItemId === item.id;
                              return (
                                <div
                                  key={item.id}
                                  className="px-2.5 py-1.5 rounded-lg bg-background border border-theme flex flex-wrap items-center justify-between gap-2 text-xs"
                                >
                                  {isEditing ? (
                                    <div className="flex-1 flex flex-wrap items-center gap-1.5">
                                      <input
                                        type="text"
                                        disabled={isSavingThisLink}
                                        value={editNavItemForm.label}
                                        onChange={(e) =>
                                          setEditNavItemForm((p) => ({ ...p, label: e.target.value }))
                                        }
                                        className="flex-1 min-w-[120px] px-2 py-1 rounded bg-surface border border-theme text-xs disabled:opacity-60"
                                      />
                                      <input
                                        type="text"
                                        disabled={isSavingThisLink}
                                        value={editNavItemForm.url}
                                        onChange={(e) =>
                                          setEditNavItemForm((p) => ({ ...p, url: e.target.value }))
                                        }
                                        className="flex-1 min-w-[120px] px-2 py-1 rounded bg-surface border border-theme text-xs font-mono disabled:opacity-60"
                                      />
                                      <button
                                        type="button"
                                        disabled={isSavingThisLink}
                                        aria-busy={isSavingThisLink}
                                        onClick={() => handleSaveNavItem(item.id)}
                                        className="p-1 text-emerald-400 hover:bg-surface-hover rounded cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                                        title={isSavingThisLink ? 'Saving link...' : 'Save link'}
                                        aria-label={isSavingThisLink ? 'Saving link' : 'Save link'}
                                      >
                                        {isSavingThisLink ? (
                                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        ) : (
                                          <Check className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isSavingThisLink}
                                        onClick={() => setEditingNavItemId(null)}
                                        className="p-1 text-muted hover:text-primary rounded cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                        title="Cancel edit"
                                        aria-label="Cancel edit"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <>
                                      <div className="min-w-0 flex-1">
                                        <span className="text-primary font-medium">{item.label}</span>
                                        <span className="text-[11px] font-mono text-muted ml-2">
                                          {item.url}
                                        </span>
                                      </div>
                                      {canEditNav && (
                                        <div className="flex items-center gap-0.5 shrink-0">
                                          <button
                                            type="button"
                                            disabled={idx === 0 || reorderNavItemsMutation.isPending}
                                            onClick={() => {
                                              const next = moveItem(activeItems, idx, -1);
                                              if (next) reorderNavItemsMutation.mutate(next);
                                            }}
                                            className="p-1 text-muted hover:text-primary cursor-pointer disabled:cursor-not-allowed disabled:opacity-30"
                                            aria-label={`Move ${item.label} up`}
                                            title="Move up"
                                          >
                                            <ArrowUp className="w-3 h-3" />
                                          </button>
                                          <button
                                            type="button"
                                            disabled={idx === activeItems.length - 1 || reorderNavItemsMutation.isPending}
                                            onClick={() => {
                                              const next = moveItem(activeItems, idx, 1);
                                              if (next) reorderNavItemsMutation.mutate(next);
                                            }}
                                            className="p-1 text-muted hover:text-primary cursor-pointer disabled:cursor-not-allowed disabled:opacity-30"
                                            aria-label={`Move ${item.label} down`}
                                            title="Move down"
                                          >
                                            <ArrowDown className="w-3 h-3" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setEditingNavItemId(item.id);
                                              setEditNavItemForm({ label: item.label, url: item.url || '/' });
                                            }}
                                            className="p-1 text-muted hover:text-primary cursor-pointer"
                                            aria-label={`Edit ${item.label}`}
                                            title="Edit link"
                                          >
                                            <Edit3 className="w-3 h-3" />
                                          </button>
                                          {canDeleteNav && (
                                            <button
                                              type="button"
                                              onClick={() => setDeleteNavItemTarget(item)}
                                              className="p-1 text-rose-400 hover:text-rose-300 cursor-pointer"
                                              aria-label={`Remove ${item.label}`}
                                              title="Remove link"
                                            >
                                              <Trash2 className="w-3 h-3" />
                                            </button>
                                          )}
                                        </div>
                                      )}
                                    </>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {/* Column 5: Information */}
          <div
            data-testid="footer-col-information"
            className="p-4 rounded-2xl bg-surface border border-theme space-y-3"
          >
            <div className="flex items-center justify-between border-b border-theme pb-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Information
                </h3>
                <span className="text-[11px] text-muted">Client Care, Our Craft, Europe & Legal</span>
              </div>
              {canEditFooterSettings && (
                <button
                  type="button"
                  onClick={() => {
                    setAddingInfoOpen((v) => !v);
                    setInfoDraft({ label: '', href: '/' });
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-amber-400 hover:underline cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add Link
                </button>
              )}
            </div>

            {addingInfoOpen && (
              <div className="p-2.5 rounded-lg bg-background border border-theme space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Label (e.g. Client Care)"
                    value={infoDraft.label}
                    onChange={(e) => setInfoDraft((p) => ({ ...p, label: e.target.value }))}
                    className="px-2.5 py-1.5 rounded bg-surface border border-theme text-xs"
                  />
                  <input
                    type="text"
                    placeholder="URL (/client-care)"
                    value={infoDraft.href}
                    onChange={(e) => setInfoDraft((p) => ({ ...p, href: e.target.value }))}
                    className="px-2.5 py-1.5 rounded bg-surface border border-theme text-xs font-mono"
                  />
                </div>
                <div className="flex justify-end gap-1.5">
                  <Button variant="secondary" size="sm" onClick={() => setAddingInfoOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      if (!infoDraft.label.trim() || !isValidSafeNavUrl(infoDraft.href, { required: true })) {
                        toast.error('Valid label and URL are required.');
                        return;
                      }
                      setInfoLinks((prev) => [
                        ...prev,
                        { label: infoDraft.label.trim(), href: infoDraft.href.trim() },
                      ]);
                      setAddingInfoOpen(false);
                    }}
                  >
                    Add
                  </Button>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              {infoLinks.map((link, idx) => {
                const isEditing = editingInfoIdx === idx;
                return (
                  <div
                    key={idx}
                    className="px-2.5 py-1.5 rounded-lg bg-background border border-theme flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    {isEditing ? (
                      <div className="flex-1 flex flex-wrap items-center gap-1.5">
                        <input
                          type="text"
                          value={infoDraft.label}
                          onChange={(e) => setInfoDraft((p) => ({ ...p, label: e.target.value }))}
                          className="flex-1 min-w-[120px] px-2 py-1 rounded bg-surface border border-theme text-xs"
                        />
                        <input
                          type="text"
                          value={infoDraft.href}
                          onChange={(e) => setInfoDraft((p) => ({ ...p, href: e.target.value }))}
                          className="flex-1 min-w-[120px] px-2 py-1 rounded bg-surface border border-theme text-xs font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!infoDraft.label.trim() || !isValidSafeNavUrl(infoDraft.href, { required: true })) {
                              toast.error('Valid label and URL are required.');
                              return;
                            }
                            setInfoLinks((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { label: infoDraft.label.trim(), href: infoDraft.href.trim() }
                                  : item
                              )
                            );
                            setEditingInfoIdx(null);
                          }}
                          className="p-1 text-emerald-400 hover:bg-surface-hover rounded cursor-pointer"
                          aria-label="Save information link"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingInfoIdx(null)}
                          className="p-1 text-muted hover:text-primary rounded cursor-pointer"
                          aria-label="Cancel edit"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0 flex-1">
                          <span className="text-primary font-medium">{link.label}</span>
                          <span className="text-[11px] font-mono text-muted ml-2">{link.href}</span>
                        </div>
                        {canEditFooterSettings && (
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => {
                                const next = moveItem(infoLinks, idx, -1);
                                if (next) setInfoLinks(next);
                              }}
                              className="p-1 text-muted hover:text-primary cursor-pointer disabled:cursor-not-allowed disabled:opacity-30"
                              aria-label={`Move ${link.label} up`}
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === infoLinks.length - 1}
                              onClick={() => {
                                const next = moveItem(infoLinks, idx, 1);
                                if (next) setInfoLinks(next);
                              }}
                              className="p-1 text-muted hover:text-primary cursor-pointer disabled:cursor-not-allowed disabled:opacity-30"
                              aria-label={`Move ${link.label} down`}
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingInfoIdx(idx);
                                setInfoDraft({ ...link });
                              }}
                              className="p-1 text-muted hover:text-primary cursor-pointer"
                              aria-label={`Edit ${link.label}`}
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteInfoIdx(idx)}
                              className="p-1 text-rose-400 hover:text-rose-300 cursor-pointer"
                              aria-label={`Remove ${link.label}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            {canEditFooterSettings && isDirty && (
              <div className="pt-2 border-t border-theme flex justify-end">
                <Button
                  variant="primary"
                  size="sm"
                  isLoading={saveFooterMutation.isPending}
                  onClick={handleSaveFooterSettings}
                >
                  Save Information Links
                </Button>
              </div>
            )}
          </div>
        </div>
      </section>

      <ConfirmDialog
        isOpen={Boolean(deleteNavItemTarget)}
        onClose={() => setDeleteNavItemTarget(null)}
        onConfirm={() => deleteNavItemTarget && deleteNavItemMutation.mutate(deleteNavItemTarget.id)}
        title="Remove Footer Link"
        message={`Remove "${deleteNavItemTarget?.label}" from this canonical navigation group?`}
        confirmText="Remove"
        isLoading={deleteNavItemMutation.isPending}
      />

      <ConfirmDialog
        isOpen={deleteInfoIdx !== null}
        onClose={() => setDeleteInfoIdx(null)}
        onConfirm={() => {
          if (deleteInfoIdx !== null) {
            setInfoLinks((prev) => prev.filter((_, i) => i !== deleteInfoIdx));
            setDeleteInfoIdx(null);
          }
        }}
        title="Remove Information Link"
        message={`Remove "${deleteInfoIdx !== null ? infoLinks[deleteInfoIdx]?.label : ''}" from the Information column?`}
        confirmText="Remove"
      />

      <FooterItalianTranslationModal
        isOpen={footerItModalOpen}
        draft={footerItDraft}
        onChangeDraft={setFooterItDraft}
        onClose={() => {
          if (!saveFooterItMutation.isPending) {
            setFooterItModalOpen(false);
            setFooterItError(null);
          }
        }}
        onSave={handleRequestSaveFooterIt}
        isSaving={saveFooterItMutation.isPending}
        hasExistingTranslation={hasFooterIt}
        isStale={isFooterItStale}
        errorMessage={footerItError}
      />

      <ConfirmDialog
        isOpen={showFooterOverwriteConfirm}
        onClose={() => !saveFooterItMutation.isPending && setShowFooterOverwriteConfirm(false)}
        onConfirm={() => !saveFooterItMutation.isPending && saveFooterItMutation.mutate({ overwrite: true })}
        title="Overwrite Existing Footer Italian Translation?"
        message="Footer settings already have an Italian translation. Saving will replace the existing Italian text while keeping English footer settings unchanged."
        confirmText="Overwrite Italian"
        cancelText="Cancel"
        isDestructive={false}
        icon={<Languages className="w-5 h-5" />}
        isLoading={saveFooterItMutation.isPending}
      />
    </div>
  );
};
