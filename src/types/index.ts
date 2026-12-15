// Standard API Envelopes
export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data: T;
  pagination?: Pagination;
  errorCode?: string;
  statusCode?: number;
  errors?: Record<string, string[]>;
}

export interface Pagination {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  limit: number;
  hasNextPage?: boolean;
  hasPrevPage?: boolean;
}

// Roles
export type AdminRole = 'super_admin' | 'store_manager' | 'content_editor' | 'concierge';

export interface AdminUser {
  id: string;
  _id?: string;
  email: string;
  firstName: string;
  lastName: string;
  role: AdminRole;
  permissions: string[];
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthSession {
  admin: AdminUser;
  accessToken: string;
  refreshToken?: string;
}

// Product Catalogue Models
// Reusable Sizing
export interface ProductSize {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  sortOrder: number;
  isActive: boolean;
  productCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

// Reusable Colors
export interface ProductColor {
  id: string;
  name: string;
  slug: string;
  hex: string;
  sortOrder: number;
  isActive: boolean;
  productCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

// Reusable Policies
export interface ProductPolicy {
  id: string;
  name: string;
  slug: string;
  description: string;
  bulletPoints?: string[];
  sortOrder: number;
  isActive: boolean;
  productCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

// Regional Product Pricing
export interface ProductRegionalPrice {
  id?: string;
  productId?: string;
  regionCode: 'GLOBAL' | 'PK' | 'IT';
  currency: 'EUR' | 'PKR';
  price: number;
  salePrice?: number | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type ProductImageType = 'front' | 'back' | 'detail' | 'editorial' | 'perspective';

export interface ProductImage {
  id?: string;
  url: string;
  alt?: string;
  isPrimary?: boolean;
  isHover?: boolean;
  type?: ProductImageType;
  sortOrder?: number;
}

export interface ProductVariant {
  id?: string;
  sku: string;
  size: string;
  color: string;
  colorHex?: string;
  inStock: boolean;
  stock?: number;
  stockQuantity?: number | null;
  priceOverride?: number | null;
}

export interface ProductReview {
  id: string;
  _id?: string;
  productId?: string;
  product?: {
    id: string;
    name: string;
    slug: string;
  };
  author: string;
  location?: string;
  rating: number;
  title: string;
  comment: string;
  verified: boolean;
  isApproved: boolean;
  createdAt: string;
}

export interface Product {
  id: string;
  _id?: string;
  sku: string;
  slug: string;
  name: string;
  tagline?: string;
  category: string;
  categoryLabel?: string;
  collectionId?: string | null;
  gender: 'men' | 'women' | 'unisex';
  styles: string[];
  price: number;
  salePrice?: number | null;
  isFeatured: boolean;
  isBestseller: boolean;
  isNewArrival: boolean;
  isPublished: boolean;
  sortOrder?: number;
  leatherType: string;
  hardware?: string;
  lining?: string;
  description: string;
  editorialQuote?: string;
  specifications: string[];
  careInstructions: string[];
  modelInfo?: string;
  images: ProductImage[];
  variants: ProductVariant[];
  availableColors?: { name: string; hex: string }[];
  availableSizes?: string[];
  isInStock?: boolean;
  inStock?: boolean;
  sizes?: ProductSize[];
  colors?: ProductColor[];
  policies?: ProductPolicy[];
  currency?: 'EUR' | 'PKR';
  currencySymbol?: string;
  regionalPrices?: ProductRegionalPrice[];
  resolvedPrice?: {
    market?: 'GLOBAL' | 'PK' | 'IT';
    regionCode?: 'GLOBAL' | 'PK' | 'IT';
    currency: 'EUR' | 'PKR';
    currencySymbol?: string;
    symbol?: string;
    price: number;
    salePrice: number | null;
    isDiscounted?: boolean;
    isSale?: boolean;
    formattedPrice: string;
    formattedSalePrice: string | null;
  };
  rating?: number;
  reviewCount?: number;
  reviews?: ProductReview[];
  seoTitle?: string;
  seoDescription?: string;
  translationsIt?: Record<string, string | string[]> | null;
  itSourceHash?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

// Categories & Collections
export interface Category {
  id: string;
  slug: string;
  name: string;
  subtitle?: string;
  description?: string;
  heroImage?: string;
  itemCount?: number;
  featuredOrder?: number;
  highlightSpecs: string[];
  seoTitle?: string;
  seoDescription?: string;
  isPublished?: boolean;
  translationsIt?: Record<string, string> | null;
  itSourceHash?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Collection {
  id: string;
  _id?: string;
  slug: string;
  title: string;
  season: string;
  subtitle?: string;
  description?: string;
  heroImage?: string;
  badge?: string;
  isActive: boolean;
  createdAt?: string;
}

// CMS & Content
export interface Testimonial {
  id: string;
  _id?: string;
  quote: string;
  author: string;
  city: string;
  country: string;
  verifiedGarment: string;
  rating: number;
  sortOrder: number;
  isPublished: boolean;
  createdAt?: string;
}

export interface NewsletterSubscriber {
  id: string;
  _id?: string;
  email: string;
  locale: string;
  isActive: boolean;
  subscribedAt: string;
}

// Bespoke Commissions & Studio
export type CommissionStatus = 'pending' | 'contacted' | 'in_tailoring' | 'completed' | 'cancelled';

export interface CustomCommission {
  id: string;
  _id?: string;
  dossierNumber: string;
  silhouetteId: string;
  silhouetteName: string;
  leatherId: string;
  leatherName: string;
  colorId: string;
  colorName: string;
  liningId: string;
  liningName: string;
  hardwareId: string;
  hardwareName: string;
  monogramText?: string;
  monogramPlacement?: string;
  measurements: {
    unit: 'cm' | 'in';
    chest: number;
    waist: number;
    shoulders: number;
    sleeve: number;
    backLength: number;
  };
  customer: {
    name: string;
    email: string;
    phone?: string;
  };
  status: CommissionStatus;
  estimatedPrice: number;
  currency: string;
  estimatedDelivery: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CustomSilhouette {
  id: string;
  slug: string;
  name: string;
  description: string;
  basePrice: number;
  imageUrl?: string;
  sortOrder: number;
  isActive: boolean;
}

export interface CustomLeather {
  id: string;
  slug: string;
  name: string;
  weight: string;
  origin: string;
  description: string;
  extraPrice: number;
  sortOrder: number;
  isActive: boolean;
}

export interface CustomColor {
  id: string;
  slug: string;
  name: string;
  hex: string;
  sortOrder: number;
  isActive: boolean;
}

export interface CustomLining {
  id: string;
  slug: string;
  name: string;
  description: string;
  extraPrice: number;
  sortOrder: number;
  isActive: boolean;
}

export interface CustomHardware {
  id: string;
  slug: string;
  name: string;
  finish: string;
  extraPrice: number;
  sortOrder: number;
  isActive: boolean;
}

// Media Assets
export interface MediaAsset {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  path?: string;
  folder: string;
  altText?: string;
  createdAt: string;
}

// Platform Branding
export interface PlatformBranding {
  platformName: string;
  platformShortName: string | null;
  logoUrl: string | null;
  logoDarkUrl: string | null;
  logoLightUrl: string | null;
  faviconUrl: string | null;
  browserTitle: string;
  metaDescription: string | null;
  updatedAt?: string;
}

export interface FooterLink {
  label: string;
  href: string;
}

export interface FooterColumn {
  title: string;
  links: FooterLink[];
}

export interface FooterSettings {
  brandDescription?: string | null;
  infoHeading?: string | null;
  certificationLine?: string | null;
  atelierAddress?: string | null;
  instagramHandle?: string | null;
  copyrightText?: string | null;
  cities?: string[];
  columns: FooterColumn[];
  socialLinks?: Record<string, string> | null;
  translations_it?: {
    brandDescription?: string;
    infoHeading?: string;
    infoLinks?: Record<string, string>;
    certificationLine?: string;
    atelierAddress?: string;
    copyrightText?: string;
  } | null;
  it_source_hash?: string | null;
}

// Global Site Settings
export interface SiteSetting {
  id: string;
  _id?: string;
  platformName?: string;
  platformShortName?: string | null;
  logoUrl?: string | null;
  logoDarkUrl?: string | null;
  logoLightUrl?: string | null;
  faviconUrl?: string | null;
  browserTitle?: string;
  metaDescription?: string | null;
  announcement: {
    enabled: boolean;
    badge: string;
    message: string;
    linkText: string;
    linkHref: string;
    countryNotice: string;
  };
  shipping: {
    freeShippingThreshold: number;
    standardShippingCost: number;
    freeShippingThresholdPkr?: number;
    standardShippingCostPkr?: number;
    pkr?: {
      freeShippingThreshold: number;
      standardShippingCost: number;
    };
    countries: Array<{
      code: string;
      name: string;
      rate: number;
      days: string;
    }>;
  };
  footer: FooterSettings;
  searchKeywords: string[];
}

export interface NavigationItem {
  id: string;
  labelKey: string;
  fallbackLabel: string;
  href: string;
  badge?: string;
  type?: 'CUSTOM_LINK' | 'CATEGORY' | 'PRODUCT';
  categoryId?: string | null;
  productId?: string | null;
  isActive?: boolean;
  isDraft?: boolean;
  legacyId?: string | null;
}

export interface NavigationFeatured {
  title: string;
  description: string;
  imageUrl: string;
  ctaTextKey: string;
  fallbackCta: string;
  href: string;
  tag: string;
  badge?: string;
  isActive?: boolean;
  isDraft?: boolean;
  sortOrder?: number;
}

export interface DepartmentNavData {
  id: string;
  labelKey: string;
  fallbackLabel: string;
  href: string;
  categories: NavigationItem[];
  styles?: NavigationItem[];
  coats?: NavigationItem[];
  shopBy: NavigationItem[];
  featured: NavigationFeatured;
  [key: string]: any;
}

export type MegaMenuPayload = DepartmentNavData;

// System Health
export interface SystemHealth {
  status: 'healthy' | 'degraded' | 'down';
  timestamp: string;
  uptime: number;
  database: 'connected' | 'disconnected';
  orm: string;
  databaseType: string;
  environment: string;
}

// Contact Us Inquiries
export type ContactMessageStatus = 'new' | 'in_progress' | 'resolved' | 'spam';

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  status: ContactMessageStatus;
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContactQueryParams {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
  startDate?: string;
  endDate?: string;
}

// ==========================================
// Orders & Payments Management
// ==========================================

export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REFUNDED';

export type PaymentStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'PAID'
  | 'FAILED'
  | 'CANCELLED'
  | 'REFUND_PENDING'
  | 'PARTIALLY_REFUNDED'
  | 'REFUNDED';

export interface OrderShippingAddress {
  firstName: string;
  lastName: string;
  street: string;
  apartment?: string | null;
  city: string;
  state?: string | null;
  postalCode: string;
  country: string;
  countryCode?: string | null;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId?: string | null;
  variantId?: string | null;
  productName: string;
  productSlug?: string | null;
  sku?: string | null;
  size?: string | null;
  color?: string | null;
  colorHex?: string | null;
  productImage?: string | null;
  quantity: number;
  unitPrice: number | string;
  totalPrice: number | string;
  customizationNote?: string | null;
  createdAt?: string;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  provider: string;
  providerOrderId?: string | null;
  providerCaptureId?: string | null;
  amount: number | string;
  currency: string;
  paymentStatus: PaymentStatus;
  paymentMethod?: string | null;
  failureReason?: string | null;
  rawProviderResponse?: any;
  paidAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  orderNumber?: string;
  customerName?: string;
  customerEmail?: string;
}

export interface OrderStatusHistory {
  id: string;
  orderId: string;
  previousStatus?: OrderStatus | null;
  newStatus: OrderStatus;
  changedBy?: string | null;
  note?: string | null;
  createdAt: string;
}

export interface OrderInventoryReservation {
  id: string;
  orderId: string;
  productId?: string | null;
  variantId?: string | null;
  quantity: number;
  status: string;
  expiresAt: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerEmail: string;
  customerName: string;
  customerPhone?: string | null;
  market: string;
  currency: string;
  subtotal: number | string;
  shippingAmount: number | string;
  taxAmount: number | string;
  discountAmount: number | string;
  totalAmount: number | string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  shippingAddress: OrderShippingAddress;
  billingAddress?: OrderShippingAddress | null;
  customerNotes?: string | null;
  isArchived: boolean;
  confirmedAt?: string | null;
  completedAt?: string | null;
  cancelledAt?: string | null;
  createdAt: string;
  updatedAt: string;
  requiresManualReview?: boolean;
  manualReviewReason?: string | null;
  items: OrderItem[];
  payments: PaymentRecord[];
  statusHistory?: OrderStatusHistory[];
  reservations?: OrderInventoryReservation[];
}

export interface OrderQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  orderStatus?: string;
  paymentStatus?: string;
  market?: string;
  requiresAttention?: boolean | string;
  paymentMethod?: string;
  currency?: string;
  startDate?: string;
  endDate?: string;
}

export interface OrderListResult {
  orders: Order[];
  pagination: Pagination;
}

export interface PaymentQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  paymentStatus?: string;
  provider?: string;
  currency?: string;
  orderNumber?: string;
  startDate?: string;
  endDate?: string;
}

export interface PaymentListResult {
  payments: PaymentRecord[];
  pagination: Pagination;
}

