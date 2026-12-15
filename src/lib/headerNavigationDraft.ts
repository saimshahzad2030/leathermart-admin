import type {
  NavigationFeatureRecord,
  NavigationItemRecord,
  NavigationMenuRecord,
  NavigationSectionRecord,
  navigationApi,
} from '@/lib/api/navigation';

const TEMP_PREFIX = '__draft_temp_';

export function createTempNavId(kind: 'sec' | 'item' | 'feat'): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  return `${TEMP_PREFIX}${kind}_${rand}`;
}

export function isTempNavId(id: string): boolean {
  return typeof id === 'string' && id.startsWith(TEMP_PREFIX);
}

export function cloneNavigationMenus(menus: NavigationMenuRecord[]): NavigationMenuRecord[] {
  return menus.map((menu) => ({
    ...menu,
    payload:
      menu.payload && typeof menu.payload === 'object'
        ? JSON.parse(JSON.stringify(menu.payload))
        : menu.payload ?? null,
    sections: (menu.sections || []).map((sec) => ({
      ...sec,
      items: (sec.items || []).map((item) => ({ ...item })),
    })),
    features: (menu.features || []).map((feat) => ({ ...feat })),
  }));
}

export function mergeMenuDetailIntoList(
  menus: NavigationMenuRecord[],
  detail?: NavigationMenuRecord | null
): NavigationMenuRecord[] {
  if (!detail) return menus;
  const exists = menus.some((m) => m.id === detail.id);
  if (!exists) return menus;
  return menus.map((m) => (m.id === detail.id ? { ...m, ...detail } : m));
}

export interface NavigationSyncSnapshot {
  persisted: NavigationMenuRecord[];
  draft: NavigationMenuRecord[];
}

/**
 * Atomically reconciles incoming `menus` list or `menuDetail` against `(persisted, draft)`
 * without stale-closure races, preserving any real unsaved draft edits while keeping clean
 * baselines 100% synchronized.
 */
export function syncNavigationSnapshot(
  prev: NavigationSyncSnapshot,
  incoming: { menus?: NavigationMenuRecord[]; menuDetail?: NavigationMenuRecord | null }
): NavigationSyncSnapshot {
  if (incoming.menus !== undefined) {
    const menus = incoming.menus;
    if (!menus || menus.length === 0) {
      return { persisted: [], draft: [] };
    }
    const nextPersisted = menus.map((m) => {
      const existing = prev.persisted.find((p) => p.id === m.id);
      return existing
        ? {
            ...m,
            sections: m.sections && m.sections.length > 0 ? m.sections : existing.sections || [],
            features: m.features && m.features.length > 0 ? m.features : existing.features || [],
          }
        : m;
    });
    const wasDirty =
      prev.draft.length > 0 && hasHeaderNavigationChanges(prev.persisted, prev.draft);
    if (!wasDirty) {
      return { persisted: nextPersisted, draft: cloneNavigationMenus(nextPersisted) };
    }
    const menuMap = new Map(nextPersisted.map((m) => [m.id, m]));
    const kept = prev.draft.filter((d) => menuMap.has(d.id));
    const keptIds = new Set(kept.map((d) => d.id));
    const added = nextPersisted.filter((m) => !keptIds.has(m.id));
    return {
      persisted: nextPersisted,
      draft: [...kept, ...cloneNavigationMenus(added)],
    };
  }

  if (incoming.menuDetail) {
    const detail = incoming.menuDetail;
    const nextPersisted = mergeMenuDetailIntoList(prev.persisted, detail);
    const prevPersistedMenu = prev.persisted.find((m) => m.id === detail.id);
    const prevDraftMenu = prev.draft.find((m) => m.id === detail.id);
    const thisMenuWasDirty =
      prevPersistedMenu && prevDraftMenu
        ? hasHeaderNavigationChanges([prevPersistedMenu], [prevDraftMenu])
        : false;
    if (thisMenuWasDirty) {
      return { persisted: nextPersisted, draft: prev.draft };
    }
    const clonedDetail = cloneNavigationMenus([detail])[0];
    const nextDraft =
      prev.draft.some((m) => m.id === detail.id)
        ? mergeMenuDetailIntoList(prev.draft, clonedDetail)
        : prev.draft;
    return { persisted: nextPersisted, draft: nextDraft };
  }

  return prev;
}

function normStr(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

function normNullableStr(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function extractMenuComparable(menu: NavigationMenuRecord, index: number) {
  const payload = menu.payload && typeof menu.payload === 'object' ? menu.payload : {};
  const footerId =
    payload.footerIdentity && typeof payload.footerIdentity === 'object' ? payload.footerIdentity : {};
  const bottomCta = payload.bottomCta && typeof payload.bottomCta === 'object' ? payload.bottomCta : null;
  return {
    id: menu.id,
    index,
    name: normStr(menu.name),
    slug: normNullableStr(menu.slug),
    description: normNullableStr(menu.description),
    isActive: Boolean(menu.isActive),
    isDraft: Boolean(menu.isDraft),
    href: normStr(payload.href) || `/${menu.department}`,
    brand: normStr(footerId.brand) || 'AuraAdorn',
    departmentLabel: normStr(footerId.departmentLabel) || normStr(menu.name),
    bottomCtaEnabled: Boolean(bottomCta?.enabled),
    bottomCtaLabel: bottomCta?.enabled ? normStr(bottomCta.label) : '',
    bottomCtaUrl: bottomCta?.enabled ? normStr(bottomCta.url) : '',
  };
}

function extractSectionComparable(sec: NavigationSectionRecord, index: number) {
  return {
    id: sec.id,
    index,
    name: normStr(sec.name),
    slug: normNullableStr(sec.slug),
    description: normNullableStr(sec.description),
    isActive: Boolean(sec.isActive),
    isDraft: Boolean(sec.isDraft),
  };
}

function extractItemComparable(item: NavigationItemRecord, index: number) {
  return {
    id: item.id,
    index,
    type: item.type,
    label: normStr(item.label),
    labelKey: normNullableStr(item.labelKey),
    url: item.type === 'CUSTOM_LINK' ? normNullableStr(item.url) : null,
    categoryId: item.type === 'CATEGORY' ? normNullableStr(item.categoryId) : null,
    productId: item.type === 'PRODUCT' ? normNullableStr(item.productId) : null,
    badge: normNullableStr(item.badge),
    isActive: Boolean(item.isActive),
    isDraft: Boolean(item.isDraft),
  };
}

function extractFeatureComparable(feat: NavigationFeatureRecord, index: number) {
  return {
    id: feat.id,
    index,
    title: normStr(feat.title),
    description: normNullableStr(feat.description),
    imageUrl: normStr(feat.imageUrl),
    ctaText: normNullableStr(feat.ctaText),
    ctaTextKey: normNullableStr(feat.ctaTextKey),
    ctaUrl: normStr(feat.ctaUrl),
    badge: normNullableStr(feat.badge),
    isActive: Boolean(feat.isActive),
    isDraft: Boolean(feat.isDraft),
  };
}

function deepEqualJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function hasHeaderNavigationChanges(
  persistedMenus: NavigationMenuRecord[],
  draftMenus: NavigationMenuRecord[]
): boolean {
  if (persistedMenus.length !== draftMenus.length) return true;

  for (let mIdx = 0; mIdx < draftMenus.length; mIdx++) {
    const draftMenu = draftMenus[mIdx];
    const pIdx = persistedMenus.findIndex((m) => m.id === draftMenu.id);
    if (pIdx === -1) return true;
    const persistedMenu = persistedMenus[pIdx];

    if (!deepEqualJson(extractMenuComparable(persistedMenu, pIdx), extractMenuComparable(draftMenu, mIdx))) {
      return true;
    }

    const pSections = persistedMenu.sections || [];
    const dSections = draftMenu.sections || [];
    if (pSections.length !== dSections.length) return true;

    for (let sIdx = 0; sIdx < dSections.length; sIdx++) {
      const dSec = dSections[sIdx];
      const pSecIdx = pSections.findIndex((s) => s.id === dSec.id);
      if (pSecIdx === -1) return true;
      const pSec = pSections[pSecIdx];

      if (!deepEqualJson(extractSectionComparable(pSec, pSecIdx), extractSectionComparable(dSec, sIdx))) {
        return true;
      }

      const pItems = pSec.items || [];
      const dItems = dSec.items || [];
      if (pItems.length !== dItems.length) return true;

      for (let iIdx = 0; iIdx < dItems.length; iIdx++) {
        const dItem = dItems[iIdx];
        const pItemIdx = pItems.findIndex((it) => it.id === dItem.id);
        if (pItemIdx === -1) return true;
        const pItem = pItems[pItemIdx];
        if (!deepEqualJson(extractItemComparable(pItem, pItemIdx), extractItemComparable(dItem, iIdx))) {
          return true;
        }
      }
    }

    const pFeatures = persistedMenu.features || [];
    const dFeatures = draftMenu.features || [];
    if (pFeatures.length !== dFeatures.length) return true;

    for (let fIdx = 0; fIdx < dFeatures.length; fIdx++) {
      const dFeat = dFeatures[fIdx];
      const pFeatIdx = pFeatures.findIndex((f) => f.id === dFeat.id);
      if (pFeatIdx === -1) return true;
      const pFeat = pFeatures[pFeatIdx];
      if (!deepEqualJson(extractFeatureComparable(pFeat, pFeatIdx), extractFeatureComparable(dFeat, fIdx))) {
        return true;
      }
    }
  }

  return false;
}

export type HeaderNavigationPersistApi = Pick<
  typeof navigationApi,
  | 'updateMenu'
  | 'createSection'
  | 'updateSection'
  | 'deleteSection'
  | 'reorderSections'
  | 'createItem'
  | 'updateItem'
  | 'deleteItem'
  | 'reorderItems'
  | 'createFeature'
  | 'updateFeature'
  | 'deleteFeature'
  | 'reorderFeatures'
>;

/**
 * Diffs `draftMenus` against `persistedMenus` and executes only the required API mutations.
 * Throws on first API failure so callers keep the unsaved draft and dirty state intact.
 */
export async function persistHeaderNavigationDraft(
  persistedMenus: NavigationMenuRecord[],
  draftMenus: NavigationMenuRecord[],
  api: HeaderNavigationPersistApi
): Promise<{ operationsExecuted: number; translationFailed?: boolean; translationError?: string }> {
  let operationsExecuted = 0;
  let translationFailed = false;
  let translationError: string | undefined;
  const captureTranslation = (res: any) => {
    if (res && typeof res === 'object' && res._translationStatus?.failed) {
      translationFailed = true;
      translationError = res._translationStatus.error || translationError;
    }
  };

  for (let mIdx = 0; mIdx < draftMenus.length; mIdx++) {
    const draftMenu = draftMenus[mIdx];
    const pIdx = persistedMenus.findIndex((m) => m.id === draftMenu.id);
    if (pIdx === -1) continue;
    const persistedMenu = persistedMenus[pIdx];

    // 1. Top-level menu settings & order
    const pComp = extractMenuComparable(persistedMenu, pIdx);
    const dComp = extractMenuComparable(draftMenu, mIdx);
    if (!deepEqualJson(pComp, dComp)) {
      const prevPayload =
        draftMenu.payload && typeof draftMenu.payload === 'object' ? draftMenu.payload : {};
      const updatedMenu = await api.updateMenu(draftMenu.id, {
        name: dComp.name,
        slug: dComp.slug || undefined,
        description: dComp.description,
        isActive: dComp.isActive,
        isDraft: dComp.isDraft,
        sortOrder: mIdx,
        payload: {
          ...prevPayload,
          href: dComp.href,
          footerIdentity: {
            brand: dComp.brand,
            departmentLabel: dComp.departmentLabel,
          },
          bottomCta: dComp.bottomCtaEnabled
            ? {
                enabled: true,
                label: dComp.bottomCtaLabel,
                url: dComp.bottomCtaUrl,
              }
            : null,
        },
      });
      captureTranslation(updatedMenu);
      operationsExecuted++;
    }

    // 2. Sections (Groups)
    const pSections = persistedMenu.sections || [];
    const dSections = draftMenu.sections || [];
    const draftSectionIds = new Set(dSections.map((s) => s.id));

    for (const pSec of pSections) {
      if (!draftSectionIds.has(pSec.id)) {
        await api.deleteSection(pSec.id);
        operationsExecuted++;
      }
    }

    const resolvedSectionIdMap = new Map<string, string>();
    for (let sIdx = 0; sIdx < dSections.length; sIdx++) {
      const dSec = dSections[sIdx];
      if (isTempNavId(dSec.id)) {
        const created = await api.createSection(draftMenu.id, {
          name: normStr(dSec.name),
          slug: normNullableStr(dSec.slug) || undefined,
          description: normNullableStr(dSec.description),
          isActive: Boolean(dSec.isActive),
          isDraft: Boolean(dSec.isDraft),
          sortOrder: sIdx,
        });
        captureTranslation(created);
        resolvedSectionIdMap.set(dSec.id, created.id);
        operationsExecuted++;
      } else {
        resolvedSectionIdMap.set(dSec.id, dSec.id);
        const pSecIdx = pSections.findIndex((s) => s.id === dSec.id);
        const pSec = pSecIdx >= 0 ? pSections[pSecIdx] : null;
        if (pSec) {
          const pSecWithoutIdx = { ...extractSectionComparable(pSec, 0), index: 0 };
          const dSecWithoutIdx = { ...extractSectionComparable(dSec, 0), index: 0 };
          if (!deepEqualJson(pSecWithoutIdx, dSecWithoutIdx)) {
            await api.updateSection(dSec.id, {
              name: normStr(dSec.name),
              slug: normNullableStr(dSec.slug) || undefined,
              description: normNullableStr(dSec.description),
              isActive: Boolean(dSec.isActive),
              isDraft: Boolean(dSec.isDraft),
            });
            operationsExecuted++;
          }
        }
      }
    }

    const persistedRemainingSectionOrder = pSections
      .filter((s) => draftSectionIds.has(s.id))
      .map((s) => s.id);
    const resolvedDraftSectionOrder = dSections.map((s) => resolvedSectionIdMap.get(s.id) || s.id);
    const hasNewSections = dSections.some((s) => isTempNavId(s.id));
    if (
      resolvedDraftSectionOrder.length > 0 &&
      (hasNewSections || !deepEqualJson(persistedRemainingSectionOrder, resolvedDraftSectionOrder))
    ) {
      await api.reorderSections(
        resolvedDraftSectionOrder.map((id, idx) => ({ id, sortOrder: idx }))
      );
      operationsExecuted++;
    }

    // 3. Items (Links) per section
    for (const dSec of dSections) {
      const resolvedSecId = resolvedSectionIdMap.get(dSec.id) || dSec.id;
      const pSec = pSections.find((s) => s.id === dSec.id);
      const pItems = pSec?.items || [];
      const dItems = dSec.items || [];
      const draftItemIds = new Set(dItems.map((it) => it.id));

      for (const pItem of pItems) {
        if (!draftItemIds.has(pItem.id)) {
          await api.deleteItem(pItem.id);
          operationsExecuted++;
        }
      }

      const resolvedItemOrder: string[] = [];
      for (let iIdx = 0; iIdx < dItems.length; iIdx++) {
        const dItem = dItems[iIdx];
        const payload = {
          type: dItem.type,
          label: normStr(dItem.label),
          labelKey: normNullableStr(dItem.labelKey),
          url: dItem.type === 'CUSTOM_LINK' ? normNullableStr(dItem.url) : null,
          categoryId: dItem.type === 'CATEGORY' ? normNullableStr(dItem.categoryId) : null,
          productId: dItem.type === 'PRODUCT' ? normNullableStr(dItem.productId) : null,
          badge: normNullableStr(dItem.badge),
          isActive: Boolean(dItem.isActive),
          isDraft: Boolean(dItem.isDraft),
        };
        if (isTempNavId(dItem.id)) {
          const created = await api.createItem(resolvedSecId, {
            ...payload,
            sortOrder: iIdx,
          });
          resolvedItemOrder.push(created.id);
          operationsExecuted++;
        } else {
          resolvedItemOrder.push(dItem.id);
          const pItem = pItems.find((it) => it.id === dItem.id);
          if (pItem) {
            const pItemWithoutIdx = { ...extractItemComparable(pItem, 0), index: 0 };
            const dItemWithoutIdx = { ...extractItemComparable(dItem, 0), index: 0 };
            if (!deepEqualJson(pItemWithoutIdx, dItemWithoutIdx)) {
              await api.updateItem(dItem.id, payload);
              operationsExecuted++;
            }
          }
        }
      }

      const persistedRemainingItemOrder = pItems
        .filter((it) => draftItemIds.has(it.id))
        .map((it) => it.id);
      const hasNewItems = dItems.some((it) => isTempNavId(it.id));
      if (
        resolvedItemOrder.length > 0 &&
        (hasNewItems || !deepEqualJson(persistedRemainingItemOrder, resolvedItemOrder))
      ) {
        await api.reorderItems(resolvedItemOrder.map((id, idx) => ({ id, sortOrder: idx })));
        operationsExecuted++;
      }
    }

    // 4. Promotional Features
    const pFeatures = persistedMenu.features || [];
    const dFeatures = draftMenu.features || [];
    const draftFeatureIds = new Set(dFeatures.map((f) => f.id));

    for (const pFeat of pFeatures) {
      if (!draftFeatureIds.has(pFeat.id)) {
        await api.deleteFeature(pFeat.id);
        operationsExecuted++;
      }
    }

    const resolvedFeatureOrder: string[] = [];
    for (let fIdx = 0; fIdx < dFeatures.length; fIdx++) {
      const dFeat = dFeatures[fIdx];
      const payload = {
        title: normStr(dFeat.title),
        description: normNullableStr(dFeat.description),
        imageUrl: normStr(dFeat.imageUrl),
        ctaText: normNullableStr(dFeat.ctaText),
        ctaTextKey: normNullableStr(dFeat.ctaTextKey),
        ctaUrl: normStr(dFeat.ctaUrl),
        badge: normNullableStr(dFeat.badge),
        isActive: Boolean(dFeat.isActive),
        isDraft: Boolean(dFeat.isDraft),
      };
      if (isTempNavId(dFeat.id)) {
        const created = await api.createFeature(draftMenu.id, {
          ...payload,
          sortOrder: fIdx,
        });
        resolvedFeatureOrder.push(created.id);
        operationsExecuted++;
      } else {
        resolvedFeatureOrder.push(dFeat.id);
        const pFeat = pFeatures.find((f) => f.id === dFeat.id);
        if (pFeat) {
          const pFeatWithoutIdx = { ...extractFeatureComparable(pFeat, 0), index: 0 };
          const dFeatWithoutIdx = { ...extractFeatureComparable(dFeat, 0), index: 0 };
          if (!deepEqualJson(pFeatWithoutIdx, dFeatWithoutIdx)) {
            const updatedFeat = await api.updateFeature(dFeat.id, payload);
            captureTranslation(updatedFeat);
            operationsExecuted++;
          }
        }
      }
    }

    const persistedRemainingFeatureOrder = pFeatures
      .filter((f) => draftFeatureIds.has(f.id))
      .map((f) => f.id);
    const hasNewFeatures = dFeatures.some((f) => isTempNavId(f.id));
    if (
      resolvedFeatureOrder.length > 0 &&
      (hasNewFeatures || !deepEqualJson(persistedRemainingFeatureOrder, resolvedFeatureOrder))
    ) {
      await api.reorderFeatures(resolvedFeatureOrder.map((id, idx) => ({ id, sortOrder: idx })));
      operationsExecuted++;
    }
  }

  return {
    operationsExecuted,
    ...(translationFailed ? { translationFailed: true, translationError } : {}),
  };
}
