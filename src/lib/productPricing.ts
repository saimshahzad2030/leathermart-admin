export interface RegionalPricingInput {
  priceGlobal: number | string;
  salePriceGlobal?: number | string | null;
  pricePK?: number | string | null;
  salePricePK?: number | string | null;
  priceIT?: number | string | null;
}

/**
 * Validates Global (EUR), Pakistan (PKR), and Italy (EUR) regional pricing inputs.
 * Preserves existing EUR validation and enforces backend-consistent PKR sale price rules.
 */
export function validateRegionalPricingErrors(
  input: RegionalPricingInput
): Record<string, string> {
  const errors: Record<string, string> = {};

  const { priceGlobal, salePriceGlobal, pricePK, salePricePK, priceIT } = input;

  // Existing Global EUR validation (unchanged)
  if (!priceGlobal || Number(priceGlobal) <= 0) {
    errors.priceGlobal =
      'Global market price in EUR is required and must be greater than zero';
  }
  if (salePriceGlobal && Number(salePriceGlobal) >= Number(priceGlobal)) {
    errors.salePriceGlobal = 'Sale price must be strictly lower than regular price';
  }

  // Pakistan PKR validation
  const trimmedPricePK =
    pricePK !== null && pricePK !== undefined ? String(pricePK).trim() : '';
  const trimmedSalePK =
    salePricePK !== null && salePricePK !== undefined ? String(salePricePK).trim() : '';

  if (trimmedPricePK !== '') {
    const numPricePK = Number(trimmedPricePK);
    if (!Number.isFinite(numPricePK) || numPricePK < 0) {
      errors.pricePK = 'Pakistan price must be a non-negative amount in PKR';
    }
  }

  if (trimmedSalePK !== '') {
    const numSalePK = Number(trimmedSalePK);
    const numPricePK = Number(trimmedPricePK);
    if (trimmedPricePK === '' || !Number.isFinite(numPricePK) || numPricePK <= 0) {
      errors.salePricePK =
        'Enter a valid regular Pakistan price (PKR) before setting a sale price';
    } else if (!Number.isFinite(numSalePK) || numSalePK <= 0) {
      errors.salePricePK = 'Pakistan sale price must be greater than zero';
    } else if (numSalePK >= numPricePK) {
      errors.salePricePK =
        'Pakistan sale price must be strictly lower than regular Pakistan price';
    }
  }

  // Existing Italy EUR validation (unchanged)
  if (priceIT && Number(priceIT) < 0) {
    errors.priceIT = 'Italy price must be a non-negative amount in EUR';
  }

  return errors;
}
