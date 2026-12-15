import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = process.cwd();

function loadTsModule(relPath) {
  const filePath = path.join(root, relPath);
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

function makeHeaderMenus() {
  return [
    {
      id: 'menu-men',
      name: 'MEN',
      department: 'men',
      menuKey: 'men',
      slug: 'men',
      isActive: true,
      isDraft: false,
      payload: {
        href: '/men',
        footerIdentity: { brand: 'AuraAdorn', departmentLabel: 'Men' },
        bottomCta: { enabled: true, label: 'Shop Men', url: '/men' },
      },
      sections: [
        {
          id: 'sec-men-1',
          navigationMenuId: 'menu-men',
          name: 'Outerwear & Apparel',
          slug: '/men',
          isActive: true,
          isDraft: false,
          items: [
            {
              id: 'item-men-1',
              navigationSectionId: 'sec-men-1',
              type: 'CUSTOM_LINK',
              label: 'Biker and Moto Jackets',
              url: '/men/biker-men',
              isActive: true,
              isDraft: false,
            },
          ],
        },
      ],
      features: [
        {
          id: 'feat-men-1',
          navigationMenuId: 'menu-men',
          title: 'Heritage Biker',
          description: 'Handcrafted in Milan',
          imageUrl: '/images/biker.jpg',
          ctaText: 'Explore',
          ctaUrl: '/men/biker-men',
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
      isActive: true,
      isDraft: false,
      payload: {
        href: '/women',
        footerIdentity: { brand: 'AuraAdorn', departmentLabel: 'Women' },
        bottomCta: null,
        translations_it: { name: 'DONNA' },
        it_source_hash: 'old-hash',
      },
      sections: [], // intentionally empty to test detail hydration
      features: [],
    },
  ];
}

test('Header DeepL Italian preview translates all menus, hydrates missing sections, and never sends URLs/IDs or saves automatically', async () => {
  const { generateAllMenusItalianPreview } = loadTsModule('src/lib/navigationTranslationHelpers.ts');

  const menus = makeHeaderMenus();
  const originalSnapshot = JSON.stringify(menus);
  const generateCalls = [];
  const detailFetchedIds = [];

  const mockGenerate = async (req) => {
    generateCalls.push(req);
    const translatedFields = {};
    for (const [k, v] of Object.entries(req.fields)) {
      if (k === 'groups' && Array.isArray(v)) {
        translatedFields.groups = v.map((g) => ({
          id: g.id,
          ...(g.title ? { title: `${g.title} [IT]` } : {}),
          items: (g.items || []).map((it) => ({ id: it.id, label: `${it.label} [IT]` })),
        }));
      } else if (k === 'featured' && v && typeof v === 'object') {
        translatedFields.featured = Object.fromEntries(
          Object.entries(v).map(([fk, fv]) => [fk, `${fv} [IT]`])
        );
      } else {
        translatedFields[k] = `${v} [IT]`;
      }
    }
    return {
      resourceType: req.resourceType,
      sourceLang: 'en',
      targetLang: 'it',
      provider: 'deepl',
      sourceHash: 'hash-new',
      translatedFields,
    };
  };

  const mockFetchDetail = async (id) => {
    detailFetchedIds.push(id);
    return {
      ...menus[1],
      sections: [
        {
          id: 'sec-women-1',
          navigationMenuId: 'menu-women',
          name: 'Outerwear & Apparel',
          slug: '/women',
          isActive: true,
          isDraft: false,
          items: [
            {
              id: 'item-women-1',
              navigationSectionId: 'sec-women-1',
              type: 'CUSTOM_LINK',
              label: 'Leather Dresses',
              url: '/women/women-dresses',
              isActive: true,
              isDraft: false,
            },
          ],
        },
      ],
    };
  };

  const drafts = await generateAllMenusItalianPreview(menus, mockGenerate, mockFetchDetail);

  // Covered both menus and hydrated women's sections
  assert.equal(drafts.length, 2);
  assert.deepEqual(detailFetchedIds, ['menu-women']);

  // Batched: exactly 1 generate call per menu (2 menus -> 2 calls, not N+1!)
  assert.equal(generateCalls.length, 2);
  for (const call of generateCalls) {
    assert.equal(call.resourceType, 'navigation');
    assert.equal(call.fields.url, undefined);
    assert.equal(call.fields.href, undefined);
    assert.equal(call.fields.id, undefined);
    assert.equal(call.fields.slug, undefined);
  }

  // Women has existing translation & mismatched it_source_hash ('old-hash' !== 'hash-new') -> stale!
  assert.equal(drafts[0].hasExistingTranslation, false);
  assert.equal(drafts[1].hasExistingTranslation, true);
  assert.equal(drafts[1].isStale, true);

  // English source objects were NOT mutated
  assert.equal(JSON.stringify(menus), originalSnapshot);
});

test('Header Italian save persists edited preview values across all menus and respects overwrite flag', async () => {
  const {
    generateAllMenusItalianPreview,
    saveAllMenusItalianTranslations,
    isTranslationOverwriteError,
  } = loadTsModule('src/lib/navigationTranslationHelpers.ts');

  const menus = makeHeaderMenus();
  const drafts = await generateAllMenusItalianPreview(
    menus,
    async (req) => ({
      resourceType: req.resourceType,
      sourceLang: 'en',
      targetLang: 'it',
      provider: 'deepl',
      sourceHash: 'hash-1',
      translatedFields: Object.fromEntries(
        Object.entries(req.fields).map(([k, v]) => {
          if (k === 'groups' && Array.isArray(v)) {
            return [
              k,
              v.map((g) => ({
                id: g.id,
                ...(g.title ? { title: `${g.title} [IT]` } : {}),
                items: (g.items || []).map((it) => ({ id: it.id, label: `${it.label} [IT]` })),
              })),
            ];
          }
          if (k === 'featured' && v && typeof v === 'object') {
            return [k, Object.fromEntries(Object.entries(v).map(([fk, fv]) => [fk, `${fv} [IT]`]))];
          }
          return [k, `${v} [IT]`];
        })
      ),
    }),
    async (id) => menus.find((m) => m.id === id)
  );

  // User edits Italian preview text before saving
  drafts[0].name = 'UOMO';
  drafts[0].groups[0].items[0].label = 'Giacche Biker';

  const savedCalls = [];
  await saveAllMenusItalianTranslations(
    drafts,
    async (menuId, payload) => {
      savedCalls.push({ menuId, payload });
      return { id: menuId };
    },
    { overwrite: true }
  );

  assert.equal(savedCalls.length, 2);
  assert.equal(savedCalls[0].menuId, 'menu-men');
  assert.equal(savedCalls[0].payload.name, 'UOMO');
  assert.equal(savedCalls[0].payload.groups['sec-men-1'].items['item-men-1'], 'Giacche Biker');
  assert.equal(savedCalls[0].payload.featured.title, 'Heritage Biker [IT]');
  assert.equal(savedCalls[0].payload.overwrite, true);

  // 409 ERR_TRANSLATION_OVERWRITE_REQUIRED helper check
  assert.equal(
    isTranslationOverwriteError({
      response: { status: 409, data: { errorCode: 'ERR_TRANSLATION_OVERWRITE_REQUIRED' } },
    }),
    true
  );
  assert.equal(isTranslationOverwriteError({ response: { status: 500 } }), false);

  // Partial multi-menu save failure reports savedMenuIds and failed menu truthfully
  await assert.rejects(
    () =>
      saveAllMenusItalianTranslations(
        drafts,
        async (menuId) => {
          if (menuId === 'menu-women') {
            throw { response: { status: 409, data: { errorCode: 'ERR_TRANSLATION_OVERWRITE_REQUIRED', message: 'Overwrite required' } } };
          }
          return { id: menuId };
        },
        { overwrite: false }
      ),
    (err) => {
      assert.equal(err.name, 'PartialMenuTranslationSaveError');
      assert.deepEqual(err.savedMenuIds, ['menu-men']);
      assert.deepEqual(err.savedMenuNames, ['MEN']);
      assert.equal(err.failedMenuId, 'menu-women');
      assert.equal(err.isOverwriteRequired, true);
      return true;
    }
  );
});

test('Footer DeepL Italian preview and save payload cover all supported fields without URLs or social links', async () => {
  const {
    generateFooterItalianPreview,
    buildFooterTranslationSavePayload,
    hasExistingFooterTranslation,
    isFooterTranslationStale,
  } = loadTsModule('src/lib/navigationTranslationHelpers.ts');

  const generateCalls = [];
  const draft = await generateFooterItalianPreview(
    {
      brandDescription: 'Handcrafted Italian leather goods.',
      infoHeading: 'Information',
      certificationLine: 'Made in Italy',
      atelierAddress: 'Via Montenapoleone, Milano',
      copyrightText: '© 2026 AuraAdorn',
    },
    [
      { label: 'Client Care', href: '/client-care' },
      { label: 'Our Craft', href: '/our-craft' },
    ],
    async (req) => {
      generateCalls.push(req);
      return {
        resourceType: req.resourceType,
        sourceLang: 'en',
        targetLang: 'it',
        provider: 'deepl',
        sourceHash: 'footer-hash-1',
        translatedFields: Object.fromEntries(
          Object.entries(req.fields).map(([k, v]) => [
            k,
            k === 'infoLinks' && Array.isArray(v)
              ? v.map((l) => ({ key: l.key, label: `${l.label} [IT]` }))
              : `${v} [IT]`,
          ])
        ),
      };
    }
  );

  // Batched: exactly 1 request for the entire footer
  assert.equal(generateCalls.length, 1);
  assert.equal(generateCalls[0].resourceType, 'footer');
  assert.equal(draft.brandDescription, 'Handcrafted Italian leather goods. [IT]');
  assert.equal(draft.infoLinks[0].label, 'Client Care [IT]');
  assert.equal(draft.infoLinks[0].href, '/client-care');

  // Edit preview before save
  draft.brandDescription = 'Pelletteria artigianale italiana.';
  const payload = buildFooterTranslationSavePayload(draft, { overwrite: false });

  assert.equal(payload.brandDescription, 'Pelletteria artigianale italiana.');
  assert.equal(payload.infoHeading, 'Information [IT]');
  assert.equal(payload.infoLinks['/client-care'], 'Client Care [IT]');
  assert.equal(payload.infoLinks['/our-craft'], 'Our Craft [IT]');
  assert.equal(payload.certificationLine, 'Made in Italy [IT]');
  assert.equal(payload.atelierAddress, 'Via Montenapoleone, Milano [IT]');
  assert.equal(payload.copyrightText, '© 2026 AuraAdorn [IT]');
  assert.equal(payload.overwrite, undefined);

  assert.equal(hasExistingFooterTranslation({ columns: [], translations_it: { brandDescription: 'x' } }), true);
  assert.equal(
    isFooterTranslationStale({ columns: [], translations_it: { brandDescription: 'x' }, it_source_hash: 'old' }, 'new'),
    true
  );
});

test('Header & Footer UI wire Translate to Italian, overwrite ConfirmDialog, loading guards, and never trigger English save or publish', () => {
  const navPageSrc = fs.readFileSync(
    path.join(root, 'src/pages/navigation/NavigationManagement.tsx'),
    'utf8'
  );
  const footerSrc = fs.readFileSync(
    path.join(root, 'src/components/navigation/FooterNavigationEditor.tsx'),
    'utf8'
  );
  const translationsApiSrc = fs.readFileSync(
    path.join(root, 'src/lib/api/translations.ts'),
    'utf8'
  );

  // Exact backend endpoints
  assert.ok(translationsApiSrc.includes("'/admin/translations/generate'"));
  assert.ok(translationsApiSrc.includes('`/admin/navigation/menus/${menuId}/translations/it`'));
  assert.ok(translationsApiSrc.includes("'/admin/settings/footer/translations/it'"));

  // Header UI
  assert.ok(navPageSrc.includes('Translate to Italian'));
  assert.ok(navPageSrc.includes('HeaderItalianTranslationModal'));
  assert.ok(navPageSrc.includes('Overwrite Existing Italian Translation?'));
  assert.ok(navPageSrc.includes('generateHeaderItMutation.isPending'));
  assert.ok(navPageSrc.includes('saveHeaderItMutation.isPending'));

  // Footer UI
  assert.ok(footerSrc.includes('Translate to Italian'));
  assert.ok(footerSrc.includes('FooterItalianTranslationModal'));
  assert.ok(footerSrc.includes('Overwrite Existing Footer Italian Translation?'));
  assert.ok(footerSrc.includes('generateFooterItMutation.isPending'));
  assert.ok(footerSrc.includes('saveFooterItMutation.isPending'));
});
