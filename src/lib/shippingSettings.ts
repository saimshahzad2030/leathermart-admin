import { AdminRole, SiteSetting } from '../types';

export interface PkrShippingFormState {
  freeShippingThresholdPkr: string;
  standardShippingCostPkr: string;
}

/**
 * Checks whether an admin role is authorized to edit global & shipping settings.
 * Mirrors backend `authorize(ROLES.SUPER_ADMIN, ROLES.STORE_MANAGER)`.
 */
export function canEditShippingSettings(role?: AdminRole | null): boolean {
  return role === 'super_admin' || role === 'store_manager';
}

/**
 * Extracts saved PKR shipping configuration without inventing defaults.
 * Supports both `shipping.pkr` and top-level `*Pkr` aliases.
 */
export function parsePkrShippingFromSettings(
  shipping?: SiteSetting['shipping'] | null
): PkrShippingFormState {
  const rawThreshold =
    shipping?.pkr?.freeShippingThreshold ?? shipping?.freeShippingThresholdPkr;
  const rawCost =
    shipping?.pkr?.standardShippingCost ?? shipping?.standardShippingCostPkr;

  return {
    freeShippingThresholdPkr:
      rawThreshold !== undefined && rawThreshold !== null ? String(rawThreshold) : '',
    standardShippingCostPkr:
      rawCost !== undefined && rawCost !== null ? String(rawCost) : '',
  };
}

/**
 * Validates EUR and optional PKR shipping inputs.
 * Returns a map of field errors (empty when valid).
 */
export function validateShippingInputs(params: {
  freeShippingThreshold: number;
  standardShippingCost: number;
  freeShippingThresholdPkr: string;
  standardShippingCostPkr: string;
}): Record<string, string[]> {
  const errors: Record<string, string[]> = {};

  if (!Number.isFinite(params.freeShippingThreshold) || params.freeShippingThreshold < 0) {
    errors['shipping.freeShippingThreshold'] = [
      'EUR free delivery threshold must be a non-negative number.',
    ];
  }

  if (!Number.isFinite(params.standardShippingCost) || params.standardShippingCost < 0) {
    errors['shipping.standardShippingCost'] = [
      'EUR standard shipping cost must be a non-negative number.',
    ];
  }

  const trimmedPkrThreshold = params.freeShippingThresholdPkr.trim();
  const trimmedPkrCost = params.standardShippingCostPkr.trim();
  const hasAnyPkr = trimmedPkrThreshold !== '' || trimmedPkrCost !== '';

  if (hasAnyPkr) {
    if (trimmedPkrThreshold === '') {
      errors['shipping.pkr.freeShippingThreshold'] = [
        'Enter both PKR free-shipping threshold and standard shipping cost, or leave both blank.',
      ];
    } else {
      const val = Number(trimmedPkrThreshold);
      if (!Number.isFinite(val) || val < 0) {
        errors['shipping.pkr.freeShippingThreshold'] = [
          'PKR free-shipping threshold must be a non-negative number.',
        ];
      }
    }

    if (trimmedPkrCost === '') {
      errors['shipping.pkr.standardShippingCost'] = [
        'Enter both PKR standard shipping cost and free-shipping threshold, or leave both blank.',
      ];
    } else {
      const val = Number(trimmedPkrCost);
      if (!Number.isFinite(val) || val < 0) {
        errors['shipping.pkr.standardShippingCost'] = [
          'PKR standard shipping cost must be a non-negative number.',
        ];
      }
    }
  }

  return errors;
}

/**
 * Builds the `shipping` payload for PATCH /admin/settings, preserving all EUR settings
 * and including `shipping.pkr` only when explicitly configured.
 */
export function buildShippingPayload(params: {
  freeShippingThreshold: number;
  standardShippingCost: number;
  countries: SiteSetting['shipping']['countries'];
  freeShippingThresholdPkr: string;
  standardShippingCostPkr: string;
}): SiteSetting['shipping'] {
  const payload: SiteSetting['shipping'] = {
    freeShippingThreshold: Number(params.freeShippingThreshold),
    standardShippingCost: Number(params.standardShippingCost),
    countries: params.countries,
  };

  const trimmedPkrThreshold = params.freeShippingThresholdPkr.trim();
  const trimmedPkrCost = params.standardShippingCostPkr.trim();

  if (trimmedPkrThreshold !== '' && trimmedPkrCost !== '') {
    payload.pkr = {
      freeShippingThreshold: Number(trimmedPkrThreshold),
      standardShippingCost: Number(trimmedPkrCost),
    };
  }

  return payload;
}
