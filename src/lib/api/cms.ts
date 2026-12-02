import { apiClient } from './client';
import { ApiResponse, Testimonial, NewsletterSubscriber } from '@/types';

export const cmsApi = {
  // Testimonials
  listTestimonials: async (): Promise<Testimonial[]> => {
    const res = await apiClient.get<ApiResponse<Testimonial[]>>('/admin/testimonials');
    return res.data.data || [];
  },

  createTestimonial: async (payload: Partial<Testimonial>): Promise<Testimonial> => {
    const res = await apiClient.post<ApiResponse<Testimonial>>('/admin/testimonials', payload);
    return res.data.data;
  },

  updateTestimonial: async (id: string, payload: Partial<Testimonial>): Promise<Testimonial> => {
    const res = await apiClient.put<ApiResponse<Testimonial>>(`/admin/testimonials/${id}`, payload);
    return res.data.data;
  },

  deleteTestimonial: async (id: string): Promise<void> => {
    await apiClient.delete<ApiResponse<null>>(`/admin/testimonials/${id}`);
  },

  reorderTestimonials: async (items: Array<{ id: string; order: number }>): Promise<void> => {
    await apiClient.put<ApiResponse<null>>('/admin/testimonials/reorder', { items });
  },

  // Newsletter Subscribers (retained: used by the Dashboard subscriber count card)
  listSubscribers: async (): Promise<NewsletterSubscriber[]> => {
    const res = await apiClient.get<ApiResponse<NewsletterSubscriber[]>>('/admin/subscribers');
    return res.data.data || [];
  },
};
