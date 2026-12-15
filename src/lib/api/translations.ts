import { apiClient } from './client';
import { ApiResponse } from '@/types';

export type TranslationResourceType =
  | 'landing_section'
  | 'product'
  | 'category'
  | 'navigation'
  | 'footer'
  | 'static_page';

export interface GenerateTranslationResponse {
  resourceType: TranslationResourceType;
  sourceLang: 'en';
  targetLang: 'it';
  provider: 'deepl';
  sourceHash: string;
  translatedFields: Record<string, any>;
}

export interface NavigationTranslationItPayload {
  name?: string;
  bottomCtaLabel?: string;
  footerDepartmentLabel?: string;
  groups?: Record<
    string,
    {
      title?: string;
      items?: Record<string, string>;
    }
  >;
  featured?: {
    title?: string;
    description?: string;
    ctaText?: string;
  };
  overwrite?: boolean;
}

export interface NavigationTranslationItResponse {
  id: string;
  menuKey: string;
  translations_it: Omit<NavigationTranslationItPayload, 'overwrite'>;
  it_source_hash: string;
  updatedAt: string;
}

export interface FooterTranslationItPayload {
  brandDescription?: string;
  infoHeading?: string;
  infoLinks?: Record<string, string>;
  certificationLine?: string;
  atelierAddress?: string;
  copyrightText?: string;
  overwrite?: boolean;
}

export interface FooterTranslationItResponse {
  id: string;
  translations_it: Omit<FooterTranslationItPayload, 'overwrite'>;
  it_source_hash: string;
  updatedAt: string;
}

export const translationsApi = {
  async generateItalianPreview(payload: {
    resourceType: TranslationResourceType;
    fields: Record<string, any>;
  }): Promise<GenerateTranslationResponse> {
    const res = await apiClient.post<ApiResponse<GenerateTranslationResponse>>(
      '/admin/translations/generate',
      {
        resourceType: payload.resourceType,
        sourceLang: 'en',
        targetLang: 'it',
        fields: payload.fields,
      }
    );
    return res.data.data;
  },

  async saveProductTranslationIt(
    productId: string,
    content: Record<string, string | string[] | undefined>
  ): Promise<{ id: string; translationsIt: Record<string, string | string[]>; itSourceHash: string }> {
    const res = await apiClient.patch<
      ApiResponse<{ id: string; translationsIt: Record<string, string | string[]>; itSourceHash: string }>
    >(`/admin/products/${productId}/translations/it`, content);
    return res.data.data;
  },

  async saveCategoryTranslationIt(
    categoryId: string,
    content: Record<string, string | undefined>
  ): Promise<{ id: string; translationsIt: Record<string, string>; itSourceHash: string }> {
    const res = await apiClient.patch<
      ApiResponse<{ id: string; translationsIt: Record<string, string>; itSourceHash: string }>
    >(`/admin/categories/${categoryId}/translations/it`, content);
    return res.data.data;
  },

  async saveNavigationTranslationIt(
    menuId: string,
    content: NavigationTranslationItPayload
  ): Promise<NavigationTranslationItResponse> {
    const res = await apiClient.patch<ApiResponse<NavigationTranslationItResponse>>(
      `/admin/navigation/menus/${menuId}/translations/it`,
      content
    );
    return res.data.data;
  },

  async saveFooterTranslationIt(
    content: FooterTranslationItPayload
  ): Promise<FooterTranslationItResponse> {
    const res = await apiClient.patch<ApiResponse<FooterTranslationItResponse>>(
      '/admin/settings/footer/translations/it',
      content
    );
    return res.data.data;
  },
};
