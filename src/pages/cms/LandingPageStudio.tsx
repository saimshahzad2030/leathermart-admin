import React, { useState } from 'react';
import { useQuery, useQueries, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Edit3,
  Eye,
  Trash2,
  ArrowUp,
  ArrowDown,
  Globe,
  CheckCircle2,
  AlertTriangle,
  EyeOff,
  Send,
  Archive,
  X,
  Loader2,
  Languages,
  RotateCcw,
} from 'lucide-react';
import {
  landingPageApi,
  LandingSectionDetail,
  LandingSectionSummary,
  LandingSectionType,
  LANDING_SECTION_TYPE_LABELS,
  canEditLandingSection,
  canPublishLandingSection,
} from '@/lib/api/landingPage';
import { translationsApi } from '@/lib/api/translations';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { parseApiError, clearFieldError, getFieldError } from '@/lib/apiErrors';
import { Button } from '@/components/common/Button';
import { RefreshButton } from '@/components/common/RefreshButton';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { BulkLandingTranslationModal } from '@/components/cms/BulkLandingTranslationModal';
import {
  buildLandingEnglishPayload,
  buildLandingItPayload,
  executeLandingSaveWithTranslation,
  mergeLandingItalianDraft,
} from '@/lib/landingTranslationSave';
import { ImageUploader } from '@/components/forms/ImageUploader';
import {
  getPublicationBadgeMeta,
  hasMeaningfulDraftChanges,
  initializeSectionEditorState,
  mergeLocalizedSectionPreview,
  moveArrayItem,
  resolveSectionPublicationState,
  updateLocalizedItem,
} from '@/lib/landingPageHelpers';
import {
  DEFAULT_TRUST_PRESENTATION,
  TRUST_ALIGN_OPTIONS,
  TRUST_CARD_SURFACE_OPTIONS,
  TRUST_COLUMNS_OPTIONS,
  TRUST_DESCRIPTION_VARIANT_OPTIONS,
  TRUST_ICON_OPTIONS,
  TRUST_ICON_SIZE_OPTIONS,
  TRUST_MAX_WIDTH_OPTIONS,
  TRUST_SECTION_PADDING_OPTIONS,
  TRUST_SPACING_OPTIONS,
  TRUST_TITLE_VARIANT_OPTIONS,
  buildTrustSectionBackendPayload,
  buildTrustTranslationItPayload,
  mergeTrustPreviewContent,
  normalizeTrustPresentation,
  normalizeTrustSectionContent,
  TrustPresentationConfig,
} from '@/lib/trustSectionConfig';
import {
  DEFAULT_CRAFTSMANSHIP_PRESENTATION,
  buildCraftsmanshipBackendPayload,
  buildCraftsmanshipTranslationItPayload,
  mergeCraftsmanshipPreviewContent,
  normalizeCraftsmanshipContent,
} from '@/lib/craftsmanshipConfig';
import { CraftsmanshipDesigner } from '@/components/cms/CraftsmanshipDesigner';
import {
  DEFAULT_LEATHER_DETAIL_PRESENTATION,
  buildLeatherDetailBackendPayload,
  buildLeatherDetailTranslationItPayload,
  mergeLeatherDetailPreviewContent,
  normalizeLeatherDetailContent,
} from '@/lib/leatherDetailConfig';
import { LeatherDetailDesigner } from '@/components/cms/LeatherDetailDesigner';
import { LandingSectionPreview } from '@/components/cms/LandingSectionPreview';

const DEFAULT_CONTENT_BY_TYPE: Record<LandingSectionType, Record<string, any>> = {
  hero: { title: '', eyebrow: '', subtitle: '', primaryCtaLabel: '', primaryCtaHref: '/shop', backgroundImage: '' },
  editorial_story: {
    eyebrow: '',
    heading: '',
    subheading: '',
    quote: '',
    body1: '',
    body2: '',
    ctaLabel: '',
    ctaHref: '/our-craft',
    caption: '',
    macroDetail: '',
    mainImage: '',
    detailImage: '',
  },
  craftsmanship: {
    heading: '',
    eyebrow: '',
    body: '',
    pillars: [],
    calloutHeading: '',
    calloutDesc: '',
    ctaLabel: '',
    ctaHref: '/our-craft',
    presentation: { ...DEFAULT_CRAFTSMANSHIP_PRESENTATION },
  },
  leather_detail_showcase: {
    heading: '',
    eyebrow: '',
    subheading: '',
    body: '',
    grainImage: '',
    grainImageAlt: '',
    imageEyebrow: '',
    imageTitle: '',
    imageCaption: '',
    specsTitle: '',
    specsDescription: '',
    specs: [],
    features: [],
    ctaLabel: '',
    ctaHref: '/shop',
    presentation: { ...DEFAULT_LEATHER_DETAIL_PRESENTATION },
  },
  signature_banner: { heading: '', eyebrow: '', body: '', image: '', ctaLabel: '', ctaHref: '/shop?collection=signature' },
  trust_section: {
    eyebrow: '',
    heading: '',
    description: '',
    perks: [{ iconName: 'ShieldCheck', title: '', description: '', subtext: '' }],
    presentation: { ...DEFAULT_TRUST_PRESENTATION },
  },
  social_editorial: { heading: '', eyebrow: '', handle: '@AURAADORN', looks: [] },
};

export const LandingPageStudio: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const canEdit = canEditLandingSection(user?.role);
  const canPublish = canPublishLandingSection(user?.role);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [activeLang, setActiveLang] = useState<'en' | 'it'>('en');
  const [isDirty, setIsDirty] = useState(false);

  const [sectionKey, setSectionKey] = useState('');
  const [sectionType, setSectionType] = useState<LandingSectionType>('hero');
  const [title, setTitle] = useState('');
  const [isVisible, setIsVisible] = useState(true);
  const [draftEn, setDraftEn] = useState<Record<string, any>>({});
  const [draftIt, setDraftIt] = useState<Record<string, any>>({});
  const [editorStatus, setEditorStatus] = useState<{
    isPublished: boolean;
    publishedAt: string | null;
    version: number;
    hasUnpublishedChanges: boolean;
  }>({ isPublished: false, publishedAt: null, version: 1, hasUnpublishedChanges: false });
  const [isItStale, setIsItStale] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState('');

  const [trustDesignerTab, setTrustDesignerTab] = useState<'content' | 'design'>('content');
  const [trustPreviewViewport, setTrustPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [deleteTarget, setDeleteTarget] = useState<LandingSectionSummary | null>(null);
  const [publishTarget, setPublishTarget] = useState<LandingSectionSummary | null>(null);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [isBulkTranslateOpen, setIsBulkTranslateOpen] = useState(false);
  const [initialDraftEn, setInitialDraftEn] = useState<Record<string, any> | null>(null);
  const [initialDraftIt, setInitialDraftIt] = useState<Record<string, any> | null>(null);
  const [itSyncError, setItSyncError] = useState<string | null>(null);
  const [loadingEditId, setLoadingEditId] = useState<string | null>(null);
  const [editLoadError, setEditLoadError] = useState<string | null>(null);
  const [editTargetRow, setEditTargetRow] = useState<LandingSectionSummary | null>(null);
  const [togglingVisibilityId, setTogglingVisibilityId] = useState<string | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [unpublishingId, setUnpublishingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reorderingId, setReorderingId] = useState<string | null>(null);

  const { data: sections = [], isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['admin-landing-sections'],
    queryFn: landingPageApi.listSections,
  });

  // Hydrate published section details when the list endpoint does not include hasUnpublishedChanges
  const publishedDetailQueries = useQueries({
    queries: sections
      .filter((sec) => sec.isPublished && typeof sec.hasUnpublishedChanges !== 'boolean')
      .map((sec) => ({
        queryKey: ['admin-landing-section-detail', sec.id],
        queryFn: () => landingPageApi.getSection(sec.id),
        staleTime: 0,
      })),
  });

  const detailById = new Map<string, LandingSectionDetail>();
  publishedDetailQueries.forEach((q) => {
    if (q.data) {
      detailById.set(q.data.id, q.data);
    }
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-landing-sections'] });
    queryClient.invalidateQueries({ queryKey: ['admin-landing-section-detail'] });
  };

  const existingTypes = new Set(sections.map((s) => s.sectionType));
  const availableSectionTypes = (Object.keys(LANDING_SECTION_TYPE_LABELS) as LandingSectionType[]).filter(
    (t) => !existingTypes.has(t)
  );

  const openCreate = () => {
    const firstType = availableSectionTypes[0] || 'hero';
    setIsCreating(true);
    setEditingId(null);
    setActiveLang('en');
    setSectionKey('');
    setSectionType(firstType);
    setTitle('');
    setIsVisible(true);
    setDraftEn({ ...DEFAULT_CONTENT_BY_TYPE[firstType] });
    setDraftIt({});
    setInitialDraftEn(null);
    setInitialDraftIt(null);
    setItSyncError(null);
    setTrustDesignerTab('content');
    setEditorStatus({ isPublished: false, publishedAt: null, version: 1, hasUnpublishedChanges: false });
    setIsItStale(false);
    setFieldErrors({});
    setFormError('');
    setIsDirty(false);
  };

  const openEdit = async (sec: LandingSectionSummary) => {
    if (loadingEditId) return;
    setIsCreating(false);
    setEditingId(sec.id);
    setEditTargetRow(sec);
    setLoadingEditId(sec.id);
    setEditLoadError(null);
    setActiveLang('en');
    setSectionKey(sec.sectionKey);
    setSectionType(sec.sectionType);
    setTitle(sec.title);
    setIsVisible(sec.isVisible);
    setTrustDesignerTab('content');
    setFieldErrors({});
    setFormError('');
    setIsDirty(false);

    try {
      const detail = await landingPageApi.getSection(sec.id);
      queryClient.setQueryData(['admin-landing-section-detail', sec.id], detail);
      const initialized = initializeSectionEditorState(detail);
      setSectionKey(initialized.sectionKey);
      setSectionType(initialized.sectionType);
      setTitle(initialized.title);
      setIsVisible(initialized.isVisible);
      const normalizedEn =
        initialized.sectionType === 'trust_section'
          ? normalizeTrustSectionContent(initialized.draftEn)
          : initialized.sectionType === 'craftsmanship'
            ? normalizeCraftsmanshipContent(initialized.draftEn)
            : initialized.sectionType === 'leather_detail_showcase'
              ? normalizeLeatherDetailContent(initialized.draftEn)
              : initialized.draftEn;
      setDraftEn(normalizedEn);
      setDraftIt(initialized.draftIt);
      setInitialDraftEn(normalizedEn);
      setInitialDraftIt(initialized.draftIt);
      setItSyncError(null);
      setEditorStatus({
        isPublished: initialized.isPublished,
        publishedAt: initialized.publishedAt,
        version: initialized.version,
        hasUnpublishedChanges: initialized.hasUnpublishedChanges,
      });
      setIsItStale(initialized.isItStale);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Failed to load section details');
      setEditLoadError(parsed.message);
      toast.error(parsed.message);
    } finally {
      setLoadingEditId(null);
    }
  };

  const performCloseEditor = () => {
    setShowDiscardConfirm(false);
    setEditingId(null);
    setIsCreating(false);
    setLoadingEditId(null);
    setEditLoadError(null);
    setEditTargetRow(null);
    setIsDirty(false);
    setFieldErrors({});
    setFormError('');
    setItSyncError(null);
    setInitialDraftEn(null);
    setInitialDraftIt(null);
  };

  const closeEditor = () => {
    if (isDirty) {
      setShowDiscardConfirm(true);
      return;
    }
    performCloseEditor();
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payloadDraftContent = buildLandingEnglishPayload(sectionType, draftEn);
      return executeLandingSaveWithTranslation({
        isCreating,
        sectionType,
        payloadDraftContent,
        draftIt,
        initialDraftEn,
        initialDraftIt,
        wasItStale: isItStale,
        saveSourceFn: () => {
          if (isCreating) {
            return landingPageApi.createSection({
              sectionKey: sectionKey.trim(),
              sectionType,
              title: title.trim(),
              sortOrder: sections.length,
              isVisible,
              draftContent: payloadDraftContent,
            });
          }
          return landingPageApi.updateSectionDraft(editingId!, {
            title: title.trim(),
            isVisible,
            draftContent: payloadDraftContent,
          });
        },
        generatePreviewFn: translationsApi.generateItalianPreview,
        saveItFn: landingPageApi.updateTranslationIt,
      });
    },
    onMutate: () => {
      setFormError('');
      setFieldErrors({});
      setItSyncError(null);
    },
    onSuccess: (res) => {
      const saved = res.savedSection;
      if (saved?.draftContent) {
        const normalizedEn =
          saved.sectionType === 'trust_section'
            ? normalizeTrustSectionContent(saved.draftContent)
            : saved.sectionType === 'craftsmanship'
              ? normalizeCraftsmanshipContent(saved.draftContent)
              : saved.sectionType === 'leather_detail_showcase'
                ? normalizeLeatherDetailContent(saved.draftContent)
                : saved.draftContent;
        setDraftEn(normalizedEn);
        setInitialDraftEn(normalizedEn);
      }
      if (saved?.draftTranslationsIt) {
        setDraftIt(saved.draftTranslationsIt);
        setInitialDraftIt(saved.draftTranslationsIt);
      }
      if (saved?.id) {
        queryClient.setQueryData(['admin-landing-section-detail', saved.id], saved);
      }
      setEditorStatus((prev) => ({
        isPublished: saved?.isPublished ?? prev.isPublished,
        publishedAt: saved?.publishedAt ?? prev.publishedAt,
        version: saved?.version ?? prev.version,
        hasUnpublishedChanges: Boolean(
          saved?.isPublished &&
          hasMeaningfulDraftChanges(saved.sectionType, saved.draftContent, saved.publishedContent)
        ),
      }));
      setFormError('');
      setFieldErrors({});
      setIsDirty(false);
      if (isCreating) {
        setIsCreating(false);
        setEditingId(saved.id);
      }
      invalidateAll();

      if (res.translationFailed) {
        setItSyncError(res.translationError || 'Italian translation failed');
        setIsItStale(true);
        toast.error(
          `${isCreating ? 'Section created' : 'Changes saved'}, but Italian translation failed. Retry below.`
        );
        return;
      }

      setItSyncError(null);
      setIsItStale(Boolean(saved?.translationStatus?.isItStale));
      toast.success(
        res.translationSynced
          ? isCreating
            ? 'Section created & translated to Italian'
            : 'Changes saved & Italian translation synced'
          : 'Changes saved'
      );
    },
    onError: (err: any) => {
      const parsed = parseApiError(err, 'Failed to save changes');
      if (parsed.isValidationError && Object.keys(parsed.fieldErrors).length > 0) {
        const normalized: Record<string, string[]> = {};
        for (const [k, msgs] of Object.entries(parsed.fieldErrors)) {
          const cleanKey = k.replace(/^(draftContent|content)\./, '');
          normalized[cleanKey] = msgs;
        }
        setFieldErrors(normalized);
        setFormError(parsed.message || 'Please fix the highlighted fields.');
      } else {
        setFormError(parsed.message);
        toast.error(parsed.message);
      }
    },
  });

  const retryItMutation = useMutation({
    mutationFn: async () => {
      if (!editingId) throw new Error('Section must be saved before retrying translation.');
      const payloadDraftContent = buildLandingEnglishPayload(sectionType, draftEn);
      const preview = await translationsApi.generateItalianPreview({
        resourceType: 'landing_section',
        fields: payloadDraftContent,
      });
      const mergedIt = mergeLandingItalianDraft({
        existingIt: draftIt,
        initialIt: initialDraftIt,
        generatedFields: preview.translatedFields,
        overwrite: false,
      });
      const itPayload = buildLandingItPayload(sectionType, mergedIt, payloadDraftContent);
      return landingPageApi.updateTranslationIt(editingId, itPayload);
    },
    onSuccess: (updated) => {
      if (updated?.draftTranslationsIt) {
        setDraftIt(updated.draftTranslationsIt);
        setInitialDraftIt(updated.draftTranslationsIt);
      }
      if (updated?.id) {
        queryClient.setQueryData(['admin-landing-section-detail', updated.id], updated);
      }
      setItSyncError(null);
      setIsItStale(false);
      invalidateAll();
      toast.success('Italian translation saved');
    },
    onError: (err: any) => {
      const msg = parseApiError(err, 'Failed to retry Italian translation').message;
      setItSyncError(msg);
      toast.error(msg);
    },
  });

  const publishMutation = useMutation({
    mutationFn: (id: string) => landingPageApi.publishSection(id),
    onMutate: (id) => setPublishingId(id),
    onSuccess: (published) => {
      if (published?.id) {
        queryClient.setQueryData(['admin-landing-section-detail', published.id], published);
        queryClient.setQueryData<LandingSectionSummary[]>(
          ['admin-landing-sections'],
          (prev) =>
            prev?.map((item) =>
              item.id === published.id
                ? {
                    ...item,
                    isPublished: true,
                    hasUnpublishedChanges: false,
                    version: published.version ?? item.version,
                    publishedAt: published.publishedAt ?? item.publishedAt,
                    translationStatus: published.translationStatus ?? item.translationStatus,
                  }
                : item
            ) ?? prev
        );
        if (editingId === published.id) {
          setEditorStatus({
            isPublished: true,
            publishedAt: published.publishedAt ?? null,
            version: published.version ?? 1,
            hasUnpublishedChanges: false,
          });
        }
      }
      toast.success('Section published');
      invalidateAll();
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to publish'),
    onSettled: () => setPublishingId(null),
  });

  const unpublishMutation = useMutation({
    mutationFn: (id: string) => landingPageApi.unpublishSection(id),
    onMutate: (id) => setUnpublishingId(id),
    onSuccess: (unpublished) => {
      if (unpublished?.id) {
        queryClient.setQueryData(['admin-landing-section-detail', unpublished.id], unpublished);
        queryClient.setQueryData<LandingSectionSummary[]>(
          ['admin-landing-sections'],
          (prev) =>
            prev?.map((item) =>
              item.id === unpublished.id
                ? {
                    ...item,
                    isPublished: false,
                    version: unpublished.version ?? item.version,
                  }
                : item
            ) ?? prev
        );
      }
      toast.success('Section unpublished (draft preserved)');
      invalidateAll();
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to unpublish'),
    onSettled: () => setUnpublishingId(null),
  });

  const toggleVisibilityMutation = useMutation({
    mutationFn: ({ id, nextVisible }: { id: string; nextVisible: boolean }) =>
      landingPageApi.updateSectionDraft(id, { isVisible: nextVisible }),
    onMutate: ({ id }) => setTogglingVisibilityId(id),
    onSuccess: (updated) => {
      if (updated?.id) {
        queryClient.setQueryData(['admin-landing-section-detail', updated.id], updated);
      }
      toast.success('Visibility updated');
      invalidateAll();
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to update visibility'),
    onSettled: () => setTogglingVisibilityId(null),
  });

  const reorderMutation = useMutation({
    mutationFn: ({ items }: { items: Array<{ id: string; sortOrder: number }>; movedId: string }) =>
      landingPageApi.reorderSections(items),
    onMutate: ({ movedId }) => setReorderingId(movedId),
    onSuccess: () => {
      toast.success('Sections reordered');
      invalidateAll();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to reorder sections');
      refetch();
    },
    onSettled: () => setReorderingId(null),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => landingPageApi.deleteSection(id),
    onMutate: (id) => setDeletingId(id),
    onSuccess: () => {
      toast.success('Section deleted');
      setDeleteTarget(null);
      invalidateAll();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Cannot delete section');
    },
    onSettled: () => setDeletingId(null),
  });

  const handleMove = (index: number, direction: -1 | 1) => {
    if (reorderMutation.isPending) return;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sections.length) return;
    const reordered = [...sections];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    reorderMutation.mutate({
      items: reordered.map((s, idx) => ({ id: s.id, sortOrder: idx })),
      movedId: moved.id,
    });
  };

  const currentFields = activeLang === 'en' ? draftEn : draftIt;
  const setField = (key: string, value: any) => {
    setIsDirty(true);
    setFieldErrors((prev) => clearFieldError(prev, key));
    if (activeLang === 'en') {
      setDraftEn((prev) => ({ ...prev, [key]: value }));
    } else {
      setDraftIt((prev) => ({ ...prev, [key]: value }));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-serif-luxury text-primary">Landing Page Studio</h1>
          <p className="text-xs text-muted mt-0.5">
            Manage homepage editorial sections, visibility, EN/IT localization, and publication
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <RefreshButton onRefresh={() => refetch()} isRefreshing={isFetching} title="Refresh sections" />
          {canEdit && (
            <>
              <Button
                type="button"
                variant="outline"
                size="md"
                disabled={sections.length === 0 || isBulkTranslateOpen}
                onClick={() => setIsBulkTranslateOpen(true)}
                leftIcon={<Languages className="w-4 h-4 text-amber-500" />}
              >
                Translate All Sections to Italian
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={openCreate}
                disabled={availableSectionTypes.length === 0}
                title={
                  availableSectionTypes.length === 0
                    ? 'All available section types have been added.'
                    : 'Add Section'
                }
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Add Section
              </Button>
            </>
          )}
        </div>
      </div>

      {error ? (
        <div className="p-6 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-between">
          <span className="text-sm">Failed to load landing page sections.</span>
          <Button variant="secondary" size="sm" onClick={() => refetch()}>Retry</Button>
        </div>
      ) : isLoading ? (
        <div className="p-8 text-center text-muted text-sm">Loading landing page sections...</div>
      ) : sections.length === 0 ? (
        <div className="p-12 rounded-2xl bg-surface border border-theme text-center space-y-3">
          <p className="text-sm text-primary font-medium">No landing page sections configured yet.</p>
          {canEdit && (
            <Button variant="primary" size="sm" onClick={openCreate}>Create First Section</Button>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-surface border border-theme overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-theme text-muted uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Order</th>
                <th className="py-3 px-4">Section</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Visibility</th>
                <th className="py-3 px-4">Publication</th>
                <th className="py-3 px-4">IT Translation</th>
                <th className="py-3 px-4">Updated</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-theme">
              {sections.map((sec, idx) => {
                const isRowPublishing = publishingId === sec.id;
                const isRowUnpublishing = unpublishingId === sec.id;
                const isRowTogglingVisibility = togglingVisibilityId === sec.id;
                const isRowDeleting = deletingId === sec.id;
                const isRowEditing = loadingEditId === sec.id;
                const isRowReordering = reorderingId === sec.id;

                const pubState = resolveSectionPublicationState(sec, {
                  detail: detailById.get(sec.id),
                  isPublishing: isRowPublishing,
                });
                const pubBadge = getPublicationBadgeMeta(pubState);

                return (
                  <tr key={sec.id} className="hover:bg-surface-hover/50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1">
                        <span className="font-mono w-5">{sec.sortOrder}</span>
                        {canPublish && (
                          <>
                            <button
                              type="button"
                              disabled={idx === 0 || reorderMutation.isPending}
                              onClick={() => handleMove(idx, -1)}
                              className="p-1 rounded hover:bg-surface-hover cursor-pointer disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60"
                              aria-label={`Move ${sec.title} up`}
                              title={idx === 0 ? 'Already first' : 'Move up'}
                            >
                              {isRowReordering ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <ArrowUp className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={idx === sections.length - 1 || reorderMutation.isPending}
                              onClick={() => handleMove(idx, 1)}
                              className="p-1 rounded hover:bg-surface-hover cursor-pointer disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60"
                              aria-label={`Move ${sec.title} down`}
                              title={idx === sections.length - 1 ? 'Already last' : 'Move down'}
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-primary">{sec.title}</div>
                      <div className="text-[11px] font-mono text-muted">{sec.sectionKey}</div>
                    </td>
                    <td className="py-3 px-4">{LANDING_SECTION_TYPE_LABELS[sec.sectionType] || sec.sectionType}</td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        disabled={!canEdit || isRowTogglingVisibility}
                        onClick={() => toggleVisibilityMutation.mutate({ id: sec.id, nextVisible: !sec.isVisible })}
                        aria-label={sec.isVisible ? `Hide ${sec.title}` : `Show ${sec.title}`}
                        title={
                          !canEdit
                            ? 'Insufficient permissions'
                            : sec.isVisible
                              ? 'Click to hide section'
                              : 'Click to show section'
                        }
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${sec.isVisible ? 'bg-emerald-500/10 text-emerald-400' : 'bg-zinc-500/10 text-zinc-400'
                          }`}
                      >
                        {isRowTogglingVisibility ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : sec.isVisible ? (
                          <Eye className="w-3 h-3" />
                        ) : (
                          <EyeOff className="w-3 h-3" />
                        )}
                        {isRowTogglingVisibility ? 'Updating...' : sec.isVisible ? 'Visible' : 'Hidden'}
                      </button>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        data-testid={`publication-badge-${sec.sectionKey}`}
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${pubBadge.className}`}
                      >
                        {pubState === 'publishing' && <Loader2 className="w-3 h-3 animate-spin" />}
                        {pubBadge.label}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {!sec.translationStatus.hasIt ? (
                        <span className="text-muted">Missing IT</span>
                      ) : sec.translationStatus.isItStale ? (
                        <span className="inline-flex items-center gap-1 text-amber-400">
                          <AlertTriangle className="w-3 h-3" /> Stale
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <CheckCircle2 className="w-3 h-3" /> IT Ready
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-muted">{new Date(sec.updatedAt).toLocaleDateString()}</td>
                    <td className="py-3 px-4 text-right space-x-1">
                      {canEdit && (
                        <button
                          type="button"
                          disabled={Boolean(loadingEditId)}
                          onClick={() => openEdit(sec)}
                          className="p-1.5 rounded hover:bg-surface-hover text-muted hover:text-primary cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60"
                          title={isRowEditing ? 'Loading section...' : 'Edit Section'}
                          aria-label={`Edit ${sec.title}`}
                        >
                          {isRowEditing ? (
                            <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                          ) : (
                            <Edit3 className="w-4 h-4" />
                          )}
                        </button>
                      )}
                      {canPublish && (
                        <>
                          {(pubState === 'draft' || pubState === 'unpublished_changes' || pubState === 'publishing') && (
                            <button
                              type="button"
                              disabled={isRowPublishing}
                              onClick={() => setPublishTarget(sec)}
                              className={`p-1.5 rounded hover:bg-surface-hover cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${pubState === 'unpublished_changes' ? 'text-amber-400' : 'text-emerald-400'
                                }`}
                              title={
                                isRowPublishing
                                  ? 'Publishing...'
                                  : pubState === 'unpublished_changes'
                                    ? 'Publish Changes'
                                    : 'Publish'
                              }
                              aria-label={
                                pubState === 'unpublished_changes'
                                  ? `Publish changes for ${sec.title}`
                                  : `Publish ${sec.title}`
                              }
                            >
                              {isRowPublishing ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Send className="w-4 h-4" />
                              )}
                            </button>
                          )}
                          {sec.isPublished && (
                            <button
                              type="button"
                              disabled={isRowUnpublishing || isRowPublishing}
                              onClick={() => unpublishMutation.mutate(sec.id)}
                              className="p-1.5 rounded hover:bg-surface-hover text-amber-400 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60"
                              title={isRowUnpublishing ? 'Unpublishing...' : 'Unpublish'}
                              aria-label={`Unpublish ${sec.title}`}
                            >
                              {isRowUnpublishing ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Archive className="w-4 h-4" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={sec.isPublished || isRowDeleting}
                            onClick={() => setDeleteTarget(sec)}
                            className="p-1.5 rounded hover:bg-surface-hover text-rose-400 cursor-pointer disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60"
                            title={
                              isRowDeleting
                                ? 'Deleting...'
                                : sec.isPublished
                                  ? 'Unpublish before deleting'
                                  : 'Delete Section'
                            }
                            aria-label={`Delete ${sec.title}`}
                          >
                            {isRowDeleting ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Editor Modal */}
      {(isCreating || editingId) && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-surface border border-theme rounded-2xl w-full max-w-5xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-theme pb-3">
              <h2 className="text-lg font-semibold text-primary">
                {isCreating ? 'Create Landing Section' : `Edit: ${title}`}
              </h2>
              <button
                type="button"
                onClick={closeEditor}
                className="p-1 text-muted hover:text-primary cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 rounded"
                aria-label="Close editor"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingEditId ? (
              <div data-testid="editor-loading-skeleton" className="space-y-4 py-4 animate-pulse">
                <div className="flex items-center gap-2 text-xs text-muted">
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  <span>Loading section details...</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="h-10 rounded-lg bg-background border border-theme" />
                  <div className="h-10 rounded-lg bg-background border border-theme" />
                </div>
                <div className="h-28 rounded-xl bg-background border border-theme" />
                <div className="h-44 rounded-xl bg-background border border-theme" />
              </div>
            ) : editLoadError ? (
              <div className="p-5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 space-y-3">
                <p className="text-sm font-medium">{editLoadError}</p>
                <div className="flex items-center gap-2">
                  {editTargetRow && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setLoadingEditId(null);
                        openEdit(editTargetRow);
                      }}
                    >
                      Retry
                    </Button>
                  )}
                  <Button variant="secondary" size="sm" onClick={performCloseEditor}>
                    Close
                  </Button>
                </div>
              </div>
            ) : (
              <>
                {!isCreating && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-theme pb-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveLang('en')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium ${activeLang === 'en' ? 'bg-amber-500/15 text-amber-400' : 'text-muted'
                          }`}
                      >
                        <Globe className="w-3.5 h-3.5 inline mr-1" /> English (Canonical)
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveLang('it')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium ${activeLang === 'it' ? 'bg-amber-500/15 text-amber-400' : 'text-muted'
                          }`}
                      >
                        <Globe className="w-3.5 h-3.5 inline mr-1" /> Italiano
                      </button>
                    </div>
                    <div className="flex items-center gap-2 text-[11px]">
                      <span
                        className={`px-2 py-0.5 rounded-full ${editorStatus.isPublished
                          ? 'bg-emerald-500/10 text-emerald-400'
                          : 'bg-zinc-500/10 text-zinc-400'
                          }`}
                      >
                        {editorStatus.isPublished ? `Published v${editorStatus.version}` : 'Unpublished Draft'}
                      </span>
                      {editorStatus.hasUnpublishedChanges && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400">
                          Draft differs from live
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {itSyncError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-200 text-xs flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                      <span>
                        <strong>English content saved,</strong> but Italian translation failed: {itSyncError}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      isLoading={retryItMutation.isPending}
                      disabled={saveMutation.isPending || retryItMutation.isPending}
                      onClick={() => retryItMutation.mutate()}
                      leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                    >
                      Retry Italian Translation
                    </Button>
                  </div>
                )}

                {activeLang === 'it' && (
                  <div className="flex items-center justify-between gap-3">
                    {isItStale ? (
                      <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2 flex-1">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>English source content changed. Clicking Save Changes will refresh Italian translations.</span>
                      </div>
                    ) : (
                      <span className="text-xs text-muted">
                        Italian translations update automatically when you click Save Changes (or edit fields below directly).
                      </span>
                    )}
                  </div>
                )}

                {formError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                    {formError}
                  </div>
                )}

                {activeLang === 'en' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-muted mb-1">Section Key</label>
                      <input
                        type="text"
                        disabled={!isCreating}
                        aria-invalid={Boolean(getFieldError(fieldErrors, 'sectionKey'))}
                        value={sectionKey}
                        onChange={(e) => {
                          setIsDirty(true);
                          setFieldErrors((prev) => clearFieldError(prev, 'sectionKey'));
                          setSectionKey(e.target.value);
                        }}
                        placeholder="e.g. hero"
                        className={`w-full px-3 py-2 rounded-lg bg-background border text-sm ${getFieldError(fieldErrors, 'sectionKey') ? 'border-rose-500' : 'border-theme'
                          }`}
                      />
                      {getFieldError(fieldErrors, 'sectionKey') && (
                        <p className="text-[11px] text-rose-400 mt-1">{getFieldError(fieldErrors, 'sectionKey')}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs text-muted mb-1">Section Type</label>
                      <select
                        disabled={!isCreating || availableSectionTypes.length === 0}
                        value={sectionType}
                        onChange={(e) => {
                          const t = e.target.value as LandingSectionType;
                          setIsDirty(true);
                          setSectionType(t);
                          setDraftEn({ ...DEFAULT_CONTENT_BY_TYPE[t] });
                        }}
                        className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                      >
                        {(isCreating
                          ? availableSectionTypes.map((k) => [k, LANDING_SECTION_TYPE_LABELS[k]] as const)
                          : (Object.entries(LANDING_SECTION_TYPE_LABELS) as [LandingSectionType, string][])
                        ).map(([k, label]) => (
                          <option key={k} value={k}>{label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-muted mb-1">Admin Title</label>
                      <input
                        type="text"
                        aria-invalid={Boolean(getFieldError(fieldErrors, 'title'))}
                        value={title}
                        onChange={(e) => {
                          setIsDirty(true);
                          setFieldErrors((prev) => clearFieldError(prev, 'title'));
                          setTitle(e.target.value);
                        }}
                        className={`w-full px-3 py-2 rounded-lg bg-background border text-sm ${getFieldError(fieldErrors, 'title') ? 'border-rose-500' : 'border-theme'
                          }`}
                      />
                      {getFieldError(fieldErrors, 'title') && (
                        <p className="text-[11px] text-rose-400 mt-1">{getFieldError(fieldErrors, 'title')}</p>
                      )}
                    </div>
                  </div>
                )}

                {/* Standardized Content / Visual Design Tabs & Live Viewport Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-theme pb-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTrustDesignerTab('content')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium ${trustDesignerTab === 'content' || activeLang === 'it'
                        ? 'bg-amber-500/15 text-amber-400'
                        : 'text-muted'
                        }`}
                    >
                      {sectionType === 'trust_section'
                        ? 'Content & Cards'
                        : sectionType === 'craftsmanship'
                          ? 'Content & Pillars'
                          : sectionType === 'leather_detail_showcase'
                            ? 'Content & Anatomy'
                            : 'Content'}
                    </button>
                    {activeLang === 'en' && (
                      <button
                        type="button"
                        onClick={() => setTrustDesignerTab('design')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium ${trustDesignerTab === 'design' ? 'bg-amber-500/15 text-amber-400' : 'text-muted'
                          }`}
                      >
                        Visual Design & Layout
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-muted mr-1">Live Preview:</span>
                    <button
                      type="button"
                      onClick={() => setTrustPreviewViewport('desktop')}
                      className={`px-2 py-1 rounded text-[11px] ${trustPreviewViewport === 'desktop' ? 'bg-amber-500/20 text-amber-400' : 'text-muted'
                        }`}
                    >
                      Desktop
                    </button>
                    <button
                      type="button"
                      onClick={() => setTrustPreviewViewport('mobile')}
                      className={`px-2 py-1 rounded text-[11px] ${trustPreviewViewport === 'mobile' ? 'bg-amber-500/20 text-amber-400' : 'text-muted'
                        }`}
                    >
                      Mobile
                    </button>
                  </div>
                </div>

                {activeLang === 'en' && trustDesignerTab === 'design' && sectionType !== 'trust_section' && sectionType !== 'craftsmanship' && sectionType !== 'leather_detail_showcase' && (
                  <div className="p-4 rounded-xl bg-background border border-theme space-y-2">
                    <div className="text-xs font-semibold text-primary uppercase tracking-wider">
                      Storefront Layout & Visual Presentation
                    </div>
                    <p className="text-xs text-muted leading-relaxed">
                      Visual layout, typography, spacing, and color tokens for{' '}
                      <span className="font-mono text-primary">{LANDING_SECTION_TYPE_LABELS[sectionType]}</span> are
                      governed by the AuraAdorn Storefront theme. Backend schema for this section stores content and media
                      fields only.
                    </p>
                  </div>
                )}

                {/* Type-specific content fields */}
                {(trustDesignerTab === 'content' || activeLang === 'it' || sectionType === 'trust_section' || sectionType === 'craftsmanship' || sectionType === 'leather_detail_showcase') && (
                  <div className="space-y-3">
                    {sectionType === 'hero' && (trustDesignerTab === 'content' || activeLang === 'it') && (
                      <>
                        <input
                          type="text"
                          placeholder={activeLang === 'it' ? `Title (EN: ${draftEn.title || ''})` : 'Title *'}
                          value={currentFields.title || ''}
                          onChange={(e) => setField('title', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                        />
                        <input
                          type="text"
                          placeholder="Eyebrow"
                          value={currentFields.eyebrow || ''}
                          onChange={(e) => setField('eyebrow', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                        />
                        <textarea
                          placeholder="Subtitle"
                          value={currentFields.subtitle || ''}
                          onChange={(e) => setField('subtitle', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                          rows={2}
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder={
                              activeLang === 'it'
                                ? `Primary CTA Label (EN: ${draftEn.primaryCtaLabel || ''})`
                                : 'Primary CTA Label'
                            }
                            value={currentFields.primaryCtaLabel || ''}
                            onChange={(e) => setField('primaryCtaLabel', e.target.value)}
                            className="px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                          />
                          {activeLang === 'en' && (
                            <input
                              type="text"
                              placeholder="Primary CTA Href (/shop)"
                              value={currentFields.primaryCtaHref || ''}
                              onChange={(e) => setField('primaryCtaHref', e.target.value)}
                              className="px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                            />
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder={
                              activeLang === 'it'
                                ? `Secondary CTA Label (EN: ${draftEn.secondaryCtaLabel || ''})`
                                : 'Secondary CTA Label (Optional)'
                            }
                            value={currentFields.secondaryCtaLabel || ''}
                            onChange={(e) => setField('secondaryCtaLabel', e.target.value)}
                            className="px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                          />
                          {activeLang === 'en' && (
                            <input
                              type="text"
                              placeholder="Secondary CTA Href (/our-craft)"
                              value={currentFields.secondaryCtaHref || ''}
                              onChange={(e) => setField('secondaryCtaHref', e.target.value)}
                              className="px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                            />
                          )}
                        </div>
                        <input
                          type="text"
                          placeholder={
                            activeLang === 'it'
                              ? `Background Image Alt (EN: ${draftEn.backgroundImageAlt || ''})`
                              : 'Background Image Alt Text'
                          }
                          value={currentFields.backgroundImageAlt || ''}
                          onChange={(e) => setField('backgroundImageAlt', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                        />
                        {activeLang === 'en' && (
                          <ImageUploader
                            folder="editorial"
                            value={currentFields.backgroundImage || ''}
                            onChange={(url: string) => setField('backgroundImage', url)}
                            label="Hero Background Image"
                          />
                        )}
                        <div className="space-y-2 pt-2 border-t border-theme">
                          <div className="flex items-center justify-between">
                            <label className="text-xs text-muted">Hero Feature Items</label>
                            <button
                              type="button"
                              onClick={() => {
                                const list = Array.isArray(currentFields.features) ? [...currentFields.features] : [];
                                setField('features', [...list, '']);
                              }}
                              className="text-xs text-amber-400 hover:underline"
                            >
                              + Add Feature
                            </button>
                          </div>
                          {(Array.isArray(currentFields.features) ? currentFields.features : []).map(
                            (feat: string, fIdx: number, arr: string[]) => (
                              <div key={fIdx} className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={feat}
                                  placeholder={`Feature ${fIdx + 1}`}
                                  onChange={(e) => {
                                    const next = [...arr];
                                    next[fIdx] = e.target.value;
                                    setField('features', next);
                                  }}
                                  className="flex-1 px-3 py-1.5 rounded-lg bg-background border border-theme text-xs"
                                />
                                <button
                                  type="button"
                                  disabled={fIdx === 0}
                                  onClick={() => {
                                    const next = [...arr];
                                    [next[fIdx - 1], next[fIdx]] = [next[fIdx], next[fIdx - 1]];
                                    setField('features', next);
                                  }}
                                  className="p-1 text-muted hover:text-primary disabled:opacity-30"
                                  aria-label="Move feature up"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={fIdx === arr.length - 1}
                                  onClick={() => {
                                    const next = [...arr];
                                    [next[fIdx + 1], next[fIdx]] = [next[fIdx], next[fIdx + 1]];
                                    setField('features', next);
                                  }}
                                  className="p-1 text-muted hover:text-primary disabled:opacity-30"
                                  aria-label="Move feature down"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setField('features', arr.filter((_, i) => i !== fIdx))}
                                  className="p-1 text-rose-400 hover:text-rose-300"
                                  aria-label="Remove feature"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )
                          )}
                        </div>
                      </>
                    )}

                    {sectionType === 'editorial_story' && (trustDesignerTab === 'content' || activeLang === 'it') && (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder="Eyebrow"
                            value={currentFields.eyebrow || ''}
                            onChange={(e) => setField('eyebrow', e.target.value)}
                            className="px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                          />
                          <input
                            type="text"
                            placeholder={activeLang === 'it' ? `Heading (EN: ${draftEn.heading || ''})` : 'Heading *'}
                            value={currentFields.heading || ''}
                            onChange={(e) => setField('heading', e.target.value)}
                            className="px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                          />
                        </div>
                        <input
                          type="text"
                          placeholder="Subheading"
                          value={currentFields.subheading || ''}
                          onChange={(e) => setField('subheading', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                        />
                        <input
                          type="text"
                          placeholder="Editorial Quote"
                          value={currentFields.quote || ''}
                          onChange={(e) => setField('quote', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                        />
                        <textarea
                          placeholder="Body Paragraph 1"
                          value={currentFields.body1 ?? currentFields.body ?? ''}
                          onChange={(e) => setField('body1', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                          rows={2}
                        />
                        <textarea
                          placeholder="Body Paragraph 2"
                          value={currentFields.body2 || ''}
                          onChange={(e) => setField('body2', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                          rows={2}
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder="Main Image Caption"
                            value={currentFields.caption || ''}
                            onChange={(e) => setField('caption', e.target.value)}
                            className="px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                          />
                          <input
                            type="text"
                            placeholder="Detail Image Label"
                            value={currentFields.macroDetail || ''}
                            onChange={(e) => setField('macroDetail', e.target.value)}
                            className="px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder="CTA Label"
                            value={currentFields.ctaLabel || ''}
                            onChange={(e) => setField('ctaLabel', e.target.value)}
                            className="px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                          />
                          <input
                            type="text"
                            placeholder="CTA Href (/our-craft)"
                            value={currentFields.ctaHref || ''}
                            onChange={(e) => setField('ctaHref', e.target.value)}
                            className="px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                          />
                        </div>
                        {activeLang === 'en' && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <ImageUploader
                              folder="editorial"
                              value={currentFields.mainImage || currentFields.primaryImage || ''}
                              onChange={(url: string) => setField('mainImage', url)}
                              label="Main Image"
                            />
                            <ImageUploader
                              folder="editorial"
                              value={currentFields.detailImage || currentFields.secondaryImage || ''}
                              onChange={(url: string) => setField('detailImage', url)}
                              label="Detail Image"
                            />
                          </div>
                        )}
                      </>
                    )}

                    {sectionType === 'craftsmanship' && (
                      <CraftsmanshipDesigner
                        activeLang={activeLang}
                        activeTab={trustDesignerTab}
                        draftEn={draftEn}
                        draftIt={draftIt}
                        currentFields={currentFields}
                        setField={setField}
                        fieldErrors={fieldErrors}
                      />
                    )}

                    {sectionType === 'leather_detail_showcase' && (
                      <LeatherDetailDesigner
                        activeLang={activeLang}
                        activeTab={trustDesignerTab}
                        draftEn={draftEn}
                        draftIt={draftIt}
                        currentFields={currentFields}
                        setField={setField}
                        fieldErrors={fieldErrors}
                      />
                    )}

                    {sectionType === 'signature_banner' && (trustDesignerTab === 'content' || activeLang === 'it') && (
                      <>
                        <input
                          type="text"
                          placeholder={activeLang === 'it' ? `Heading (EN: ${draftEn.heading || ''})` : 'Heading *'}
                          value={currentFields.heading || ''}
                          onChange={(e) => setField('heading', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                        />
                        <input
                          type="text"
                          placeholder="Eyebrow"
                          value={currentFields.eyebrow || ''}
                          onChange={(e) => setField('eyebrow', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                        />
                        <textarea
                          placeholder="Body"
                          value={currentFields.body || ''}
                          onChange={(e) => setField('body', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                          rows={3}
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder={activeLang === 'it' ? `CTA Label (EN: ${draftEn.ctaLabel || ''})` : 'CTA Label'}
                            value={currentFields.ctaLabel || ''}
                            onChange={(e) => setField('ctaLabel', e.target.value)}
                            className="px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                          />
                          {activeLang === 'en' && (
                            <input
                              type="text"
                              placeholder="CTA Href"
                              value={currentFields.ctaHref || ''}
                              onChange={(e) => setField('ctaHref', e.target.value)}
                              className="px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                            />
                          )}
                        </div>
                        <input
                          type="text"
                          placeholder={
                            activeLang === 'it'
                              ? `Banner Image Alt (EN: ${draftEn.imageAlt || ''})`
                              : 'Banner Image Alt Text'
                          }
                          value={currentFields.imageAlt || ''}
                          onChange={(e) => setField('imageAlt', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                        />
                        {activeLang === 'en' && (
                          <ImageUploader
                            folder="editorial"
                            value={currentFields.image || ''}
                            onChange={(url: string) => setField('image', url)}
                            label="Banner Image"
                          />
                        )}
                      </>
                    )}

                    {sectionType === 'trust_section' && (
                      <div className="space-y-4">

                        {/* Content Tab */}
                        {(trustDesignerTab === 'content' || activeLang === 'it') && (
                          <div className="space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                type="text"
                                placeholder={activeLang === 'it' ? `Eyebrow (EN: ${draftEn.eyebrow || ''})` : 'Eyebrow'}
                                value={currentFields.eyebrow || ''}
                                onChange={(e) => setField('eyebrow', e.target.value)}
                                className="px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                              />
                              <input
                                type="text"
                                placeholder={activeLang === 'it' ? `Heading (EN: ${draftEn.heading || ''})` : 'Heading'}
                                value={currentFields.heading || ''}
                                onChange={(e) => setField('heading', e.target.value)}
                                className="px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                              />
                            </div>
                            <textarea
                              placeholder={
                                activeLang === 'it' ? `Description (EN: ${draftEn.description || ''})` : 'Description'
                              }
                              value={currentFields.description ?? currentFields.body ?? ''}
                              onChange={(e) => setField('description', e.target.value)}
                              rows={2}
                              className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                            />

                            <div className="space-y-2 pt-2 border-t border-theme">
                              {(() => {
                                const enPerks: Array<{
                                  title?: string;
                                  description?: string;
                                  iconName?: string;
                                  subtext?: string;
                                }> = Array.isArray(draftEn.perks) ? draftEn.perks : [];
                                const currentPerks: Array<{
                                  title?: string;
                                  description?: string;
                                  iconName?: string;
                                  subtext?: string;
                                }> = Array.isArray(currentFields.perks) ? currentFields.perks : [];
                                const displayPerks =
                                  activeLang === 'it'
                                    ? Array.from(
                                      { length: Math.max(currentPerks.length, enPerks.length) },
                                      (_, i) => currentPerks[i] || { title: '', description: '' }
                                    )
                                    : currentPerks;

                                return (
                                  <>
                                    <div className="flex items-center justify-between">
                                      <label className="text-xs text-muted">
                                        Trust Perks / Cards ({displayPerks.length})
                                      </label>
                                      {activeLang === 'en' && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setField('perks', [
                                              ...currentPerks,
                                              { iconName: 'ShieldCheck', title: '', description: '', subtext: '' },
                                            ]);
                                          }}
                                          className="text-xs text-amber-400 hover:underline"
                                        >
                                          + Add Card
                                        </button>
                                      )}
                                    </div>
                                    {displayPerks.length === 0 ? (
                                      <p className="text-xs text-muted italic">No trust cards configured yet.</p>
                                    ) : (
                                      displayPerks.map((p, idx, arr) => {
                                        const enRef = enPerks[idx];
                                        return (
                                          <div key={idx} className="p-3 rounded-lg bg-background border border-theme space-y-2">
                                            <div className="flex flex-wrap items-center gap-2">
                                              <span className="text-[11px] font-mono text-muted w-6 shrink-0">
                                                #{idx + 1}
                                              </span>
                                              {activeLang === 'en' && (
                                                <select
                                                  aria-label={`Card ${idx + 1} Icon`}
                                                  value={p.iconName || 'ShieldCheck'}
                                                  onChange={(e) => {
                                                    const next = [...arr];
                                                    next[idx] = { ...p, iconName: e.target.value };
                                                    setField('perks', next);
                                                  }}
                                                  className="px-2 py-1 rounded bg-surface border border-theme text-xs"
                                                >
                                                  {TRUST_ICON_OPTIONS.map((iconOpt) => (
                                                    <option key={iconOpt} value={iconOpt}>
                                                      {iconOpt}
                                                    </option>
                                                  ))}
                                                </select>
                                              )}
                                              <input
                                                type="text"
                                                placeholder={
                                                  activeLang === 'it' && enRef?.title
                                                    ? `Card Title (EN: ${enRef.title})`
                                                    : 'Card Title *'
                                                }
                                                value={p.title || ''}
                                                onChange={(e) => {
                                                  if (activeLang === 'it') {
                                                    setField(
                                                      'perks',
                                                      updateLocalizedItem(currentFields.perks, draftEn.perks, idx, {
                                                        title: e.target.value,
                                                      })
                                                    );
                                                  } else {
                                                    const next = [...arr];
                                                    next[idx] = { ...p, title: e.target.value };
                                                    setField('perks', next);
                                                  }
                                                }}
                                                className="flex-1 min-w-[160px] px-2.5 py-1 rounded bg-surface border border-theme text-xs"
                                              />
                                              {activeLang === 'en' && (
                                                <div className="flex items-center gap-1">
                                                  <button
                                                    type="button"
                                                    disabled={idx === 0}
                                                    onClick={() => setField('perks', moveArrayItem(arr, idx, -1))}
                                                    className="p-1 text-muted hover:text-primary disabled:opacity-30"
                                                    aria-label="Move perk up"
                                                  >
                                                    <ArrowUp className="w-3.5 h-3.5" />
                                                  </button>
                                                  <button
                                                    type="button"
                                                    disabled={idx === arr.length - 1}
                                                    onClick={() => setField('perks', moveArrayItem(arr, idx, 1))}
                                                    className="p-1 text-muted hover:text-primary disabled:opacity-30"
                                                    aria-label="Move perk down"
                                                  >
                                                    <ArrowDown className="w-3.5 h-3.5" />
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={() => setField('perks', arr.filter((_, i) => i !== idx))}
                                                    className="text-rose-400 text-xs px-2"
                                                  >
                                                    Remove
                                                  </button>
                                                </div>
                                              )}
                                            </div>
                                            <textarea
                                              placeholder={
                                                activeLang === 'it' && enRef?.description
                                                  ? `Card Description (EN: ${enRef.description})`
                                                  : 'Card Description *'
                                              }
                                              value={p.description || ''}
                                              onChange={(e) => {
                                                if (activeLang === 'it') {
                                                  setField(
                                                    'perks',
                                                    updateLocalizedItem(currentFields.perks, draftEn.perks, idx, {
                                                      description: e.target.value,
                                                    })
                                                  );
                                                } else {
                                                  const next = [...arr];
                                                  next[idx] = { ...p, description: e.target.value };
                                                  setField('perks', next);
                                                }
                                              }}
                                              rows={2}
                                              className="w-full px-2.5 py-1 rounded bg-surface border border-theme text-xs"
                                            />
                                            <input
                                              type="text"
                                              placeholder={
                                                activeLang === 'it' && enRef?.subtext
                                                  ? `Card Footer / Sub-label (EN: ${enRef.subtext})`
                                                  : 'Card Footer / Sub-label (optional)'
                                              }
                                              value={p.subtext || ''}
                                              onChange={(e) => {
                                                if (activeLang === 'it') {
                                                  setField(
                                                    'perks',
                                                    updateLocalizedItem(currentFields.perks, draftEn.perks, idx, {
                                                      subtext: e.target.value,
                                                    })
                                                  );
                                                } else {
                                                  const next = [...arr];
                                                  next[idx] = { ...p, subtext: e.target.value };
                                                  setField('perks', next);
                                                }
                                              }}
                                              className="w-full px-2.5 py-1 rounded bg-surface border border-theme text-xs"
                                            />
                                          </div>
                                        );
                                      })
                                    )}
                                  </>
                                );
                              })()}
                            </div>
                          </div>
                        )}

                        {/* Visual Design Tab */}
                        {activeLang === 'en' && trustDesignerTab === 'design' && (() => {
                          const pres = normalizeTrustPresentation(draftEn.presentation);
                          const setPres = <K extends keyof TrustPresentationConfig>(
                            key: K,
                            val: TrustPresentationConfig[K]
                          ) => {
                            setField('presentation', { ...pres, [key]: val });
                          };

                          return (
                            <div className="space-y-4 p-3 rounded-xl bg-background border border-theme">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-primary uppercase tracking-wider">
                                  Presentation & Layout Controls
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setField('presentation', { ...DEFAULT_TRUST_PRESENTATION })}
                                  className="text-xs text-amber-400 hover:underline"
                                >
                                  Reset to Storefront Defaults
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                                <div>
                                  <label className="block text-muted mb-1">Columns (Desktop)</label>
                                  <select
                                    aria-label="Trust Section Columns"
                                    value={pres.columns}
                                    onChange={(e) => setPres('columns', Number(e.target.value) as TrustPresentationConfig['columns'])}
                                    className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
                                  >
                                    {TRUST_COLUMNS_OPTIONS.map((c) => (
                                      <option key={c} value={c}>
                                        {c} {c === 1 ? 'Column' : 'Columns'}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-muted mb-1">Section Alignment</label>
                                  <select
                                    aria-label="Section Alignment"
                                    value={pres.sectionAlign}
                                    onChange={(e) => setPres('sectionAlign', e.target.value as TrustPresentationConfig['sectionAlign'])}
                                    className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
                                  >
                                    {TRUST_ALIGN_OPTIONS.map((a) => (
                                      <option key={a} value={a}>{a === 'center' ? 'Center' : 'Left'}</option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-muted mb-1">Card Alignment</label>
                                  <select
                                    aria-label="Card Alignment"
                                    value={pres.cardAlign}
                                    onChange={(e) => setPres('cardAlign', e.target.value as TrustPresentationConfig['cardAlign'])}
                                    className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
                                  >
                                    {TRUST_ALIGN_OPTIONS.map((a) => (
                                      <option key={a} value={a}>{a === 'center' ? 'Center' : 'Left'}</option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-muted mb-1">Card Background Style</label>
                                  <select
                                    aria-label="Card Background Style"
                                    value={pres.cardSurface}
                                    onChange={(e) => setPres('cardSurface', e.target.value as TrustPresentationConfig['cardSurface'])}
                                    className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
                                  >
                                    {TRUST_CARD_SURFACE_OPTIONS.map((s) => (
                                      <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-muted mb-1">Card Spacing / Gap</label>
                                  <select
                                    aria-label="Card Spacing"
                                    value={pres.cardGap}
                                    onChange={(e) => setPres('cardGap', e.target.value as TrustPresentationConfig['cardGap'])}
                                    className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
                                  >
                                    {TRUST_SPACING_OPTIONS.map((g) => (
                                      <option key={g} value={g}>{g.charAt(0).toUpperCase() + g.slice(1)}</option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-muted mb-1">Section Vertical Padding</label>
                                  <select
                                    aria-label="Section Padding"
                                    value={pres.sectionPadding}
                                    onChange={(e) => setPres('sectionPadding', e.target.value as TrustPresentationConfig['sectionPadding'])}
                                    className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
                                  >
                                    {TRUST_SECTION_PADDING_OPTIONS.map((p) => (
                                      <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-muted mb-1">Content Max Width</label>
                                  <select
                                    aria-label="Content Max Width"
                                    value={pres.maxWidth}
                                    onChange={(e) => setPres('maxWidth', e.target.value as TrustPresentationConfig['maxWidth'])}
                                    className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
                                  >
                                    {TRUST_MAX_WIDTH_OPTIONS.map((w) => (
                                      <option key={w} value={w}>{w.toUpperCase()}</option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-muted mb-1">Card Icon Size</label>
                                  <select
                                    aria-label="Card Icon Size"
                                    value={pres.iconSize}
                                    onChange={(e) => setPres('iconSize', e.target.value as TrustPresentationConfig['iconSize'])}
                                    className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
                                  >
                                    {TRUST_ICON_SIZE_OPTIONS.map((sz) => (
                                      <option key={sz} value={sz}>{sz.toUpperCase()}</option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-muted mb-1">Card Title Typography</label>
                                  <select
                                    aria-label="Card Title Typography"
                                    value={pres.titleVariant}
                                    onChange={(e) => setPres('titleVariant', e.target.value as TrustPresentationConfig['titleVariant'])}
                                    className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
                                  >
                                    {TRUST_TITLE_VARIANT_OPTIONS.map((v) => (
                                      <option key={v} value={v}>{v}</option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-muted mb-1">Card Description Typography</label>
                                  <select
                                    aria-label="Card Description Typography"
                                    value={pres.descriptionVariant}
                                    onChange={(e) => setPres('descriptionVariant', e.target.value as TrustPresentationConfig['descriptionVariant'])}
                                    className="w-full px-2.5 py-1.5 rounded bg-surface border border-theme"
                                  >
                                    {TRUST_DESCRIPTION_VARIANT_OPTIONS.map((v) => (
                                      <option key={v} value={v}>{v}</option>
                                    ))}
                                  </select>
                                </div>
                              </div>

                              <div className="flex flex-wrap gap-4 pt-2 border-t border-theme text-xs">
                                <label className="inline-flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={pres.showIcons}
                                    onChange={(e) => setPres('showIcons', e.target.checked)}
                                  />
                                  <span>Show Card Icons</span>
                                </label>
                                <label className="inline-flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={pres.showFooters}
                                    onChange={(e) => setPres('showFooters', e.target.checked)}
                                  />
                                  <span>Show Card Footers</span>
                                </label>
                                <label className="inline-flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={pres.showBorders}
                                    onChange={(e) => setPres('showBorders', e.target.checked)}
                                  />
                                  <span>Show Card Borders</span>
                                </label>
                              </div>
                            </div>
                          );
                        })()}

                      </div>
                    )}

                    {sectionType === 'social_editorial' && (trustDesignerTab === 'content' || activeLang === 'it') && (
                      <>
                        <input
                          type="text"
                          placeholder={activeLang === 'it' ? `Heading (EN: ${draftEn.heading || ''})` : 'Heading *'}
                          value={currentFields.heading || ''}
                          onChange={(e) => setField('heading', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder={activeLang === 'it' ? `Eyebrow (EN: ${draftEn.eyebrow || ''})` : 'Eyebrow'}
                            value={currentFields.eyebrow || ''}
                            onChange={(e) => setField('eyebrow', e.target.value)}
                            className="px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                          />
                          <input
                            type="text"
                            placeholder="Handle (@AURAADORN)"
                            value={currentFields.handle || ''}
                            onChange={(e) => setField('handle', e.target.value)}
                            className="px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                          />
                        </div>
                        <div className="space-y-2 pt-2 border-t border-theme">
                          <div className="flex items-center justify-between">
                            <label className="text-xs text-muted">
                              Social Looks ({Array.isArray(currentFields.looks) ? currentFields.looks.length : 0})
                            </label>
                            {activeLang === 'en' && (
                              <button
                                type="button"
                                onClick={() => {
                                  const list = Array.isArray(currentFields.looks) ? [...currentFields.looks] : [];
                                  setField('looks', [...list, { image: '', alt: '', caption: '', instagramUrl: '' }]);
                                }}
                                className="text-xs text-amber-400 hover:underline"
                              >
                                + Add Look
                              </button>
                            )}
                          </div>
                          {(Array.isArray(currentFields.looks) ? currentFields.looks : []).map(
                            (
                              look: { image?: string; alt?: string; caption?: string; instagramUrl?: string },
                              idx: number,
                              arr: any[]
                            ) => (
                              <div key={idx} className="p-2.5 rounded-lg bg-background border border-theme space-y-1.5">
                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] font-mono text-muted w-6 shrink-0">#{idx + 1}</span>
                                  <input
                                    type="text"
                                    placeholder="Image URL"
                                    value={look.image || ''}
                                    onChange={(e) => {
                                      const next = [...arr];
                                      next[idx] = { ...look, image: e.target.value };
                                      setField('looks', next);
                                    }}
                                    className="flex-1 px-2.5 py-1 rounded bg-surface border border-theme text-xs"
                                  />
                                  {activeLang === 'en' && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={idx === 0}
                                        onClick={() => setField('looks', moveArrayItem(arr, idx, -1))}
                                        className="p-1 text-muted hover:text-primary disabled:opacity-30"
                                        aria-label="Move look up"
                                      >
                                        <ArrowUp className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={idx === arr.length - 1}
                                        onClick={() => setField('looks', moveArrayItem(arr, idx, 1))}
                                        className="p-1 text-muted hover:text-primary disabled:opacity-30"
                                        aria-label="Move look down"
                                      >
                                        <ArrowDown className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setField('looks', arr.filter((_, i) => i !== idx))}
                                        className="text-rose-400 text-xs px-2"
                                      >
                                        Remove
                                      </button>
                                    </>
                                  )}
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                                  <input
                                    type="text"
                                    placeholder="Caption"
                                    value={look.caption || ''}
                                    onChange={(e) => {
                                      const next = [...arr];
                                      next[idx] = { ...look, caption: e.target.value };
                                      setField('looks', next);
                                    }}
                                    className="px-2.5 py-1 rounded bg-surface border border-theme text-xs"
                                  />
                                  <input
                                    type="text"
                                    placeholder="Image Alt Text"
                                    value={look.alt || ''}
                                    onChange={(e) => {
                                      const next = [...arr];
                                      next[idx] = { ...look, alt: e.target.value };
                                      setField('looks', next);
                                    }}
                                    className="px-2.5 py-1 rounded bg-surface border border-theme text-xs"
                                  />
                                  <input
                                    type="text"
                                    placeholder="Instagram URL"
                                    value={look.instagramUrl || ''}
                                    onChange={(e) => {
                                      const next = [...arr];
                                      next[idx] = { ...look, instagramUrl: e.target.value };
                                      setField('looks', next);
                                    }}
                                    className="px-2.5 py-1 rounded bg-surface border border-theme text-xs"
                                  />
                                </div>
                              </div>
                            )
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* Live Storefront Preview directly below Editor Controls for ALL Section Types */}
                <div className="space-y-2 pt-3 border-t border-theme">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>Live Storefront Preview ({trustPreviewViewport})</span>
                    <span>Updates immediately as you edit</span>
                  </div>
                  <LandingSectionPreview
                    sectionType={sectionType}
                    content={
                      activeLang === 'it'
                        ? sectionType === 'trust_section'
                          ? mergeTrustPreviewContent(draftEn, draftIt, 'it')
                          : sectionType === 'craftsmanship'
                            ? mergeCraftsmanshipPreviewContent(draftEn, draftIt, 'it')
                            : sectionType === 'leather_detail_showcase'
                              ? mergeLeatherDetailPreviewContent(draftEn, draftIt, 'it')
                              : mergeLocalizedSectionPreview(draftEn, draftIt, 'it')
                        : draftEn
                    }
                    viewport={trustPreviewViewport}
                    fallbackTitle={title}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-theme">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={saveMutation.isPending || retryItMutation.isPending}
                    onClick={closeEditor}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    isLoading={saveMutation.isPending}
                    disabled={saveMutation.isPending || retryItMutation.isPending}
                    onClick={() => saveMutation.mutate()}
                  >
                    {saveMutation.isPending ? 'Saving & Translating...' : 'Save Changes'}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Landing Section"
        message={`Are you sure you want to delete "${deleteTarget?.title}"?`}
        confirmText="Delete"
        isLoading={deleteMutation.isPending}
      />

      <ConfirmDialog
        isOpen={Boolean(publishTarget)}
        onClose={() => {
          if (!publishMutation.isPending) {
            setPublishTarget(null);
          }
        }}
        onConfirm={() => {
          if (publishTarget && !publishMutation.isPending) {
            publishMutation.mutate(publishTarget.id, {
              onSuccess: () => setPublishTarget(null),
            });
          }
        }}
        title="Publish Landing Section"
        message={`Publish "${publishTarget?.title}" to the live storefront?`}
        confirmText="Publish"
        cancelText="Cancel"
        isDestructive={false}
        icon={<Send className="w-5 h-5" />}
        isLoading={publishMutation.isPending}
      />
      <ConfirmDialog
        isOpen={showDiscardConfirm}
        onClose={() => setShowDiscardConfirm(false)}
        onConfirm={performCloseEditor}
        title="Discard unsaved changes?"
        message="You have unsaved changes. Are you sure you want to discard them?"
        confirmText="Discard Changes"
        cancelText="Keep Editing"
      />

      <BulkLandingTranslationModal
        isOpen={isBulkTranslateOpen}
        onClose={() => setIsBulkTranslateOpen(false)}
        sections={sections}
      />
    </div>
  );
};
