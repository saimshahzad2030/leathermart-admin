import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

const root = path.resolve(import.meta.dirname, '..');

function loadNavigationModule(mockClient) {
  const filePath = path.join(root, 'src/lib/api/navigation.ts');
  const source = fs.readFileSync(filePath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;

  const mod = { exports: {} };
  const localRequire = (specifier) => {
    if (specifier === './client') return { apiClient: mockClient };
    return {};
  };
  const fn = new vm.Script(`(function(exports, module, require) { ${transpiled} })`).runInThisContext();
  fn(mod.exports, mod, localRequire);
  return mod.exports;
}

test('Navigation RBAC helpers match Backend authorization rules', () => {
  const { canEditNavigation, canDeleteNavigation, canPublishNavigation } = loadNavigationModule({});

  assert.equal(canEditNavigation('super_admin'), true);
  assert.equal(canEditNavigation('store_manager'), true);
  assert.equal(canEditNavigation('content_editor'), true);
  assert.equal(canEditNavigation('support'), false);

  assert.equal(canPublishNavigation('super_admin'), true);
  assert.equal(canPublishNavigation('store_manager'), true);
  assert.equal(canPublishNavigation('content_editor'), true);
  assert.equal(canPublishNavigation('support'), false);

  // Only super_admin and store_manager may delete menus/sections/items/features
  assert.equal(canDeleteNavigation('super_admin'), true);
  assert.equal(canDeleteNavigation('store_manager'), true);
  assert.equal(canDeleteNavigation('content_editor'), false);
});

test('isValidSafeNavUrl and resolveNavigationLifecycle enforce URL safety and lifecycle states', () => {
  const { isValidSafeNavUrl, resolveNavigationLifecycle } = loadNavigationModule({});

  assert.equal(isValidSafeNavUrl('/shop', { required: true }), true);
  assert.equal(isValidSafeNavUrl('https://auraadorn.pk/men', { required: true }), true);
  assert.equal(isValidSafeNavUrl('javascript:alert(1)', { required: true }), false);
  assert.equal(isValidSafeNavUrl('data:text/html,<script>', { required: true }), false);
  assert.equal(isValidSafeNavUrl('//evil.example.com', { required: true }), false);
  assert.equal(isValidSafeNavUrl('', { required: true }), false);
  assert.equal(isValidSafeNavUrl('', { required: false }), true);

  assert.deepEqual(resolveNavigationLifecycle({ isActive: true, isDraft: true }), {
    label: 'Draft',
    tone: 'amber',
  });
  assert.deepEqual(resolveNavigationLifecycle({ isActive: false, isDraft: false }), {
    label: 'Unpublished',
    tone: 'zinc',
  });
  assert.deepEqual(resolveNavigationLifecycle({ isActive: true, isDraft: false }), {
    label: 'Published',
    tone: 'emerald',
  });
});

test('navigationApi calls exact Backend endpoints and payload structures', async () => {
  const calls = [];
  const mockClient = {
    get: async (url, config) => {
      calls.push({ method: 'GET', url, config });
      return { data: { data: [] } };
    },
    post: async (url, body) => {
      calls.push({ method: 'POST', url, body });
      return { data: { data: { id: 'new-id' } } };
    },
    put: async (url, body) => {
      calls.push({ method: 'PUT', url, body });
      return { data: { data: { id: 'upd-id' } } };
    },
    delete: async (url) => {
      calls.push({ method: 'DELETE', url });
      return { data: { data: { deleted: true } } };
    },
  };

  const { navigationApi } = loadNavigationModule(mockClient);

  await navigationApi.listMenus({ department: 'men' });
  await navigationApi.getMenuById('menu-1');
  await navigationApi.updateMenu('menu-1', { name: 'Men', isActive: true });
  await navigationApi.publishMenu('menu-1', { isDraft: false, isActive: true });
  await navigationApi.createSection('menu-1', { name: 'Categories', slug: 'categories' });
  await navigationApi.reorderSections([{ id: 'sec-1', sortOrder: 0 }]);
  await navigationApi.createItem('sec-1', { type: 'CATEGORY', label: 'Jackets', categoryId: 'cat-1' });
  await navigationApi.reorderItems([{ id: 'item-1', sortOrder: 0 }]);
  await navigationApi.createFeature('menu-1', {
    title: 'Atelier',
    imageUrl: 'https://cdn.example.com/a.jpg',
    ctaUrl: '/shop',
  });
  await navigationApi.reorderFeatures([{ id: 'feat-1', sortOrder: 0 }]);
  await navigationApi.deleteItem('item-1');

  assert.equal(calls[0].url, '/admin/navigation/menus');
  assert.equal(calls[1].url, '/admin/navigation/menus/menu-1');
  assert.equal(calls[2].url, '/admin/navigation/menus/menu-1');
  assert.equal(calls[3].url, '/admin/navigation/menus/menu-1/publish');
  assert.equal(calls[4].url, '/admin/navigation/menus/menu-1/sections');
  assert.equal(calls[5].url, '/admin/navigation/sections/reorder');
  assert.equal(calls[6].url, '/admin/navigation/sections/sec-1/items');
  assert.equal(calls[6].body.type, 'CATEGORY');
  assert.equal(calls[7].url, '/admin/navigation/items/reorder');
  assert.equal(calls[8].url, '/admin/navigation/menus/menu-1/features');
  assert.equal(calls[9].url, '/admin/navigation/features/reorder');
  assert.equal(calls[10].method, 'DELETE');
  assert.equal(calls[10].url, '/admin/navigation/items/item-1');
});

test('NavigationManagement exposes simplified 2-tab UI with consolidated Header Navigation and FooterNavigationEditor', () => {
  const pageSrc = fs.readFileSync(path.join(root, 'src/pages/navigation/NavigationManagement.tsx'), 'utf8');
  const sidebarSrc = fs.readFileSync(path.join(root, 'src/components/layout/Sidebar.tsx'), 'utf8');
  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');

  // Simplified 2-tab top bar (Header Navigation + Footer Navigation)
  assert.ok(pageSrc.includes("{ id: 'header', label: 'Header Navigation' }"));
  assert.ok(pageSrc.includes("{ id: 'footer', label: 'Footer Navigation' }"));
  assert.ok(!pageSrc.includes("{ id: 'sections'"));
  assert.ok(!pageSrc.includes("{ id: 'items'"));
  assert.ok(!pageSrc.includes("{ id: 'features'"));
  assert.ok(pageSrc.includes('<FooterNavigationEditor onDirtyChange={setIsFooterDirty} />'));

  // Consolidated Menu -> Groups -> Links + Optional Promotional Features + Preview
  assert.ok(pageSrc.includes('Menu Groups &amp; Links'));
  assert.ok(pageSrc.includes('Add Group'));
  assert.ok(pageSrc.includes('Add Link'));
  assert.ok(pageSrc.includes('Promotional Features (Optional)'));
  assert.ok(pageSrc.includes('<NavigationPreviewPanel menu={activeMenu} allMenus={draftMenus} />'));
  assert.ok(pageSrc.includes('navigation-reconciliation-banner'));

  // All 3 item types & catalog APIs
  assert.ok(pageSrc.includes('CATEGORY'));
  assert.ok(pageSrc.includes('PRODUCT'));
  assert.ok(pageSrc.includes('CUSTOM_LINK'));
  assert.ok(pageSrc.includes('categoriesApi.listCategories'));
  assert.ok(pageSrc.includes('productsApi.listProducts'));

  // Drag & drop + keyboard up/down + draft discard restore
  assert.ok(pageSrc.includes('onDrop='));
  assert.ok(pageSrc.includes('handleDiscardHeaderChanges'));

  // Neutral publish confirm + destructive delete confirm + localization notice
  assert.ok(pageSrc.includes('isDestructive={false}'));
  assert.ok(pageSrc.includes('Database-authored Italian translations for navigation items are not yet supported'));

  // Sidebar & App route RBAC
  assert.ok(sidebarSrc.includes("label: 'Navigation Management', href: '/navigation'"));
  assert.ok(appSrc.includes('path="/navigation" element={<NavigationManagement />}'));
});

function loadCanonicalNavigation() {
  const filePath = path.join(root, 'src/lib/canonicalNavigation.ts');
  const source = fs.readFileSync(filePath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;

  const mod = { exports: {} };
  const fn = new vm.Script(`(function(exports, module) { ${transpiled} })`).runInThisContext();
  fn(mod.exports, mod);
  return mod.exports;
}

test('Canonical AuraAdorn navigation matches exact 4 menus, groups, labels, URLs, and bottom CTAs character-for-character', () => {
  const { CANONICAL_NAVIGATION_MENUS, diffMenusAgainstCanonical } = loadCanonicalNavigation();

  assert.equal(CANONICAL_NAVIGATION_MENUS.length, 4);
  assert.deepEqual(
    CANONICAL_NAVIGATION_MENUS.map((m) => m.name),
    ['MEN', 'WOMEN', 'LEATHER BAGS', 'LEATHER ACCESSORIES']
  );

  const [men, women, bags, accessories] = CANONICAL_NAVIGATION_MENUS;

  // MEN: 1 group, 6 exact links, Shop Men CTA
  assert.equal(men.groups.length, 1);
  assert.equal(men.groups[0].name, 'Outerwear & Apparel');
  assert.equal(men.groups[0].headingUrl, '/men');
  assert.deepEqual(men.groups[0].items, [
    { label: 'Biker and Moto Jackets', url: '/men/biker-men' },
    { label: 'Bomber and Flight Jackets', url: '/men/men-bomber-jackets' },
    { label: 'Long Coats and Trench', url: '/men/men-coats-trench' },
    { label: 'Vests and Waistcoats', url: '/men/vests-men' },
    { label: 'Trousers and Pants', url: '/men/trousers-men' },
    { label: 'Matching Sets and Suits', url: '/men/suits-men' },
  ]);
  assert.deepEqual(men.bottomCta, { label: 'Shop Men', url: '/men', enabled: true });

  // WOMEN: 1 group, 7 exact links, no invented CTA
  assert.equal(women.groups.length, 1);
  assert.equal(women.groups[0].name, 'Outerwear & Apparel');
  assert.equal(women.groups[0].headingUrl, '/women');
  assert.deepEqual(women.groups[0].items, [
    { label: 'Biker and Moto Jackets', url: '/women/biker-women' },
    { label: 'Bomber and Flight Jackets', url: '/women/bomber-women' },
    { label: 'Long Coats and Trench', url: '/women/women-coats-trench' },
    { label: 'Matching Sets and Outfits', url: '/women/suits-women' },
    { label: 'Leather Dresses', url: '/women/women-dresses' },
    { label: 'Corsets and Bustiers', url: '/women/corsets-women' },
    { label: 'Trousers and Skirts', url: '/women/trousers-women' },
  ]);
  assert.equal(women.bottomCta, null);

  // LEATHER BAGS: 2 groups (9 Men + 11 Women)
  assert.equal(bags.groups.length, 2);
  assert.equal(bags.groups[0].name, 'Men • Leather Bags');
  assert.equal(bags.groups[0].headingUrl, '/men/leather-bags');
  assert.equal(bags.groups[0].items.length, 9);
  assert.equal(bags.groups[1].name, 'Women • Leather Bags');
  assert.equal(bags.groups[1].headingUrl, '/women/leather-bags');
  assert.equal(bags.groups[1].items.length, 11);
  assert.equal(
    bags.groups[1].items.find((i) => i.label === 'Backpacks').url,
    '/women/backpacks-women'
  );

  // LEATHER ACCESSORIES: 2 groups (4 Men + 4 Women) + exact Bottom CTA
  assert.equal(accessories.groups.length, 2);
  assert.equal(accessories.groups[0].name, 'Men • Leather Accessories');
  assert.equal(accessories.groups[0].headingUrl, '/men/leather-accessories');
  assert.equal(accessories.groups[0].items.length, 4);
  assert.equal(accessories.groups[1].name, 'Women • Leather Accessories');
  assert.equal(accessories.groups[1].headingUrl, '/women/leather-accessories');
  assert.equal(accessories.groups[1].items.length, 4);
  assert.deepEqual(accessories.bottomCta, {
    label: 'View All Leather Accessories',
    url: '/shop?category=leather-accessories',
    enabled: true,
  });

  // diffMenusAgainstCanonical detects aligned vs legacy/missing records
  const legacyMenus = [
    { id: '1', menuKey: 'men', department: 'men', name: 'Men Navigation', sections: [] },
    { id: '2', menuKey: 'customize', department: 'customize', name: 'Customize', sections: [] },
  ];
  const diff = diffMenusAgainstCanonical(legacyMenus);
  assert.equal(diff.isAligned, false);
  assert.deepEqual(diff.missingMenus, ['WOMEN', 'LEATHER BAGS', 'LEATHER ACCESSORIES']);
  assert.deepEqual(diff.unexpectedMenus, ['Customize']);
  assert.equal(diff.mismatchedMenus[0].menuKey, 'men');

  const alignedMenus = CANONICAL_NAVIGATION_MENUS.map((m, idx) => ({
    id: `m-${idx}`,
    menuKey: m.menuKey,
    department: m.department,
    name: m.name,
    isActive: true,
    isDraft: false,
    sections: m.groups.map((g, gIdx) => ({
      id: `s-${idx}-${gIdx}`,
      name: g.name,
      slug: g.headingUrl,
      items: g.items.map((it, iIdx) => ({
        id: `i-${idx}-${gIdx}-${iIdx}`,
        label: it.label,
        url: it.url,
      })),
    })),
  }));
  assert.equal(diffMenusAgainstCanonical(alignedMenus).isAligned, true);
});

test('NavigationManagement supports top-level CRUD, bottom CTA, heading URL, and reconciliation UI', () => {
  const pageSrc = fs.readFileSync(path.join(root, 'src/pages/navigation/NavigationManagement.tsx'), 'utf8');
  const previewSrc = fs.readFileSync(path.join(root, 'src/components/navigation/NavigationPreviewPanel.tsx'), 'utf8');

  assert.ok(pageSrc.includes('Create Top-Level Navigation Menu'));
  assert.ok(pageSrc.includes('Delete Top-Level Menu'));
  assert.ok(pageSrc.includes('Department Footer Identity & Bottom CTA'));
  assert.ok(pageSrc.includes('Heading URL / Slug'));
  assert.ok(pageSrc.includes('navigation-reconciliation-banner'));
  assert.ok(previewSrc.includes('bottomCta'));
  assert.ok(previewSrc.includes('footerIdentity'));
});

test('navigationApi normalizes real Prisma response fields (title/itemType/href/image) to Admin contract', async () => {
  const mockClient = {
    get: async () => ({
      data: {
        data: {
          id: 'm1',
          name: 'MEN',
          department: 'men',
          isActive: true,
          isDraft: false,
          sections: [
            {
              id: 's1',
              title: 'Outerwear & Apparel',
              slug: '/men',
              items: [
                {
                  id: 'i1',
                  itemType: 'CUSTOM_LINK',
                  label: 'Bomber and Flight Jackets',
                  href: '/men/men-bomber-jackets',
                },
              ],
            },
          ],
          features: [
            {
              id: 'f1',
              title: 'Atelier',
              image: 'https://cdn.example.com/f.jpg',
              href: '/men',
            },
          ],
        },
      },
    }),
  };

  const { navigationApi } = loadNavigationModule(mockClient);
  const menu = await navigationApi.getMenuById('m1');
  assert.equal(menu.sections[0].name, 'Outerwear & Apparel');
  assert.equal(menu.sections[0].items[0].type, 'CUSTOM_LINK');
  assert.equal(menu.sections[0].items[0].url, '/men/men-bomber-jackets');
  assert.equal(menu.features[0].imageUrl, 'https://cdn.example.com/f.jpg');
  assert.equal(menu.features[0].ctaUrl, '/men');
});

test('Phase D: canonical bags/accessories URLs, payload.sortOrder normalization, and deactivated legacy sections stay aligned without deletion', () => {
  const { CANONICAL_NAVIGATION_MENUS, diffMenusAgainstCanonical } = loadCanonicalNavigation();

  const bags = CANONICAL_NAVIGATION_MENUS.find((m) => m.menuKey === 'leather-bags');
  const accessories = CANONICAL_NAVIGATION_MENUS.find((m) => m.menuKey === 'leather-accessories');
  assert.equal(bags.href, '/shop?category=leather-bags');
  assert.equal(accessories.href, '/shop?category=leather-accessories');

  // Simulate reconciled staging where MEN/WOMEN retain deactivated legacy sections (isActive: false)
  const stagingLikeMenus = CANONICAL_NAVIGATION_MENUS.map((m, idx) => ({
    id: `m-${idx}`,
    menuKey: m.menuKey,
    department: m.department,
    name: m.name,
    isActive: true,
    isDraft: false,
    payload: { href: m.href, sortOrder: m.sortOrder, bottomCta: m.bottomCta },
    sections: [
      ...m.groups.map((g, gIdx) => ({
        id: `s-${idx}-${gIdx}`,
        name: g.name,
        slug: g.headingUrl,
        isActive: true,
        items: g.items.map((it, iIdx) => ({
          id: `i-${idx}-${gIdx}-${iIdx}`,
          label: it.label,
          url: it.url,
          isActive: true,
        })),
      })),
      ...(m.menuKey === 'men' || m.menuKey === 'women'
        ? [
            {
              id: `legacy-sec-${idx}`,
              name: 'Legacy Categories',
              slug: 'categories',
              isActive: false,
              items: [{ id: `legacy-item-${idx}`, label: 'Old Jacket', url: '/old', isActive: false }],
            },
          ]
        : []),
    ],
  }));

  const report = diffMenusAgainstCanonical(stagingLikeMenus);
  assert.equal(report.isAligned, true);
});

test('FooterNavigationEditor renders only Brand Section and 5 approved Footer Columns without redundant city/atelier/column options', () => {
  const footerEditorSrc = fs.readFileSync(
    path.join(root, 'src/components/navigation/FooterNavigationEditor.tsx'),
    'utf8'
  );

  // Brand description + 5 approved columns
  assert.ok(footerEditorSrc.includes('Footer Brand Description'));
  assert.ok(footerEditorSrc.includes('maxLength={600}'));
  assert.ok(footerEditorSrc.includes("const APPROVED_FOOTER_MENU_KEYS = ['men', 'women', 'leather-bags', 'leather-accessories']"));
  assert.ok(footerEditorSrc.includes('data-testid="footer-col-information"'));
  assert.ok(footerEditorSrc.includes('Client Care, Our Craft, Europe & Legal'));

  // Link CRUD & ordering
  assert.ok(footerEditorSrc.includes('navigationApi.createItem'));
  assert.ok(footerEditorSrc.includes('navigationApi.updateItem'));
  assert.ok(footerEditorSrc.includes('navigationApi.deleteItem'));
  assert.ok(footerEditorSrc.includes('navigationApi.reorderItems'));
  assert.ok(footerEditorSrc.includes('settingsApi.updateFooterSettings'));

  // Unnecessary options and window.confirm removed
  assert.equal(footerEditorSrc.includes('handleAddColumn'), false);
  assert.equal(footerEditorSrc.includes('certificationLine'), false);
  assert.equal(footerEditorSrc.includes('atelierAddress'), false);
  assert.equal(footerEditorSrc.includes('window.confirm'), false);
});

function loadHeaderNavigationDraft() {
  const filePath = path.join(root, 'src/lib/headerNavigationDraft.ts');
  const source = fs.readFileSync(filePath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;

  const mod = { exports: {} };
  const fn = new Function('exports', 'require', 'module', transpiled);
  fn(mod.exports, () => ({}), mod);
  return mod.exports;
}

function makeSampleMenus() {
  return [
    {
      id: 'menu-men',
      name: 'MEN',
      department: 'men',
      menuKey: 'men',
      slug: 'men',
      description: 'Mens leatherwear',
      isActive: true,
      isDraft: false,
      sortOrder: 0,
      payload: {
        href: '/men',
        footerIdentity: { brand: 'AuraAdorn', departmentLabel: 'Men' },
        bottomCta: { enabled: true, label: 'Shop Men', url: '/men' },
      },
      sections: [
        {
          id: 'sec-1',
          menuId: 'menu-men',
          name: 'Outerwear & Apparel',
          slug: '/men',
          description: null,
          sortOrder: 0,
          isActive: true,
          isDraft: false,
          items: [
            {
              id: 'item-1',
              sectionId: 'sec-1',
              type: 'CUSTOM_LINK',
              label: 'Biker and Moto Jackets',
              labelKey: null,
              url: '/men/biker-men',
              categoryId: null,
              productId: null,
              badge: null,
              sortOrder: 0,
              isActive: true,
              isDraft: false,
            },
            {
              id: 'item-2',
              sectionId: 'sec-1',
              type: 'CUSTOM_LINK',
              label: 'Bomber Jackets',
              labelKey: null,
              url: '/men/men-bomber-jackets',
              categoryId: null,
              productId: null,
              badge: null,
              sortOrder: 1,
              isActive: true,
              isDraft: false,
            },
          ],
        },
      ],
      features: [
        {
          id: 'feat-1',
          menuId: 'menu-men',
          title: 'Signature Biker',
          description: 'Full-grain calfskin',
          imageUrl: '/images/biker.jpg',
          ctaText: 'Explore',
          ctaTextKey: null,
          ctaUrl: '/men/biker-men',
          badge: 'New',
          sortOrder: 0,
          isActive: true,
          isDraft: false,
        },
      ],
    },
    {
      id: 'menu-women',
      name: 'WOMEN',
      department: 'women',
      menuKey: 'women',
      slug: 'women',
      description: null,
      isActive: true,
      isDraft: false,
      sortOrder: 1,
      payload: {
        href: '/women',
        footerIdentity: { brand: 'AuraAdorn', departmentLabel: 'Women' },
        bottomCta: null,
      },
      sections: [],
      features: [],
    },
  ];
}

test('headerNavigationDraft detects dirty state across every editable category and stays clean on view-only ops', () => {
  const {
    cloneNavigationMenus,
    createTempNavId,
    hasHeaderNavigationChanges,
    mergeMenuDetailIntoList,
  } = loadHeaderNavigationDraft();

  const persisted = makeSampleMenus();
  const draft = cloneNavigationMenus(persisted);

  // Clean after clone & detail merge
  assert.equal(hasHeaderNavigationChanges(persisted, draft), false);
  const merged = mergeMenuDetailIntoList(draft, { ...draft[0], updatedAt: '2026-12-11T10:00:00Z' });
  assert.equal(hasHeaderNavigationChanges(persisted, merged), false);

  // 1. Menu display name / config edit
  const dMenuEdit = cloneNavigationMenus(persisted);
  dMenuEdit[0].name = 'MEN UPDATED';
  assert.equal(hasHeaderNavigationChanges(persisted, dMenuEdit), true);
  // Reverting restores clean state
  dMenuEdit[0].name = 'MEN';
  assert.equal(hasHeaderNavigationChanges(persisted, dMenuEdit), false);

  // 2. Top-level menu reorder
  const dMenuReorder = cloneNavigationMenus(persisted).reverse();
  assert.equal(hasHeaderNavigationChanges(persisted, dMenuReorder), true);

  // 3. Group add / edit / remove / enable-disable
  const dGroupAdd = cloneNavigationMenus(persisted);
  dGroupAdd[0].sections.push({
    id: createTempNavId('sec'),
    menuId: 'menu-men',
    name: 'New Group',
    slug: '/men/new',
    description: null,
    sortOrder: 1,
    isActive: true,
    isDraft: false,
    items: [],
  });
  assert.equal(hasHeaderNavigationChanges(persisted, dGroupAdd), true);

  const dGroupToggle = cloneNavigationMenus(persisted);
  dGroupToggle[0].sections[0].isActive = false;
  assert.equal(hasHeaderNavigationChanges(persisted, dGroupToggle), true);

  // 4. Item add / edit / remove / enable-disable / reorder
  const dItemReorder = cloneNavigationMenus(persisted);
  dItemReorder[0].sections[0].items.reverse();
  assert.equal(hasHeaderNavigationChanges(persisted, dItemReorder), true);

  const dItemDisable = cloneNavigationMenus(persisted);
  dItemDisable[0].sections[0].items[0].isActive = false;
  assert.equal(hasHeaderNavigationChanges(persisted, dItemDisable), true);

  // 5. Promotional feature edit / remove
  const dFeatRemove = cloneNavigationMenus(persisted);
  dFeatRemove[0].features = [];
  assert.equal(hasHeaderNavigationChanges(persisted, dFeatRemove), true);
});

test('persistHeaderNavigationDraft executes minimal API writes without duplicates and preserves draft on failure', async () => {
  const { cloneNavigationMenus, createTempNavId, hasHeaderNavigationChanges, persistHeaderNavigationDraft } =
    loadHeaderNavigationDraft();

  const persisted = makeSampleMenus();
  const draft = cloneNavigationMenus(persisted);

  // Stage multiple edits on MEN only (WOMEN untouched)
  draft[0].name = 'MEN COLLECTION';
  draft[0].sections[0].items.reverse(); // reorder item-2 before item-1
  draft[0].sections[0].items.push({
    id: createTempNavId('item'),
    sectionId: 'sec-1',
    type: 'CUSTOM_LINK',
    label: 'Vests',
    labelKey: null,
    url: '/men/vests-men',
    categoryId: null,
    productId: null,
    badge: null,
    sortOrder: 2,
    isActive: true,
    isDraft: false,
  });
  draft[0].features[0].title = 'Updated Biker';

  const calls = [];
  const mockApi = {
    updateMenu: async (id, payload) => {
      calls.push({ op: 'updateMenu', id, payload });
      return { id, ...payload };
    },
    createSection: async (menuId, payload) => {
      calls.push({ op: 'createSection', menuId, payload });
      return { id: 'real-sec-new', ...payload };
    },
    updateSection: async (id, payload) => {
      calls.push({ op: 'updateSection', id, payload });
      return { id, ...payload };
    },
    deleteSection: async (id) => {
      calls.push({ op: 'deleteSection', id });
    },
    reorderSections: async (items) => {
      calls.push({ op: 'reorderSections', items });
    },
    createItem: async (sectionId, payload) => {
      calls.push({ op: 'createItem', sectionId, payload });
      return { id: 'real-item-3', ...payload };
    },
    updateItem: async (id, payload) => {
      calls.push({ op: 'updateItem', id, payload });
      return { id, ...payload };
    },
    deleteItem: async (id) => {
      calls.push({ op: 'deleteItem', id });
    },
    reorderItems: async (items) => {
      calls.push({ op: 'reorderItems', items });
    },
    createFeature: async (menuId, payload) => {
      calls.push({ op: 'createFeature', menuId, payload });
      return { id: 'real-feat-new', ...payload };
    },
    updateFeature: async (id, payload) => {
      calls.push({ op: 'updateFeature', id, payload });
      return { id, ...payload };
    },
    deleteFeature: async (id) => {
      calls.push({ op: 'deleteFeature', id });
    },
    reorderFeatures: async (items) => {
      calls.push({ op: 'reorderFeatures', items });
    },
  };

  const result = await persistHeaderNavigationDraft(persisted, draft, mockApi);
  assert.equal(result.operationsExecuted, 4);
  assert.deepEqual(
    calls.map((c) => c.op),
    ['updateMenu', 'createItem', 'reorderItems', 'updateFeature']
  );
  // WOMEN was untouched, so only menu-men updated
  assert.equal(calls.filter((c) => c.op === 'updateMenu').length, 1);
  assert.equal(calls[0].id, 'menu-men');
  // Reorder includes newly created real ID
  assert.deepEqual(calls[2].items, [
    { id: 'item-2', sortOrder: 0 },
    { id: 'item-1', sortOrder: 1 },
    { id: 'real-item-3', sortOrder: 2 },
  ]);

  // Failure preserves draft and dirty state
  const failingApi = {
    ...mockApi,
    updateFeature: async () => {
      throw new Error('Backend validation failed');
    },
  };
  await assert.rejects(() => persistHeaderNavigationDraft(persisted, draft, failingApi), /Backend validation failed/);
  assert.equal(hasHeaderNavigationChanges(persisted, draft), true);
  assert.equal(draft[0].name, 'MEN COLLECTION');
});

test('NavigationManagement exposes Save Changes, Discard Changes, status indicators, and tab/beforeunload guards', () => {
  const pageSrc = fs.readFileSync(path.join(root, 'src/pages/navigation/NavigationManagement.tsx'), 'utf8');
  for (const marker of [
    'All changes saved',
    'Unsaved changes',
    'Saving...',
    'Save failed',
    'Save Changes',
    'Discard Changes',
    'beforeunload',
    'hasHeaderNavigationChanges',
    'persistHeaderNavigationDraft',
  ]) {
    assert.ok(pageSrc.includes(marker), `Missing Header Navigation draft/save marker: ${marker}`);
  }
});

test('syncNavigationSnapshot & FooterNavigationEditor prevent false dirty state across load, refetch, menu selection, and tab switches', () => {
  const {
    cloneNavigationMenus,
    hasHeaderNavigationChanges,
    syncNavigationSnapshot,
  } = loadHeaderNavigationDraft();

  // 1. Initial load is clean (listMenus returns shallow menus, then menuDetail hydrates sections)
  const shallowMenus = makeSampleMenus().map((m) => ({ ...m, sections: [], features: [] }));
  let state = syncNavigationSnapshot({ persisted: [], draft: [] }, { menus: shallowMenus });
  assert.equal(hasHeaderNavigationChanges(state.persisted, state.draft), false);

  const detailedMen = makeSampleMenus()[0];
  state = syncNavigationSnapshot(state, { menuDetail: detailedMen });
  assert.equal(hasHeaderNavigationChanges(state.persisted, state.draft), false);

  // 2 & 3. Refetching shallow menus after menuDetail arrived must NOT wipe draft sections or trigger false dirty!
  state = syncNavigationSnapshot(state, { menus: shallowMenus });
  assert.equal(hasHeaderNavigationChanges(state.persisted, state.draft), false);
  assert.equal(state.draft[0].sections.length, 1);

  // 4. Selecting another menu (e.g. WOMEN detail arrives) does not mark dirty
  const detailedWomen = makeSampleMenus()[1];
  state = syncNavigationSnapshot(state, { menuDetail: detailedWomen });
  assert.equal(hasHeaderNavigationChanges(state.persisted, state.draft), false);

  // 5. Equivalent normalized API data (undefined vs null, extra keys, different key order) does not create false dirty state
  const equivalentPersisted = [
    {
      ...detailedMen,
      description: '  Mens leatherwear  ',
      slug: undefined,
      payload: {
        bottomCta: { url: '/men', label: 'Shop Men', enabled: true },
        footerIdentity: { departmentLabel: 'Men', brand: 'AuraAdorn' },
        href: '/men',
      },
    },
  ];
  const equivalentDraft = [
    {
      ...cloneNavigationMenus([detailedMen])[0],
      description: 'Mens leatherwear',
      slug: null,
      payload: {
        href: '/men',
        footerIdentity: { brand: 'AuraAdorn', departmentLabel: 'Men' },
        bottomCta: { enabled: true, label: 'Shop Men', url: '/men' },
      },
    },
  ];
  assert.equal(hasHeaderNavigationChanges(equivalentPersisted, equivalentDraft), false);

  // 6. Clean Header -> Footer and Footer -> Header switch verification in source
  const pageSrc = fs.readFileSync(path.join(root, 'src/pages/navigation/NavigationManagement.tsx'), 'utf8');
  const footerSrc = fs.readFileSync(path.join(root, 'src/components/navigation/FooterNavigationEditor.tsx'), 'utf8');
  assert.ok(pageSrc.includes('syncNavigationSnapshot(prev, { menus })'));
  assert.ok(pageSrc.includes('syncNavigationSnapshot(prev, { menuDetail })'));
  assert.ok(pageSrc.includes("if ((activeTab === 'footer' && isFooterDirty) || (activeTab === 'header' && isHeaderDirty))"));
  assert.ok(pageSrc.includes("if (activeTab === 'footer') {\n            setIsFooterDirty(false);"));
  // Footer normalizes infoLinks before comparing so extra backend properties don't trigger false dirty
  assert.ok(footerSrc.includes('const baseInfoLinks = (baseInfoCol?.links || DEFAULT_INFORMATION_LINKS).map'));
  assert.ok(footerSrc.includes('const currentInfoLinks = infoLinks.map'));
});

test('FooterNavigationEditor per-link save tracks savingNavItemId synchronously, shows Loader2 only on target link, prevents duplicate submits, and handles success/failure', async () => {
  const linkSaveSrc = fs.readFileSync(path.join(root, 'src/lib/footerLinkSave.ts'), 'utf8');
  const transpiled = ts.transpileModule(linkSaveSrc, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;
  const linkMod = { exports: {} };
  const fn = new vm.Script(`(function(exports, module) { ${transpiled} })`).runInThisContext();
  fn(linkMod.exports, linkMod);
  const { executeFooterLinkSave } = linkMod.exports;

  // 1. Synchronous loading state, duplicate-submit guard, and success cleanup
  let savingId = null;
  const setSavingId = (updater) => {
    savingId = typeof updater === 'function' ? updater(savingId) : updater;
  };
  let resolveApi;
  let apiCalls = 0;
  let successCount = 0;

  const firstPromise = executeFooterLinkSave({
    id: 'link-1',
    label: '  Biker Jackets  ',
    url: '  /men/biker-men  ',
    savingLinkId: savingId,
    setSavingLinkId: setSavingId,
    saveFn: () => {
      apiCalls++;
      return new Promise((resolve) => {
        resolveApi = resolve;
      });
    },
    onSuccess: () => {
      successCount++;
    },
    onError: () => {
      assert.fail('Should not error on success path');
    },
  });

  // Immediately after click, savingId is set synchronously to 'link-1' (unrelated 'link-2' is unaffected)
  assert.equal(savingId, 'link-1');
  assert.equal(savingId === 'link-2', false);

  // Duplicate submit for 'link-1' while in flight is ignored
  const duplicateResult = await executeFooterLinkSave({
    id: 'link-1',
    label: 'Biker Jackets',
    url: '/men/biker-men',
    savingLinkId: savingId,
    setSavingLinkId: setSavingId,
    saveFn: () => {
      apiCalls++;
      return Promise.resolve();
    },
    onSuccess: () => {},
    onError: () => {},
  });
  assert.equal(duplicateResult, false);
  assert.equal(apiCalls, 1);

  resolveApi();
  const okResult = await firstPromise;
  assert.equal(okResult, true);
  assert.equal(savingId, null);
  assert.equal(successCount, 1);

  // 2. Failure clears savingId in finally while keeping edit state intact and reporting error
  let capturedErr = null;
  let editingId = 'link-2';
  const failResult = await executeFooterLinkSave({
    id: 'link-2',
    label: 'Bomber Jackets',
    url: '/men/bomber',
    savingLinkId: savingId,
    setSavingLinkId: setSavingId,
    saveFn: () => Promise.reject(new Error('Network timeout')),
    onSuccess: () => {
      editingId = null;
    },
    onError: (err) => {
      capturedErr = err;
    },
  });

  assert.equal(failResult, false);
  assert.equal(savingId, null);
  assert.equal(editingId, 'link-2'); // stays in edit mode for retry
  assert.match(capturedErr.message, /Network timeout/);

  // 3. FooterNavigationEditor UI wiring verification
  const footerSrc = fs.readFileSync(
    path.join(root, 'src/components/navigation/FooterNavigationEditor.tsx'),
    'utf8'
  );
  assert.ok(footerSrc.includes('const [savingNavItemId, setSavingNavItemId] = useState<string | null>(null);'));
  assert.ok(footerSrc.includes('const isSavingThisLink = savingNavItemId === item.id;'));
  assert.ok(footerSrc.includes('disabled={isSavingThisLink}'));
  assert.ok(footerSrc.includes('<Loader2 className="w-3.5 h-3.5 animate-spin" />'));
  assert.ok(footerSrc.includes('executeFooterLinkSave'));
});
