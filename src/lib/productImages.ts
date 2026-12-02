import { ProductImage, ProductImageType } from '../types';

export const VALID_PRODUCT_IMAGE_TYPES: readonly ProductImageType[] = [
  'front',
  'back',
  'detail',
  'editorial',
  'perspective',
] as const;

/**
 * Normalizes legacy or unsupported product image `type` values (e.g. `'hover'`)
 * into the backend's allowed enum while keeping `isHover` independent.
 */
export function normalizeProductImageType(
  rawType: unknown,
  isHover = false
): ProductImageType {
  if (typeof rawType === 'string') {
    const cleaned = rawType.trim().toLowerCase() as ProductImageType;
    if ((VALID_PRODUCT_IMAGE_TYPES as readonly string[]).includes(cleaned)) {
      return cleaned;
    }
  }
  return isHover ? 'detail' : 'perspective';
}

/**
 * Normalizes a single ProductImage object while preserving URL, ID, alt text,
 * primary/hover flags, and sort order.
 */
export function normalizeProductImage(
  img: ProductImage & { type?: string | ProductImageType }
): ProductImage {
  const isHover = Boolean(img.isHover);
  return {
    ...img,
    isHover,
    type: normalizeProductImageType(img.type, isHover),
  };
}

/**
 * Normalizes an array of ProductImage objects for ProductForm state and outgoing API payloads.
 */
export function normalizeProductImages(
  images: Array<ProductImage & { type?: string | ProductImageType }>
): ProductImage[] {
  if (!Array.isArray(images)) return [];
  return images.map((img) => normalizeProductImage(img));
}
