import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { ToastProvider } from '@/context/ToastContext';
import { BrandingProvider } from '@/context/BrandingContext';

import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { RoleRoute } from '@/components/layout/RoleRoute';
import { AdminLayout } from '@/components/layout/AdminLayout';

import { Login } from '@/pages/auth/Login';
import { Dashboard } from '@/pages/dashboard/Dashboard';
import { ProductList } from '@/pages/products/ProductList';
import { ProductForm } from '@/pages/products/ProductForm';
import { ReviewsModeration } from '@/pages/reviews/ReviewsModeration';
import { CategoriesList } from '@/pages/categories/CategoriesList';
import { CommissionList } from '@/pages/commissions/CommissionList';
import { ContactMessagesList } from '@/pages/contact-messages/ContactMessagesList';
import { BespokeStudioOptions } from '@/pages/bespoke-studio/BespokeStudioOptions';
import { TestimonialsList } from '@/pages/cms/TestimonialsList';
import { LandingPageStudio } from '@/pages/cms/LandingPageStudio';
import { NavigationManagement } from '@/pages/navigation/NavigationManagement';
import { MediaLibrary } from '@/pages/media/MediaLibrary';
import { OrdersList } from '@/pages/orders/OrdersList';
import { OrderDetail } from '@/pages/orders/OrderDetail';
import { PaymentsList } from '@/pages/payments/PaymentsList';
import { InventoryManagement } from '@/pages/inventory/InventoryManagement';
import { SettingsPage } from '@/pages/settings/SettingsPage';
import { UsersList } from '@/pages/users/UsersList';
import { ProfilePage } from '@/pages/profile/ProfilePage';

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
        <BrandingProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                {/* Public Auth Route */}
                <Route path="/login" element={<Login />} />

                {/* Protected Admin Routes */}
                <Route element={<ProtectedRoute />}>
                  <Route element={<AdminLayout />}>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/orders" element={<OrdersList />} />
                    <Route path="/orders/:id" element={<OrderDetail />} />
                    <Route path="/payments" element={<PaymentsList />} />
                    <Route path="/products" element={<ProductList />} />
                    <Route path="/products/new" element={<ProductForm />} />
                    <Route path="/products/edit/:id" element={<ProductForm />} />
                    <Route path="/reviews" element={<ReviewsModeration />} />
                    <Route path="/categories" element={<CategoriesList />} />
                    <Route path="/contact-messages" element={<ContactMessagesList />} />
                    <Route path="/commissions" element={<CommissionList />} />
                    <Route path="/bespoke-studio" element={<BespokeStudioOptions />} />
                    <Route path="/testimonials" element={<TestimonialsList />} />
            <Route path="/landing-page" element={<LandingPageStudio />} />
                    <Route path="/media" element={<MediaLibrary />} />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="/profile" element={<ProfilePage />} />

                    {/* Role-Gated: Inventory & Navigation CMS (Super Admin, Store Manager, Content Editor) */}
                    <Route element={<RoleRoute allowedRoles={['super_admin', 'store_manager', 'content_editor']} />}>
                      <Route path="/inventory" element={<InventoryManagement />} />
                      <Route path="/navigation" element={<NavigationManagement />} />
                    </Route>

                    {/* Role-Gated: Super Admin Only */}
                    <Route element={<RoleRoute allowedRoles={['super_admin']} />}>
                      <Route path="/users" element={<UsersList />} />
                    </Route>
                  </Route>
                </Route>

                {/* Catch-all */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
                </BrandingProvider>
      </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
};
