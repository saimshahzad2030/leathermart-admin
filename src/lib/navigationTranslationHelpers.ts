import type { NavigationMenuRecord } from '@/lib/api/navigation';
import type {
  FooterTranslationItPayload,
  GenerateTranslationResponse,
  NavigationTranslationItPayload,
  TranslationResourceType,
} from '@/lib/api/translations';
import type { FooterLink, FooterSettings } from '@/types';

export type GeneratePreviewFn = (payload: {
  resourceType: TranslationResourceType;
  fields: Record<string, any>;
}) => Promise<GenerateTranslationResponse>;

export interface HeaderGroupTranslationDraft {
  sectionId: string;
  englishTitle: string;
  title: string;
  items: Array<{
    itemId: string;
    englishLabel: string;
    label: string;
  }>;
}

export interface HeaderFeaturedTranslationDraft {
  englishTitle: string;
  title: string;
  englishDescription: string;
  description: string;
  englishCtaText: string;
  ctaText: string;
}

export interface HeaderMenuTranslationDraft {
  menuId: string;
  menuKey: string;
  englishName: string;
  name: string;
  englishBottomCtaLabel: string;
  bottomCtaLabel: string;
  englishFooterDepartmentLabel: string;
  footerDepartmentLabel: string;
  sourceHash: string;
  hasExistingTranslation: boolean;
  isStale: boolean;
  groups: HeaderGroupTranslationDraft[];
  featured: HeaderFeaturedTranslationDraft | null;
}

export interface FooterTranslationDraft {
  sourceHash: string;
  englishBrandDescription: string;
  brandDescription: string;
  englishInfoHeading: string;
  infoHeading: string;
  infoLinks: Array<{
    key: string;
    href: string;
    englishLabel: string;
    label: string;
  }>;
  englishCertificationLine: string;
  certificationLine: string;
  englishAtelierAddress: string;
  atelierAddress: string;
  englishCopyrightText: string;
  copyrightText: string;
}

export function isTranslationOverwriteError(err: any): boolean {
  const status = err?.response?.status;
  const code = err?.response?.data?.errorCode || err?.response?.data?.code;
  return status === 409 || code === 'ERR_TRANSLATION_OVERWRITE_REQUIRED';
}

export function hasExistingMenuTranslation(menu: NavigationMenuRecord): boolean {
  const payload = menu.payload && typeof menu.payload === 'object' ? menu.payload : {};
  return Boolean(payload.translations_it && typeof payload.translations_it === 'object');
}

export function extractMenuTranslatableSource(menu: NavigationMenuRecord): {
  name: string;
  ctaText: string;
  departmentLabel: string;
} {
  const payload = menu.payload && typeof menu.payload === 'object' ? menu.payload : {};
  const cta = payload.bottomCta && typeof payload.bottomCta === 'object' ? payload.bottomCta : {};
  const footerId =
    payload.footerIdentity && typeof payload.footerIdentity === 'object' ? payload.footerIdentity : {};
  return {
    name: (typeof payload.name === 'string' && payload.name.trim()) || (menu.name || '').trim(),
    ctaText: cta.enabled && typeof cta.label === 'string' ? cta.label.trim() : '',
    departmentLabel: typeof footerId.departmentLabel === 'string' ? footerId.departmentLabel.trim() : '',
  };
}

export function isMenuTranslationStale(
  menu: NavigationMenuRecord,
  currentSourceHash?: string
): boolean {
  const payload = menu.payload && typeof menu.payload === 'object' ? menu.payload : {};
  if (!payload.translations_it) return false;
  if (!payload.it_source_hash) return true;
  if (currentSourceHash && payload.it_source_hash !== currentSourceHash) return true;
  return false;
}

async function sha256Hex(input: string): Promise<string> {
  if (!globalThis.crypto?.subtle) return '';
  const data = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function computeMenuSourceHashClient(menu: NavigationMenuRecord): Promise<string> {
  const source = extractMenuTranslatableSource(menu);
  const firstFeature = (menu.features || [])[0] || null;
  const canonical = {
    name: source.name,
    ctaText: source.ctaText,
    departmentLabel: source.departmentLabel,
    groups: (menu.sections || []).map((s) => ({
      id: (s.id || '').trim(),
      title: (s.name || '').trim(),
      items: (s.items || []).map((it) => ({
        id: (it.id || '').trim(),
        label: (it.label || '').trim(),
      })),
    })),
    featured: firstFeature
      ? {
          title: (firstFeature.title || '').trim(),
          description: (firstFeature.description || '').trim(),
          ctaText: (firstFeature.ctaText || '').trim(),
        }
      : null,
  };
  return sha256Hex(JSON.stringify(canonical));
}

export async function computeFooterSourceHashClient(
  footerInput: {
    brandDescription?: string | null;
    infoHeading?: string | null;
    certificationLine?: string | null;
    atelierAddress?: string | null;
    copyrightText?: string | null;
  },
  infoLinks: FooterLink[]
): Promise<string> {
  const canonical = {
    brandDescription: typeof footerInput.brandDescription === 'string' ? footerInput.brandDescription.trim() : '',
    infoHeading: typeof footerInput.infoHeading === 'string' ? footerInput.infoHeading.trim() : '',
    certificationLine: typeof footerInput.certificationLine === 'string' ? footerInput.certificationLine.trim() : '',
    atelierAddress: typeof footerInput.atelierAddress === 'string' ? footerInput.atelierAddress.trim() : '',
    copyrightText: typeof footerInput.copyrightText === 'string' ? footerInput.copyrightText.trim() : '',
    infoLinks: infoLinks
      .filter((l) => (l.label || '').trim())
      .map((l) => ({
        key: (l.href || l.label || '').trim(),
        label: (l.label || '').trim(),
      })),
  };
  return sha256Hex(JSON.stringify(canonical));
}

/**
 * Generates an Italian preview for a single header menu in a SINGLE batched backend request,
 * including its groups, items, and first promotional feature, translating ONLY human-readable English text.
 * Never mutates the English source menu or triggers persistence/publish.
 */
export async function generateMenuItalianPreview(
  menu: NavigationMenuRecord,
  generateFn: GeneratePreviewFn
): Promise<HeaderMenuTranslationDraft> {
  const source = extractMenuTranslatableSource(menu);
  const firstFeature = (menu.features || [])[0] || null;
  const sourceSections = menu.sections || [];

  const batchFields: Record<string, any> = {};
  if (source.name) batchFields.name = source.name;
  if (source.ctaText) batchFields.ctaText = source.ctaText;
  if (source.departmentLabel) batchFields.departmentLabel = source.departmentLabel;

  if (sourceSections.length > 0) {
    batchFields.groups = sourceSections.map((sec) => ({
      id: sec.id,
      title: (sec.name || '').trim(),
      items: (sec.items || []).map((item) => ({
        id: item.id,
        label: (item.label || '').trim(),
      })),
    }));
  }

  if (firstFeature) {
    const featPayload: Record<string, string> = {};
    if (firstFeature.title?.trim()) featPayload.title = firstFeature.title.trim();
    if (firstFeature.description?.trim()) featPayload.description = firstFeature.description.trim();
    if (firstFeature.ctaText?.trim()) featPayload.ctaText = firstFeature.ctaText.trim();
    if (Object.keys(featPayload).length > 0) {
      batchFields.featured = featPayload;
    }
  }

  const headerRes =
    Object.keys(batchFields).length > 0
      ? await generateFn({ resourceType: 'navigation', fields: batchFields })
      : { sourceHash: '', translatedFields: {} as Record<string, any> };

  const trGroups = Array.isArray(headerRes.translatedFields.groups)
    ? headerRes.translatedFields.groups
    : [];
  const trGroupById = new Map<string, any>();
  trGroups.forEach((g: any) => {
    if (g?.id) trGroupById.set(g.id, g);
  });

  const groups: HeaderGroupTranslationDraft[] = sourceSections.map((sec, sIdx) => {
    const trGrp = trGroupById.get(sec.id) || trGroups[sIdx] || {};
    const trItems = Array.isArray(trGrp.items) ? trGrp.items : [];
    const trItemById = new Map<string, any>();
    trItems.forEach((it: any) => {
      if (it?.id) trItemById.set(it.id, it);
    });
    return {
      sectionId: sec.id,
      englishTitle: sec.name || '',
      title: (typeof trGrp.title === 'string' && trGrp.title) || sec.name || '',
      items: (sec.items || []).map((item, iIdx) => {
        const trItem = trItemById.get(item.id) || trItems[iIdx] || {};
        return {
          itemId: item.id,
          englishLabel: item.label || '',
          label: (typeof trItem.label === 'string' && trItem.label) || item.label || '',
        };
      }),
    };
  });

  const trFeatured =
    headerRes.translatedFields.featured && typeof headerRes.translatedFields.featured === 'object'
      ? headerRes.translatedFields.featured
      : null;

  const featured: HeaderFeaturedTranslationDraft | null = firstFeature
    ? {
        englishTitle: firstFeature.title || '',
        title: (typeof trFeatured?.title === 'string' && trFeatured.title) || firstFeature.title || '',
        englishDescription: firstFeature.description || '',
        description:
          (typeof trFeatured?.description === 'string' && trFeatured.description) ||
          firstFeature.description ||
          '',
        englishCtaText: firstFeature.ctaText || '',
        ctaText: (typeof trFeatured?.ctaText === 'string' && trFeatured.ctaText) || firstFeature.ctaText || '',
      }
    : null;

  return {
    menuId: menu.id,
    menuKey: menu.menuKey || menu.department,
    englishName: source.name,
    name: headerRes.translatedFields.name || source.name,
    englishBottomCtaLabel: source.ctaText,
    bottomCtaLabel: headerRes.translatedFields.ctaText || source.ctaText,
    englishFooterDepartmentLabel: source.departmentLabel,
    footerDepartmentLabel: headerRes.translatedFields.departmentLabel || source.departmentLabel,
    sourceHash: headerRes.sourceHash || '',
    hasExistingTranslation: hasExistingMenuTranslation(menu),
    isStale: isMenuTranslationStale(menu, headerRes.sourceHash || undefined),
    groups,
    featured,
  };
}

export async function generateAllMenusItalianPreview(
  menus: NavigationMenuRecord[],
  generateFn: GeneratePreviewFn,
  fetchMenuDetailFn?: (id: string) => Promise<NavigationMenuRecord>
): Promise<HeaderMenuTranslationDraft[]> {
  const drafts: HeaderMenuTranslationDraft[] = [];
  for (const menu of menus) {
    const hydrated =
      (!menu.sections || menu.sections.length === 0) && fetchMenuDetailFn
        ? await fetchMenuDetailFn(menu.id)
        : menu;
    drafts.push(await generateMenuItalianPreview(hydrated, generateFn));
  }
  return drafts;
}

export function buildMenuTranslationSavePayload(
  draft: HeaderMenuTranslationDraft,
  { overwrite = false }: { overwrite?: boolean } = {}
): NavigationTranslationItPayload {
  const payload: NavigationTranslationItPayload = {};
  if (draft.name.trim()) payload.name = draft.name.trim();
  if (draft.bottomCtaLabel.trim()) payload.bottomCtaLabel = draft.bottomCtaLabel.trim();
  if (draft.footerDepartmentLabel.trim()) {
    payload.footerDepartmentLabel = draft.footerDepartmentLabel.trim();
  }

  if (draft.groups.length > 0) {
    const groupsObj: NonNullable<NavigationTranslationItPayload['groups']> = {};
    for (const grp of draft.groups) {
      const itemsObj: Record<string, string> = {};
      for (const item of grp.items) {
        if (item.label.trim()) {
          itemsObj[item.itemId] = item.label.trim();
        }
      }
      groupsObj[grp.sectionId] = {
        ...(grp.title.trim() ? { title: grp.title.trim() } : {}),
        ...(Object.keys(itemsObj).length > 0 ? { items: itemsObj } : {}),
      };
    }
    if (Object.keys(groupsObj).length > 0) {
      payload.groups = groupsObj;
    }
  }

  if (draft.featured) {
    const feat: NonNullable<NavigationTranslationItPayload['featured']> = {};
    if (draft.featured.title.trim()) feat.title = draft.featured.title.trim();
    if (draft.featured.description.trim()) feat.description = draft.featured.description.trim();
    if (draft.featured.ctaText.trim()) feat.ctaText = draft.featured.ctaText.trim();
    if (Object.keys(feat).length > 0) {
      payload.featured = feat;
    }
  }

  if (overwrite) {
    payload.overwrite = true;
  }

  return payload;
}

export class PartialMenuTranslationSaveError extends Error {
  savedMenuIds: string[];
  savedMenuNames: string[];
  failedMenuId: string;
  failedMenuName: string;
  cause: any;
  isOverwriteRequired: boolean;

  constructor(opts: {
    savedMenuIds: string[];
    savedMenuNames: string[];
    failedMenuId: string;
    failedMenuName: string;
    cause: any;
  }) {
    const baseMsg =
      opts.cause?.response?.data?.message ||
      opts.cause?.message ||
      'Request failed';
    const prefix =
      opts.savedMenuNames.length > 0
        ? `Saved ${opts.savedMenuNames.join(', ')}; failed on ${opts.failedMenuName}`
        : `Failed on ${opts.failedMenuName}`;
    super(`${prefix}: ${baseMsg}`);
    this.name = 'PartialMenuTranslationSaveError';
    this.savedMenuIds = opts.savedMenuIds;
    this.savedMenuNames = opts.savedMenuNames;
    this.failedMenuId = opts.failedMenuId;
    this.failedMenuName = opts.failedMenuName;
    this.cause = opts.cause;
    this.isOverwriteRequired = isTranslationOverwriteError(opts.cause);
  }
}

export async function saveAllMenusItalianTranslations(
  drafts: HeaderMenuTranslationDraft[],
  saveFn: (menuId: string, payload: NavigationTranslationItPayload) => Promise<any>,
  { overwrite = false }: { overwrite?: boolean } = {}
): Promise<{ savedMenuIds: string[] }> {
  const savedMenuIds: string[] = [];
  const savedMenuNames: string[] = [];
  for (const draft of drafts) {
    const payload = buildMenuTranslationSavePayload(draft, { overwrite });
    try {
      await saveFn(draft.menuId, payload);
      savedMenuIds.push(draft.menuId);
      savedMenuNames.push(draft.englishName || draft.menuKey);
    } catch (err) {
      throw new PartialMenuTranslationSaveError({
        savedMenuIds,
        savedMenuNames,
        failedMenuId: draft.menuId,
        failedMenuName: draft.englishName || draft.menuKey,
        cause: err,
      });
    }
  }
  return { savedMenuIds };
}

export function extractFooterTranslatableFields(footer: {
  brandDescription?: string | null;
  infoHeading?: string | null;
  certificationLine?: string | null;
  atelierAddress?: string | null;
  copyrightText?: string | null;
}): Record<string, string> {
  const fields: Record<string, string> = {};
  if (typeof footer.brandDescription === 'string' && footer.brandDescription.trim()) {
    fields.brandDescription = footer.brandDescription.trim();
  }
  if (typeof footer.infoHeading === 'string' && footer.infoHeading.trim()) {
    fields.infoHeading = footer.infoHeading.trim();
  }
  if (typeof footer.certificationLine === 'string' && footer.certificationLine.trim()) {
    fields.certificationLine = footer.certificationLine.trim();
  }
  if (typeof footer.atelierAddress === 'string' && footer.atelierAddress.trim()) {
    fields.atelierAddress = footer.atelierAddress.trim();
  }
  if (typeof footer.copyrightText === 'string' && footer.copyrightText.trim()) {
    fields.copyrightText = footer.copyrightText.trim();
  }
  return fields;
}

export function hasExistingFooterTranslation(footer?: FooterSettings | null): boolean {
  return Boolean(footer?.translations_it && typeof footer.translations_it === 'object');
}

export function isFooterTranslationStale(
  footer?: FooterSettings | null,
  currentSourceHash?: string
): boolean {
  if (!footer?.translations_it) return false;
  if (!footer.it_source_hash) return true;
  if (currentSourceHash && footer.it_source_hash !== currentSourceHash) return true;
  return false;
}

export async function generateFooterItalianPreview(
  footerInput: {
    brandDescription?: string | null;
    infoHeading?: string | null;
    certificationLine?: string | null;
    atelierAddress?: string | null;
    copyrightText?: string | null;
  },
  infoLinks: FooterLink[],
  generateFn: GeneratePreviewFn
): Promise<FooterTranslationDraft> {
  const fields: Record<string, any> = extractFooterTranslatableFields(footerInput);
  const cleanLinks = infoLinks
    .map((link) => ({
      key: (link.href || link.label || '').trim(),
      href: (link.href || '').trim(),
      label: (link.label || '').trim(),
    }))
    .filter((l) => l.label.length > 0);

  if (cleanLinks.length > 0) {
    fields.infoLinks = cleanLinks.map((l) => ({ key: l.key, label: l.label }));
  }

  const footerRes =
    Object.keys(fields).length > 0
      ? await generateFn({ resourceType: 'footer', fields })
      : { sourceHash: '', translatedFields: {} as Record<string, any> };

  const trLinks = Array.isArray(footerRes.translatedFields.infoLinks)
    ? footerRes.translatedFields.infoLinks
    : [];
  const trLinkByKey = new Map<string, string>();
  trLinks.forEach((l: any) => {
    if (l?.key && typeof l?.label === 'string') {
      trLinkByKey.set(l.key, l.label);
    }
  });

  const translatedInfoLinks: FooterTranslationDraft['infoLinks'] = cleanLinks.map((l, idx) => ({
    key: l.key,
    href: l.href,
    englishLabel: l.label,
    label: trLinkByKey.get(l.key) || trLinks[idx]?.label || l.label,
  }));

  return {
    sourceHash: footerRes.sourceHash || '',
    englishBrandDescription: fields.brandDescription || '',
    brandDescription: footerRes.translatedFields.brandDescription || fields.brandDescription || '',
    englishInfoHeading: fields.infoHeading || 'Information',
    infoHeading: footerRes.translatedFields.infoHeading || fields.infoHeading || '',
    infoLinks: translatedInfoLinks,
    englishCertificationLine: fields.certificationLine || '',
    certificationLine: footerRes.translatedFields.certificationLine || fields.certificationLine || '',
    englishAtelierAddress: fields.atelierAddress || '',
    atelierAddress: footerRes.translatedFields.atelierAddress || fields.atelierAddress || '',
    englishCopyrightText: fields.copyrightText || '',
    copyrightText: footerRes.translatedFields.copyrightText || fields.copyrightText || '',
  };
}

export function buildFooterTranslationSavePayload(
  draft: FooterTranslationDraft,
  { overwrite = false }: { overwrite?: boolean } = {}
): FooterTranslationItPayload {
  const payload: FooterTranslationItPayload = {};
  if (draft.brandDescription.trim()) payload.brandDescription = draft.brandDescription.trim();
  if (draft.infoHeading.trim()) payload.infoHeading = draft.infoHeading.trim();
  if (draft.certificationLine.trim()) payload.certificationLine = draft.certificationLine.trim();
  if (draft.atelierAddress.trim()) payload.atelierAddress = draft.atelierAddress.trim();
  if (draft.copyrightText.trim()) payload.copyrightText = draft.copyrightText.trim();

  if (draft.infoLinks.length > 0) {
    const linksMap: Record<string, string> = {};
    for (const l of draft.infoLinks) {
      if (l.label.trim()) {
        linksMap[l.key] = l.label.trim();
      }
    }
    if (Object.keys(linksMap).length > 0) {
      payload.infoLinks = linksMap;
    }
  }

  if (overwrite) {
    payload.overwrite = true;
  }

  return payload;
}
