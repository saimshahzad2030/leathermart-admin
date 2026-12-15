import { apiClient } from './client';
import { ApiResponse } from '@/types';

export type LandingSectionType =
  | 'hero'
  | 'editorial_story'
  | 'craftsmanship'
  | 'leather_detail_showcase'
  | 'signature_banner'
  | 'trust_section'
  | 'social_editorial';

export const LANDING_SECTION_TYPE_LABELS: Record<LandingSectionType, string> = {
  hero: 'Hero Banner',
  editorial_story: 'Editorial Story',
  craftsmanship: 'Craftsmanship',
  leather_detail_showcase: 'Leather Detail Showcase',
  signature_banner: 'Signature Banner',
  trust_section: 'Trust Section',
  social_editorial: 'Social Editorial',
};

export interface LandingTranslationStatus {
  hasIt: boolean;
  isItStale: boolean;
}

export interface LandingSectionSummary {
  id: string;
  sectionKey: string;
  sectionType: LandingSectionType;
  title: string;
  sortOrder: number;
  isVisible: boolean;
  isPublished: boolean;
  hasUnpublishedChanges?: boolean;
  version: number;
  publishedAt: string | null;
  updatedAt: string;
  translationStatus: LandingTranslationStatus;
}

export interface LandingSectionDetail extends LandingSectionSummary {
  draftContent: Record<string, any>;
  publishedContent: Record<string, any> | null;
  draftTranslationsIt: Record<string, any> | null;
  publishedTranslationsIt: Record<string, any> | null;
  draftSourceHash: string | null;
  itSourceHash: string | null;
  createdAt: string;
}

export interface LandingSectionPreview {
  sectionKey: string;
  sectionType: LandingSectionType;
  title: string;
  isVisible: boolean;
  isPublished: boolean;
  locale: 'en' | 'it';
  content: Record<string, any>;
}

export function canEditLandingSection(role?: string): boolean {
  return role === 'super_admin' || role === 'store_manager' || role === 'content_editor';
}

export function canPublishLandingSection(role?: string): boolean {
  return role === 'super_admin' || role === 'store_manager';
}

export const landingPageApi = {
  async listSections(): Promise<LandingSectionSummary[]> {
    const res = await apiClient.get<ApiResponse<LandingSectionSummary[]>>('/admin/content/homepage');
    return res.data.data || [];
  },

  async getSection(id: string): Promise<LandingSectionDetail> {
    const res = await apiClient.get<ApiResponse<LandingSectionDetail>>(`/admin/content/homepage/${id}`);
    return res.data.data;
  },

  async createSection(payload: {
    sectionKey: string;
    sectionType: LandingSectionType;
    title: string;
    sortOrder?: number;
    isVisible?: boolean;
    draftContent: Record<string, any>;
  }): Promise<LandingSectionDetail> {
    const res = await apiClient.post<ApiResponse<LandingSectionDetail>>('/admin/content/homepage', payload);
    return res.data.data;
  },

  async updateSectionDraft(
    id: string,
    payload: {
      title?: string;
      sortOrder?: number;
      isVisible?: boolean;
      draftContent?: Record<string, any>;
    }
  ): Promise<LandingSectionDetail> {
    const res = await apiClient.patch<ApiResponse<LandingSectionDetail>>(`/admin/content/homepage/${id}`, payload);
    return res.data.data;
  },

  async updateTranslationIt(id: string, content: Record<string, any>): Promise<LandingSectionDetail> {
    const res = await apiClient.patch<ApiResponse<LandingSectionDetail>>(
      `/admin/content/homepage/${id}/translations/it`,
      { content }
    );
    return res.data.data;
  },

  async publishSection(id: string): Promise<LandingSectionDetail> {
    const res = await apiClient.post<ApiResponse<LandingSectionDetail>>(`/admin/content/homepage/${id}/publish`);
    return res.data.data;
  },

  async unpublishSection(id: string): Promise<LandingSectionDetail> {
    const res = await apiClient.post<ApiResponse<LandingSectionDetail>>(`/admin/content/homepage/${id}/unpublish`);
    return res.data.data;
  },

  async deleteSection(id: string): Promise<void> {
    await apiClient.delete(`/admin/content/homepage/${id}`);
  },

  async reorderSections(items: Array<{ id: string; sortOrder: number }>): Promise<void> {
    await apiClient.put('/admin/content/homepage/reorder', { items });
  },

  async getPreview(id: string, locale: 'en' | 'it' = 'en'): Promise<LandingSectionPreview> {
    const res = await apiClient.get<ApiResponse<LandingSectionPreview>>(
      `/admin/content/homepage/${id}/preview`,
      { params: { locale } }
    );
    return res.data.data;
  },
};
