import React from 'react';
import { useIsFetching, useQueryClient } from '@tanstack/react-query';
import { RefreshButton } from '@/components/common/RefreshButton';
import { PlatformBrandingTab } from './components/PlatformBrandingTab';

export const SettingsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const isBrandingFetching = useIsFetching({ queryKey: ['admin-branding'] }) > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-serif-luxury text-primary">
            Store Configuration & Settings
          </h1>
          <p className="text-xs text-muted mt-0.5">
            Configure platform branding identity and storefront visual metadata
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <RefreshButton
            onRefresh={async () => {
              await queryClient.invalidateQueries({ queryKey: ['admin-branding'] });
            }}
            isRefreshing={isBrandingFetching}
            title="Refresh store configuration"
          />
        </div>
      </div>

      <PlatformBrandingTab />
    </div>
  );
};
