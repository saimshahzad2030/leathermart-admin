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
  translatedFields: Record<string, string>;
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
    content: Record<string, string | undefined>
  ): Promise<{ id: string; translationsIt: Record<string, string>; itSourceHash: string }> {
    const res = await apiClient.patch<
      ApiResponse<{ id: string; translationsIt: Record<string, string>; itSourceHash: string }>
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
};
