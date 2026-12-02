import { ProductVariant } from '../types';

const SIZE_EQUIVALENTS: Record<string, string[]> = {
  xs: ['xs', 'extra small', '44', '44 (eu xs)', 'eu 44'],
  s: ['s', 'small', '46', '46 (eu s)', 'eu 46'],
  m: ['m', 'medium', '48', '48 (eu m)', 'eu 48'],
  l: ['l', 'large', '50', '50 (eu l)', 'eu 50'],
  xl: ['xl', 'extra large', '52', '52 (eu xl)', 'eu 52'],
  xxl: ['xxl', '2xl', 'extra extra large', '54', '54 (eu xxl)', 'eu 54'],
};

function norm(value?: string | null): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

/**
 * Normalizes a size label into its canonical size key (xs..xxl) when recognized,
 * or returns the trimmed lowercase string.
 */
export function getCanonicalSizeKey(rawSize?: string | null): string {
  const lower = norm(rawSize);
  if (!lower) return '';

  for (const [canonical, aliases] of Object.entries(SIZE_EQUIVALENTS)) {
    if (aliases.includes(lower)) return canonical;
  }

  for (const [canonical, aliases] of Object.entries(SIZE_EQUIVALENTS)) {
    if (aliases.some((alias) => alias.length >= 4 && lower.includes(alias))) {
      return canonical;
    }
  }

  return lower;
}

/**
 * Checks whether a variant size matches any selected size (exact or canonical EU/alpha alias).
 */
export function variantSizeMatchesSelection(variantSize: string, selectedSizes: string[]): boolean {
  const vNorm = norm(variantSize);
  if (!vNorm) return false;
  const vKey = getCanonicalSizeKey(vNorm);

  return selectedSizes.some((s) => {
    const sNorm = norm(s);
    if (!sNorm) return false;
    if (sNorm === vNorm) return true;
    return Boolean(vKey && vKey === getCanonicalSizeKey(sNorm));
  });
}

/**
 * Checks whether a variant color matches any selected color (exact or shared color token,
 * e.g. "Obsidian Black" matching "Black").
 */
export function variantColorMatchesSelection(variantColor: string, selectedColors: string[]): boolean {
  const vNorm = norm(variantColor);
  if (!vNorm) return false;
  const vTokens = vNorm.split(/[\s/-]+/).filter((t) => t.length >= 3);

  return selectedColors.some((c) => {
    const cNorm = norm(c);
    if (!cNorm) return false;
    if (cNorm === vNorm) return true;
    const cTokens = cNorm.split(/[\s/-]+/).filter((t) => t.length >= 3);
    return vTokens.some((t) => cTokens.includes(t));
  });
}

/**
 * Builds a deterministic, unique uppercase SKU for a generated variant.
 */
export function buildVariantSku(
  baseSku: string,
  sizeName: string,
  colorName: string,
  existingSkus?: Set<string>
): string {
  const cleanBase = (baseSku || 'AVM').trim().toUpperCase().replace(/[^A-Z0-9-]+/g, '-');
  const cleanSize = sizeName.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '');
  const cleanColor = colorName.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '');
  const root = `${cleanBase}-${cleanSize}-${cleanColor}`.slice(0, 60);

  if (!existingSkus) return root;

  let candidate = root;
  let counter = 2;
  while (existingSkus.has(candidate.toUpperCase())) {
    const suffix = `-${counter}`;
    candidate = `${root.slice(0, 60 - suffix.length)}${suffix}`;
    counter++;
  }
  existingSkus.add(candidate.toUpperCase());
  return candidate;
}

export interface GenerateVariantsParams {
  baseSku: string;
  selectedSizes: string[];
  selectedColors: string[];
  existingVariants: ProductVariant[];
  availableColorsList: Array<{ name: string; hex: string }>;
}

/**
 * Explicitly generates missing variants for the selected size and color combinations.
 * Preserves all existing variant IDs, SKUs, inStock flags, stockQuantity, and priceOverride values.
 * Newly generated variants default to `inStock: false` and `stockQuantity: null`.
 */
export function generateMissingVariants({
  baseSku,
  selectedSizes,
  selectedColors,
  existingVariants,
  availableColorsList,
}: GenerateVariantsParams): { variants: ProductVariant[]; addedCount: number } {
  const existingCombos = new Set<string>();
  const usedSkus = new Set<string>();

  for (const v of existingVariants) {
    existingCombos.add(`${norm(v.size)}::${norm(v.color)}`);
    if (v.sku?.trim()) {
      usedSkus.add(v.sku.trim().toUpperCase());
    }
  }

  const nextVariants: ProductVariant[] = [...existingVariants];
  let addedCount = 0;

  for (const sizeName of selectedSizes) {
    for (const colorName of selectedColors) {
      const key = `${norm(sizeName)}::${norm(colorName)}`;
      if (existingCombos.has(key)) continue;

      const foundColorObj = availableColorsList.find((c) => norm(c.name) === norm(colorName));
      nextVariants.push({
        sku: buildVariantSku(baseSku, sizeName, colorName, usedSkus),
        size: sizeName,
        color: colorName,
        colorHex: foundColorObj?.hex || '#11100F',
        inStock: false,
        stockQuantity: null,
        priceOverride: null,
      });
      existingCombos.add(key);
      addedCount++;
    }
  }

  return { variants: nextVariants, addedCount };
}

/**
 * Validates product variants without forcing a full Cartesian matrix.
 * Supports partial combinations and existing legacy variants (e.g. "48 (EU M)" / "Obsidian Black").
 */
export function validateProductVariants(
  variants: ProductVariant[],
  selectedSizes: string[],
  selectedColors: string[],
  options: { allowEmpty?: boolean } = {}
): string | null {
  if (variants.length === 0) {
    if (options.allowEmpty) return null;
    return 'At least one purchasable variant is required. Use "Generate Variants" or "Add Variant Row" to add variants.';
  }

  const seenCombos = new Set<string>();
  const seenSkus = new Set<string>();

  for (const v of variants) {
    const trimmedSku = v.sku?.trim() || '';
    const trimmedSize = v.size?.trim() || '';
    const trimmedColor = v.color?.trim() || '';

    if (!trimmedSku || !trimmedSize || !trimmedColor) {
      return 'Every variant must have a non-empty SKU, size, and color.';
    }

    const comboKey = `${norm(trimmedSize)}::${norm(trimmedColor)}`;
    if (seenCombos.has(comboKey)) {
      return `Duplicate variant combination found for ${trimmedSize} / ${trimmedColor}.`;
    }
    seenCombos.add(comboKey);

    const skuKey = trimmedSku.toUpperCase();
    if (seenSkus.has(skuKey)) {
      return `Duplicate variant SKU found: ${trimmedSku}.`;
    }
    seenSkus.add(skuKey);

    // Existing persisted variants (with id) remain valid even if they carry legacy size/color labels.
    // Newly created/unsaved variants must match the selected product options (exact or canonical/token match).
    if (!v.id) {
      if (selectedSizes.length > 0 && !variantSizeMatchesSelection(trimmedSize, selectedSizes)) {
        return `Variant size "${trimmedSize}" is not in the selected product sizes.`;
      }
      if (selectedColors.length > 0 && !variantColorMatchesSelection(trimmedColor, selectedColors)) {
        return `Variant color "${trimmedColor}" is not in the selected product colors.`;
      }
    }
  }

  return null;
}
