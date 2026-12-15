import { NavigationMenuRecord } from '@/lib/api/navigation';

export interface CanonicalNavItem {
  label: string;
  url: string;
}

export interface CanonicalNavGroup {
  name: string;
  headingUrl: string;
  items: CanonicalNavItem[];
}

export interface CanonicalNavCta {
  label: string;
  url: string;
  enabled: boolean;
}

export interface CanonicalTopLevelMenu {
  menuKey: 'men' | 'women' | 'leather-bags' | 'leather-accessories';
  name: string;
  department: string;
  href: string;
  sortOrder: number;
  groups: CanonicalNavGroup[];
  footerIdentity: {
    brand: string;
    departmentLabel: string;
  };
  bottomCta: CanonicalNavCta | null;
}

export const CANONICAL_NAVIGATION_MENUS: readonly CanonicalTopLevelMenu[] = [
  {
    menuKey: 'men',
    name: 'MEN',
    department: 'men',
    href: '/men',
    sortOrder: 0,
    groups: [
      {
        name: 'Outerwear & Apparel',
        headingUrl: '/men',
        items: [
          { label: 'Biker and Moto Jackets', url: '/men/biker-men' },
          { label: 'Bomber and Flight Jackets', url: '/men/men-bomber-jackets' },
          { label: 'Long Coats and Trench', url: '/men/men-coats-trench' },
          { label: 'Vests and Waistcoats', url: '/men/vests-men' },
          { label: 'Trousers and Pants', url: '/men/trousers-men' },
          { label: 'Matching Sets and Suits', url: '/men/suits-men' },
        ],
      },
    ],
    footerIdentity: {
      brand: 'AuraAdorn',
      departmentLabel: 'Men',
    },
    bottomCta: {
      label: 'Shop Men',
      url: '/men',
      enabled: true,
    },
  },
  {
    menuKey: 'women',
    name: 'WOMEN',
    department: 'women',
    href: '/women',
    sortOrder: 1,
    groups: [
      {
        name: 'Outerwear & Apparel',
        headingUrl: '/women',
        items: [
          { label: 'Biker and Moto Jackets', url: '/women/biker-women' },
          { label: 'Bomber and Flight Jackets', url: '/women/bomber-women' },
          { label: 'Long Coats and Trench', url: '/women/women-coats-trench' },
          { label: 'Matching Sets and Outfits', url: '/women/suits-women' },
          { label: 'Leather Dresses', url: '/women/women-dresses' },
          { label: 'Corsets and Bustiers', url: '/women/corsets-women' },
          { label: 'Trousers and Skirts', url: '/women/trousers-women' },
        ],
      },
    ],
    footerIdentity: {
      brand: 'AuraAdorn',
      departmentLabel: 'Women',
    },
    bottomCta: null,
  },
  {
    menuKey: 'leather-bags',
    name: 'LEATHER BAGS',
    department: 'leather-bags',
    href: '/shop?category=leather-bags',
    sortOrder: 2,
    groups: [
      {
        name: 'Men • Leather Bags',
        headingUrl: '/men/leather-bags',
        items: [
          { label: 'Messenger Bags', url: '/men/messenger-bags' },
          { label: 'Crossbody Bags', url: '/men/crossbody-bags' },
          { label: 'Backpacks', url: '/men/backpacks' },
          { label: 'Duffel and Weekender Bags', url: '/men/duffel-weekender-bags' },
          { label: 'Briefcases', url: '/men/briefcases' },
          { label: 'Laptop Bags', url: '/men/laptop-bags' },
          { label: 'Tote Bags', url: '/men/tote-bags' },
          { label: 'Waist Bags and Sling Bags', url: '/men/waist-sling-bags' },
          { label: 'Pouches and Wristlets', url: '/men/pouches-wristlets' },
        ],
      },
      {
        name: 'Women • Leather Bags',
        headingUrl: '/women/leather-bags',
        items: [
          { label: 'Handbags', url: '/women/handbags' },
          { label: 'Tote Bags', url: '/women/tote-bags-women' },
          { label: 'Shoulder Bags', url: '/women/shoulder-bags' },
          { label: 'Crossbody Bags', url: '/women/crossbody-bags-women' },
          { label: 'Satchels', url: '/women/satchels' },
          { label: 'Backpacks', url: '/women/backpacks-women' },
          { label: 'Clutches', url: '/women/clutches' },
          { label: 'Wristlets and Pouches', url: '/women/wristlets-pouches' },
          { label: 'Mini Bags', url: '/women/mini-bags' },
          { label: 'Travel and Weekender Bags', url: '/women/travel-weekender-bags' },
          { label: 'Laptop Bags', url: '/women/laptop-bags-women' },
        ],
      },
    ],
    footerIdentity: {
      brand: 'AuraAdorn',
      departmentLabel: 'Leather Bags',
    },
    bottomCta: null,
  },
  {
    menuKey: 'leather-accessories',
    name: 'LEATHER ACCESSORIES',
    department: 'leather-accessories',
    href: '/shop?category=leather-accessories',
    sortOrder: 3,
    groups: [
      {
        name: 'Men • Leather Accessories',
        headingUrl: '/men/leather-accessories',
        items: [
          { label: "Men's Wallets", url: '/men/wallets-men' },
          { label: "Men's Belts", url: '/men/belts-men' },
          { label: "Men's Gloves", url: '/men/gloves-men' },
          { label: "Men's Caps and Hats", url: '/men/caps-hats-men' },
        ],
      },
      {
        name: 'Women • Leather Accessories',
        headingUrl: '/women/leather-accessories',
        items: [
          { label: "Women's Wallets", url: '/women/wallets-women' },
          { label: "Women's Belts", url: '/women/belts-women' },
          { label: "Women's Gloves", url: '/women/gloves-women' },
          { label: "Women's Caps and Hats", url: '/women/caps-hats-women' },
        ],
      },
    ],
    footerIdentity: {
      brand: 'AuraAdorn',
      departmentLabel: 'Leather Accessories',
    },
    bottomCta: {
      label: 'View All Leather Accessories',
      url: '/shop?category=leather-accessories',
      enabled: true,
    },
  },
] as const;

export interface NavigationReconciliationReport {
  isAligned: boolean;
  missingMenus: string[];
  unexpectedMenus: string[];
  mismatchedMenus: Array<{
    menuKey: string;
    reasons: string[];
  }>;
}

export function diffMenusAgainstCanonical(
  persistedMenus: NavigationMenuRecord[]
): NavigationReconciliationReport {
  const canonicalKeys = new Set<string>(CANONICAL_NAVIGATION_MENUS.map((m) => m.menuKey));
  const byKey = new Map<string, NavigationMenuRecord>();

  for (const m of persistedMenus) {
    const key = (m.menuKey || m.department || '').toLowerCase().trim();
    if (key) byKey.set(key, m);
  }

  const missingMenus: string[] = [];
  const unexpectedMenus: string[] = [];
  const mismatchedMenus: Array<{ menuKey: string; reasons: string[] }> = [];

  for (const m of persistedMenus) {
    const key = (m.menuKey || m.department || '').toLowerCase().trim();
    if (!canonicalKeys.has(key)) {
      unexpectedMenus.push(m.name || key || m.id);
    }
  }

  for (const canon of CANONICAL_NAVIGATION_MENUS) {
    const persisted = byKey.get(canon.menuKey);
    if (!persisted) {
      missingMenus.push(canon.name);
      continue;
    }

    const reasons: string[] = [];
    if (persisted.name !== canon.name) {
      reasons.push(`Name is "${persisted.name}" (expected "${canon.name}")`);
    }

    const persistedHref =
      persisted.payload && typeof persisted.payload.href === 'string'
        ? persisted.payload.href
        : '';
    if (persistedHref && persistedHref !== canon.href) {
      reasons.push(`Destination URL is "${persistedHref}" (expected "${canon.href}")`);
    }

    // Compare active sections and active items (deactivated legacy records remain inactive)
    const persistedSections = (persisted.sections || []).filter((s) => s.isActive !== false);
    if (persistedSections.length !== canon.groups.length) {
      reasons.push(
        `Has ${persistedSections.length} active section(s) (expected ${canon.groups.length})`
      );
    } else {
      canon.groups.forEach((canonGroup, gIdx) => {
        const sec = persistedSections[gIdx];
        if (!sec) return;
        if (sec.name !== canonGroup.name) {
          reasons.push(`Group #${gIdx + 1} heading is "${sec.name}" (expected "${canonGroup.name}")`);
        }
        const secItems = (sec.items || []).filter((i) => i.isActive !== false);
        if (secItems.length !== canonGroup.items.length) {
          reasons.push(
            `Group "${canonGroup.name}" has ${secItems.length} active items (expected ${canonGroup.items.length})`
          );
        } else {
          canonGroup.items.forEach((canonItem, iIdx) => {
            const it = secItems[iIdx];
            if (it.label !== canonItem.label || (it.url || '') !== canonItem.url) {
              reasons.push(
                `Item #${iIdx + 1} in "${canonGroup.name}" is "${it.label}" (${it.url || ''}), expected "${canonItem.label}" (${canonItem.url})`
              );
            }
          });
        }
      });
    }

    if (reasons.length > 0) {
      mismatchedMenus.push({ menuKey: canon.menuKey, reasons });
    }
  }

  return {
    isAligned:
      missingMenus.length === 0 &&
      unexpectedMenus.length === 0 &&
      mismatchedMenus.length === 0,
    missingMenus,
    unexpectedMenus,
    mismatchedMenus,
  };
}
