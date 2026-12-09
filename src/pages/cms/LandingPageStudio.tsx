import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
} from 'lucide-react';
import {
  landingPageApi,
  LandingSectionSummary,
  LandingSectionType,
  LANDING_SECTION_TYPE_LABELS,
  canEditLandingSection,
  canPublishLandingSection,
} from '@/lib/api/landingPage';
import { translationsApi } from '@/lib/api/translations';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Button } from '@/components/common/Button';
import { RefreshButton } from '@/components/common/RefreshButton';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { ImageUploader } from '@/components/forms/ImageUploader';

const DEFAULT_CONTENT_BY_TYPE: Record<LandingSectionType, Record<string, any>> = {
  hero: { title: '', eyebrow: '', subtitle: '', primaryCtaLabel: '', primaryCtaHref: '/shop', backgroundImage: '' },
  editorial_story: { heading: '', eyebrow: '', body: '', ctaLabel: '', ctaHref: '/our-craft', primaryImage: '' },
  craftsmanship: { heading: '', eyebrow: '', body: '', ctaLabel: '', ctaHref: '/our-craft' },
  leather_detail_showcase: { heading: '', eyebrow: '', body: '', grainImage: '', ctaLabel: '', ctaHref: '/shop' },
  signature_banner: { heading: '', eyebrow: '', body: '', image: '', ctaLabel: '', ctaHref: '/shop?collection=signature' },
  trust_section: { heading: '', perks: [{ title: '', description: '' }] },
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
  const [isItStale, setIsItStale] = useState(false);

  const [previewId, setPreviewId] = useState<string | null>(null);
  const [previewLocale, setPreviewLocale] = useState<'en' | 'it'>('en');
  const [deleteTarget, setDeleteTarget] = useState<LandingSectionSummary | null>(null);
  const [publishTarget, setPublishTarget] = useState<LandingSectionSummary | null>(null);

  const { data: sections = [], isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['admin-landing-sections'],
    queryFn: landingPageApi.listSections,
  });

  const { data: previewData, isLoading: isPreviewLoading } = useQuery({
    queryKey: ['admin-landing-preview', previewId, previewLocale],
    queryFn: () => landingPageApi.getPreview(previewId!, previewLocale),
    enabled: Boolean(previewId),
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-landing-sections'] });
    if (previewId) {
      queryClient.invalidateQueries({ queryKey: ['admin-landing-preview', previewId] });
    }
  };

  const openCreate = () => {
    setIsCreating(true);
    setEditingId(null);
    setActiveLang('en');
    setSectionKey('');
    setSectionType('hero');
    setTitle('');
    setIsVisible(true);
    setDraftEn({ ...DEFAULT_CONTENT_BY_TYPE.hero });
    setDraftIt({});
    setIsItStale(false);
    setIsDirty(false);
  };

  const openEdit = async (id: string) => {
    try {
      const detail = await landingPageApi.getSection(id);
      setIsCreating(false);
      setEditingId(id);
      setActiveLang('en');
      setSectionKey(detail.sectionKey);
      setSectionType(detail.sectionType);
      setTitle(detail.title);
      setIsVisible(detail.isVisible);
      setDraftEn(detail.draftContent || {});
      setDraftIt(detail.draftTranslationsIt || {});
      setIsItStale(detail.translationStatus?.isItStale ?? false);
      setIsDirty(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to load section');
    }
  };

  const closeEditor = () => {
    if (isDirty && !window.confirm('You have unsaved changes. Discard and close?')) return;
    setEditingId(null);
    setIsCreating(false);
    setIsDirty(false);
  };

  const saveEnMutation = useMutation({
    mutationFn: async () => {
      if (isCreating) {
        return landingPageApi.createSection({
          sectionKey: sectionKey.trim(),
          sectionType,
          title: title.trim(),
          sortOrder: sections.length,
          isVisible,
          draftContent: draftEn,
        });
      }
      return landingPageApi.updateSectionDraft(editingId!, {
        title: title.trim(),
        isVisible,
        draftContent: draftEn,
      });
    },
    onSuccess: (saved) => {
      toast.success(isCreating ? 'Section created' : 'English draft saved');
      setIsDirty(false);
      if (isCreating) {
        setIsCreating(false);
        setEditingId(saved.id);
      }
      invalidateAll();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to save draft');
    },
  });

  const saveItMutation = useMutation({
    mutationFn: () => landingPageApi.updateTranslationIt(editingId!, draftIt),
    onSuccess: () => {
      toast.success('Italian translation saved');
      setIsDirty(false);
      setIsItStale(false);
      invalidateAll();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to save Italian translation');
    },
  });

  const generateItMutation = useMutation({
    mutationFn: () =>
      translationsApi.generateItalianPreview({
        resourceType: 'landing_section',
        fields: draftEn,
      }),
    onSuccess: (res) => {
      setDraftIt((prev) => ({ ...prev, ...res.translatedFields }));
      setIsDirty(true);
      toast.success('Italian draft generated for review. Click Save Italian Translation to persist.');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to generate Italian translation');
    },
  });

  const handleGenerateIt = () => {
    const hasExistingIt = Object.values(draftIt).some((v) => typeof v === 'string' && v.trim().length > 0);
    if (
      hasExistingIt &&
      !window.confirm('Existing Italian draft fields will be replaced in the editor preview. Continue?')
    ) {
      return;
    }
    generateItMutation.mutate();
  };

  const publishMutation = useMutation({
    mutationFn: (id: string) => landingPageApi.publishSection(id),
    onSuccess: () => {
      toast.success('Section published');
      invalidateAll();
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to publish'),
  });

  const unpublishMutation = useMutation({
    mutationFn: (id: string) => landingPageApi.unpublishSection(id),
    onSuccess: () => {
      toast.success('Section unpublished (draft preserved)');
      invalidateAll();
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to unpublish'),
  });

  const toggleVisibilityMutation = useMutation({
    mutationFn: ({ id, nextVisible }: { id: string; nextVisible: boolean }) =>
      landingPageApi.updateSectionDraft(id, { isVisible: nextVisible }),
    onSuccess: () => {
      toast.success('Visibility updated');
      invalidateAll();
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to update visibility'),
  });

  const reorderMutation = useMutation({
    mutationFn: (items: Array<{ id: string; sortOrder: number }>) => landingPageApi.reorderSections(items),
    onSuccess: () => {
      toast.success('Sections reordered');
      invalidateAll();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to reorder sections');
      refetch();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => landingPageApi.deleteSection(id),
    onSuccess: () => {
      toast.success('Section deleted');
      setDeleteTarget(null);
      invalidateAll();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Cannot delete section');
    },
  });

  const handleMove = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sections.length) return;
    const reordered = [...sections];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    reorderMutation.mutate(reordered.map((s, idx) => ({ id: s.id, sortOrder: idx })));
  };

  const currentFields = activeLang === 'en' ? draftEn : draftIt;
  const setField = (key: string, value: any) => {
    setIsDirty(true);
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
        <div className="flex items-center gap-2 shrink-0">
          <RefreshButton onRefresh={() => refetch()} isRefreshing={isFetching} title="Refresh sections" />
          {canEdit && (
            <Button variant="primary" size="md" onClick={openCreate} leftIcon={<Plus className="w-4 h-4" />}>
              Add Section
            </Button>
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
              {sections.map((sec, idx) => (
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
                            className="p-1 rounded hover:bg-surface-hover disabled:opacity-30"
                            aria-label="Move up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === sections.length - 1 || reorderMutation.isPending}
                            onClick={() => handleMove(idx, 1)}
                            className="p-1 rounded hover:bg-surface-hover disabled:opacity-30"
                            aria-label="Move down"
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
                      disabled={!canEdit || toggleVisibilityMutation.isPending}
                      onClick={() => toggleVisibilityMutation.mutate({ id: sec.id, nextVisible: !sec.isVisible })}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] ${
                        sec.isVisible ? 'bg-emerald-500/10 text-emerald-400' : 'bg-zinc-500/10 text-zinc-400'
                      }`}
                    >
                      {sec.isVisible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      {sec.isVisible ? 'Visible' : 'Hidden'}
                    </button>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] ${
                        sec.isPublished ? 'bg-amber-500/10 text-amber-400' : 'bg-zinc-500/10 text-zinc-400'
                      }`}
                    >
                      {sec.isPublished ? 'Published' : 'Draft'}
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
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewLocale('en');
                        setPreviewId(sec.id);
                      }}
                      className="p-1.5 rounded hover:bg-surface-hover text-muted hover:text-primary"
                      title="Preview Draft"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => openEdit(sec.id)}
                        className="p-1.5 rounded hover:bg-surface-hover text-muted hover:text-primary"
                        title="Edit Section"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    )}
                    {canPublish && (
                      <>
                        {sec.isPublished ? (
                          <button
                            type="button"
                            disabled={unpublishMutation.isPending}
                            onClick={() => unpublishMutation.mutate(sec.id)}
                            className="p-1.5 rounded hover:bg-surface-hover text-amber-400"
                            title="Unpublish"
                          >
                            <Archive className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={publishMutation.isPending}
                            onClick={() => setPublishTarget(sec)}
                            className="p-1.5 rounded hover:bg-surface-hover text-emerald-400"
                            title="Publish"
                          >
                            <Send className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={sec.isPublished}
                          onClick={() => setDeleteTarget(sec)}
                          className="p-1.5 rounded hover:bg-surface-hover text-rose-400 disabled:opacity-30"
                          title={sec.isPublished ? 'Unpublish before deleting' : 'Delete Section'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Editor Modal */}
      {(isCreating || editingId) && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-surface border border-theme rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-theme pb-3">
              <h2 className="text-lg font-semibold text-primary">
                {isCreating ? 'Create Landing Section' : `Edit: ${title}`}
              </h2>
              <button type="button" onClick={closeEditor} className="p-1 text-muted hover:text-primary">
                <X className="w-5 h-5" />
              </button>
            </div>

            {!isCreating && (
              <div className="flex items-center gap-2 border-b border-theme pb-2">
                <button
                  type="button"
                  onClick={() => setActiveLang('en')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                    activeLang === 'en' ? 'bg-amber-500/15 text-amber-400' : 'text-muted'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5 inline mr-1" /> English (Canonical)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveLang('it')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                    activeLang === 'it' ? 'bg-amber-500/15 text-amber-400' : 'text-muted'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5 inline mr-1" /> Italiano
                </button>
              </div>
            )}

            {activeLang === 'it' && (
              <div className="flex items-center justify-between gap-3">
                {isItStale ? (
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2 flex-1">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>English source content changed since this Italian translation was last saved.</span>
                  </div>
                ) : (
                  <span className="text-xs text-muted">Review and edit generated Italian text before saving.</span>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  isLoading={generateItMutation.isPending}
                  onClick={handleGenerateIt}
                >
                  Generate IT Draft (DeepL)
                </Button>
              </div>
            )}

            {activeLang === 'en' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-muted mb-1">Section Key</label>
                  <input
                    type="text"
                    disabled={!isCreating}
                    value={sectionKey}
                    onChange={(e) => {
                      setIsDirty(true);
                      setSectionKey(e.target.value);
                    }}
                    placeholder="e.g. hero"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1">Section Type</label>
                  <select
                    disabled={!isCreating}
                    value={sectionType}
                    onChange={(e) => {
                      const t = e.target.value as LandingSectionType;
                      setIsDirty(true);
                      setSectionType(t);
                      setDraftEn({ ...DEFAULT_CONTENT_BY_TYPE[t] });
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                  >
                    {Object.entries(LANDING_SECTION_TYPE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>{label}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-muted mb-1">Admin Title</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => {
                      setIsDirty(true);
                      setTitle(e.target.value);
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                  />
                </div>
              </div>
            )}

            {/* Type-specific content fields */}
            <div className="space-y-3">
              {sectionType === 'hero' && (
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
                      placeholder="Primary CTA Label"
                      value={currentFields.primaryCtaLabel || ''}
                      onChange={(e) => setField('primaryCtaLabel', e.target.value)}
                      className="px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Primary CTA Href (/shop)"
                      value={currentFields.primaryCtaHref || ''}
                      onChange={(e) => setField('primaryCtaHref', e.target.value)}
                      className="px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                    />
                  </div>
                  {activeLang === 'en' && (
                    <ImageUploader
                      folder="editorial"
                      value={currentFields.backgroundImage || ''}
                      onChange={(url: string) => setField('backgroundImage', url)}
                      label="Hero Background Image"
                    />
                  )}
                </>
              )}

              {sectionType !== 'hero' && (
                <>
                  <input
                    type="text"
                    placeholder={activeLang === 'it' ? `Heading (EN: ${draftEn.heading || ''})` : 'Heading'}
                    value={currentFields.heading || ''}
                    onChange={(e) => setField('heading', e.target.value)}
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
                      placeholder="CTA Label"
                      value={currentFields.ctaLabel || ''}
                      onChange={(e) => setField('ctaLabel', e.target.value)}
                      className="px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                    />
                    <input
                      type="text"
                      placeholder="CTA Href"
                      value={currentFields.ctaHref || ''}
                      onChange={(e) => setField('ctaHref', e.target.value)}
                      className="px-3 py-2 rounded-lg bg-background border border-theme text-sm"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-theme">
              <Button variant="secondary" size="sm" onClick={closeEditor}>Cancel</Button>
              {activeLang === 'en' ? (
                <Button
                  variant="primary"
                  size="sm"
                  isLoading={saveEnMutation.isPending}
                  onClick={() => saveEnMutation.mutate()}
                >
                  Save English Draft
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  isLoading={saveItMutation.isPending}
                  onClick={() => saveItMutation.mutate()}
                >
                  Save Italian Translation
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewId && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-surface border border-theme rounded-2xl w-full max-w-xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-theme pb-3">
              <h3 className="text-base font-semibold text-primary">Draft Preview (Structured)</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewLocale('en')}
                  className={`px-2 py-1 rounded text-xs ${previewLocale === 'en' ? 'bg-amber-500/20 text-amber-400' : 'text-muted'}`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewLocale('it')}
                  className={`px-2 py-1 rounded text-xs ${previewLocale === 'it' ? 'bg-amber-500/20 text-amber-400' : 'text-muted'}`}
                >
                  IT
                </button>
                <button type="button" onClick={() => setPreviewId(null)} className="p-1 text-muted hover:text-primary">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            {isPreviewLoading ? (
              <p className="text-xs text-muted">Loading preview...</p>
            ) : (
              <div className="space-y-4">
                <div className="relative rounded-xl overflow-hidden border border-theme bg-[#0D0C0B] p-6 text-[#F7F4EE] space-y-2">
                  {(previewData?.content?.backgroundImage ||
                    previewData?.content?.primaryImage ||
                    previewData?.content?.image ||
                    previewData?.content?.grainImage) && (
                    <img
                      src={
                        previewData.content.backgroundImage ||
                        previewData.content.primaryImage ||
                        previewData.content.image ||
                        previewData.content.grainImage
                      }
                      alt={previewData.title}
                      className="w-full h-40 object-cover rounded-lg mb-3 opacity-80"
                    />
                  )}
                  {previewData?.content?.eyebrow && (
                    <p className="text-[10px] uppercase tracking-[0.25em] text-[#C5A47E]">
                      {previewData.content.eyebrow}
                    </p>
                  )}
                  <h4 className="font-serif text-xl">
                    {previewData?.content?.title || previewData?.content?.heading || previewData?.title}
                  </h4>
                  {(previewData?.content?.subtitle || previewData?.content?.body) && (
                    <p className="text-xs text-white/70 leading-relaxed">
                      {previewData.content.subtitle || previewData.content.body}
                    </p>
                  )}
                  {(previewData?.content?.primaryCtaLabel || previewData?.content?.ctaLabel) && (
                    <span className="inline-block mt-2 px-4 py-1.5 bg-[#C5A47E] text-[#0D0C0B] text-[11px] uppercase tracking-widest font-medium rounded">
                      {previewData.content.primaryCtaLabel || previewData.content.ctaLabel}
                    </span>
                  )}
                </div>
                <details className="text-xs">
                  <summary className="cursor-pointer text-muted hover:text-primary">Raw JSON Payload</summary>
                  <pre className="mt-2 text-xs bg-background p-3 rounded-xl overflow-auto max-h-48 text-primary">
                    {JSON.stringify(previewData?.content || {}, null, 2)}
                  </pre>
                </details>
              </div>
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
        onClose={() => setPublishTarget(null)}
        onConfirm={() => {
          if (publishTarget) {
            publishMutation.mutate(publishTarget.id, {
              onSuccess: () => setPublishTarget(null),
            });
          }
        }}
        title="Publish Landing Section"
        message={`Publish "${publishTarget?.title}" to the live storefront?`}
        confirmText="Publish"
        isLoading={publishMutation.isPending}
      />
    </div>
  );
};
