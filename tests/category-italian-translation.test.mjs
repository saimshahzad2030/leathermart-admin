import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = process.cwd();

function loadTsModule(relPath) {
  const filePath = path.resolve(root, relPath);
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
    let resolvedBase = null;
    if (specifier.startsWith('.')) {
      resolvedBase = path.resolve(path.dirname(filePath), specifier);
    } else if (specifier.startsWith('@/')) {
      resolvedBase = path.resolve(root, 'src', specifier.slice(2));
    }
    if (resolvedBase) {
      const tsPath = fs.existsSync(`${resolvedBase}.ts`) ? `${resolvedBase}.ts` : resolvedBase;
      if (fs.existsSync(tsPath) && fs.statSync(tsPath).isFile()) {
        return loadTsModule(path.relative(root, tsPath));
      }
    }
    return {};
  };
  const fn = new Function('exports', 'require', 'module', transpiled);
  fn(mod.exports, localRequire, mod);
  return mod.exports;
}

function makeCategory(overrides = {}) {
  return {
    id: 'cat-1',
    slug: 'aviator-shearling',
    name: 'Aviator & Shearling',
    subtitle: 'Whole-pelt Spanish Merino shearling',
    description: 'Hand-selected shearling outerwear engineered for cold climates.',
    heroImage: 'https://cdn.example.com/aviator.jpg',
    itemCount: 8,
    featuredOrder: 1,
    highlightSpecs: ['Spanish Merino'],
    seoTitle: 'Aviator & Shearling Jackets | AuraAdorn',
    seoDescription: 'Explore luxury shearling aviator jackets.',
    isPublished: true,
    ...overrides,
  };
}

test('extractCategoryTranslatableFields excludes non-translatable metadata and resolves unverified/missing/stale/translated statuses accurately', async () => {
  const {
    extractCategoryTranslatableFields,
    computeCategorySourceHashClient,
    resolveCategoryTranslationStatus,
  } = loadTsModule('src/lib/categoryTranslationHelpers.ts');

  const c = makeCategory();
  const extracted = extractCategoryTranslatableFields(c);
  assert.deepEqual(Object.keys(extracted), [
    'name',
    'subtitle',
    'description',
    'seoTitle',
    'seoDescription',
  ]);
  assert.equal(extracted.slug, undefined);
  assert.equal(extracted.id, undefined);
  assert.equal(extracted.heroImage, undefined);
  assert.equal(extracted.featuredOrder, undefined);
  assert.equal(extracted.isPublished, undefined);

  // When translationsIt is omitted by API -> unverified (never falsely 'translated')
  assert.equal(resolveCategoryTranslationStatus(c), 'unverified');

  // Explicit null/empty -> not_translated
  assert.equal(resolveCategoryTranslationStatus({ ...c, translationsIt: null }), 'not_translated');
  assert.equal(resolveCategoryTranslationStatus({ ...c, translationsIt: {} }), 'not_translated');

  const hash = await computeCategorySourceHashClient(c);
  assert.equal(hash.length, 64);

  // Partial translation even with matching hash -> needs_update
  assert.equal(
    resolveCategoryTranslationStatus(
      { ...c, translationsIt: { name: 'Aviatore & Shearling' }, itSourceHash: hash },
      hash
    ),
    'needs_update'
  );

  // Full translation with matching hash -> translated
  const fullCat = {
    ...c,
    translationsIt: {
      name: 'Aviatore & Shearling',
      subtitle: 'Montone merino spagnolo',
      description: 'Capi in montone selezionati a mano.',
      seoTitle: 'Giacche Aviatore | AuraAdorn',
      seoDescription: 'Scopri le giacche aviatore in montone.',
    },
    itSourceHash: hash,
  };
  assert.equal(resolveCategoryTranslationStatus(fullCat, hash), 'translated');

  // English edited -> hash changes -> needs_update
  const editedHash = await computeCategorySourceHashClient({ ...fullCat, name: 'Aviator Jackets' });
  assert.notEqual(editedHash, hash);
  assert.equal(resolveCategoryTranslationStatus(fullCat, editedHash), 'needs_update');
});

test('generateCategoryItalianPreview & buildCategoryTranslationSavePayload handle optional empty fields cleanly', async () => {
  const {
    generateCategoryItalianPreview,
    buildCategoryTranslationSavePayload,
    createInitialCategoryTranslationDraft,
  } = loadTsModule('src/lib/categoryTranslationHelpers.ts');

  const minimalCat = makeCategory({
    subtitle: '',
    description: '',
    seoTitle: '',
    seoDescription: '',
    translationsIt: { name: 'Aviatore IT' },
  });

  const draft = createInitialCategoryTranslationDraft(minimalCat);
  assert.equal(draft.name, 'Aviatore IT');
  assert.equal(draft.subtitle, '');

  const payload = buildCategoryTranslationSavePayload(draft);
  assert.deepEqual(payload, { name: 'Aviatore IT' });

  let sentFields = null;
  const preview = await generateCategoryItalianPreview(minimalCat, async (req) => {
    assert.equal(req.resourceType, 'category');
    sentFields = req.fields;
    return {
      resourceType: 'category',
      sourceLang: 'en',
      targetLang: 'it',
      provider: 'deepl',
      sourceHash: 'h1',
      translatedFields: { name: 'Aviatore DeepL' },
    };
  });
  assert.deepEqual(sentFields, { name: 'Aviator & Shearling' });
  assert.equal(preview.translatedFields.name, 'Aviatore DeepL');
});

test('runBulkCategoryTranslation handles modes, manual preservation, empty DeepL guard, bounded concurrency, and 429 retry isolation', async () => {
  const {
    computeCategorySourceHashClient,
    selectCategoriesForBulkTranslation,
    runBulkCategoryTranslation,
  } = loadTsModule('src/lib/categoryTranslationHelpers.ts');

  const cMissing = makeCategory({ id: 'c1', name: 'Biker', translationsIt: null });
  const cUnverified = makeCategory({ id: 'c2', name: 'Bomber' }); // translationsIt undefined
  const cPartialBase = makeCategory({
    id: 'c3',
    name: 'Trench',
    translationsIt: {
      description: 'Descrizione manuale curata.',
    },
    itSourceHash: 'old-hash',
  });
  const cDoneBase = makeCategory({ id: 'c4', name: 'Vests' });
  const cDoneHash = await computeCategorySourceHashClient(cDoneBase);
  const cDone = {
    ...cDoneBase,
    translationsIt: {
      name: 'Gilet',
      subtitle: 'Montone merino spagnolo',
      description: 'Capi in montone.',
      seoTitle: 'Gilet | AuraAdorn',
      seoDescription: 'Scopri i gilet.',
    },
    itSourceHash: cDoneHash,
  };

  const all = [cMissing, cUnverified, cPartialBase, cDone];
  const hashes = {
    c1: await computeCategorySourceHashClient(cMissing),
    c2: await computeCategorySourceHashClient(cUnverified),
    c3: await computeCategorySourceHashClient(cPartialBase),
    c4: cDoneHash,
  };

  assert.deepEqual(
    selectCategoriesForBulkTranslation(all, 'missing_only', hashes).map((c) => c.id),
    ['c1', 'c2']
  );
  assert.deepEqual(
    selectCategoriesForBulkTranslation(all, 'missing_and_stale', hashes).map((c) => c.id),
    ['c1', 'c2', 'c3']
  );
  assert.deepEqual(
    selectCategoriesForBulkTranslation(all, 'all', hashes).map((c) => c.id),
    ['c1', 'c2', 'c3', 'c4']
  );

  // Partial failure + manual description preservation + empty DeepL guard + bounded concurrency
  let active = 0;
  let maxActive = 0;
  const saved = [];
  const progress = [];

  const result = await runBulkCategoryTranslation({
    categories: [cMissing, cUnverified, cPartialBase],
    concurrency: 2,
    overwrite: false,
    generateFn: async (req) => {
      active++;
      maxActive = Math.max(maxActive, active);
      await new Promise((r) => setTimeout(r, 10));
      active--;
      if (req.fields.name === 'Bomber') {
        const err = new Error('Request failed with status code 429');
        err.response = {
          status: 429,
          data: { message: 'Translation rate limit exceeded. Please wait a moment and retry failed items.' },
        };
        throw err;
      }
      return {
        resourceType: 'category',
        sourceLang: 'en',
        targetLang: 'it',
        provider: 'deepl',
        sourceHash: 'h',
        translatedFields: {
          name: `${req.fields.name} [IT]`,
          subtitle: 'Sottotitolo IT',
          description: '', // empty DeepL must not erase cPartialBase's manual description
          seoTitle: 'SEO IT',
          seoDescription: 'SEO Desc IT',
        },
      };
    },
    saveFn: async (id, content) => {
      saved.push({ id, content });
      return { id, translationsIt: content, itSourceHash: 'h' };
    },
    onProgress: (p) => progress.push(p),
  });

  assert.ok(maxActive <= 2);
  assert.deepEqual(result.succeededIds.sort(), ['c1', 'c3']);
  assert.equal(result.failures.length, 1);
  assert.equal(result.failures[0].id, 'c2');
  assert.match(result.failures[0].error, /Translation rate limit exceeded/);
  assert.equal(progress[progress.length - 1].processed, 3);

  const savedC3 = saved.find((s) => s.id === 'c3');
  assert.equal(savedC3.content.name, 'Trench [IT]');
  assert.equal(savedC3.content.description, 'Descrizione manuale curata.');
});

test('CategoriesList removes per-row translation action & create/edit IT fields while preserving status, bulk button, and auto-translate on save', () => {
  const listSrc = fs.readFileSync(path.join(root, 'src/pages/categories/CategoriesList.tsx'), 'utf8');
  const bulkSrc = fs.readFileSync(
    path.join(root, 'src/components/categories/BulkCategoryTranslationModal.tsx'),
    'utf8'
  );

  // Per-row translation action and modal removed from CategoriesList
  assert.equal(listSrc.includes('CategoryItalianTranslationModal'), false);
  assert.equal(listSrc.includes('setTranslateCategoryTarget'), false);
  assert.equal(listSrc.includes('Translate ${cat.name} to Italian'), false);

  // Category create/edit modal no longer renders ItalianTranslationPanel
  const catModalStart = listSrc.indexOf('editingCategory ? `Edit Category:');
  const colModalStart = listSrc.indexOf('{/* Collection Modal');
  const catModalSlice = listSrc.slice(catModalStart, colModalStart);
  assert.equal(catModalSlice.includes('ItalianTranslationPanel'), false);

  // Status indicator, Translate All Categories, auto-translate save, and retry recovery preserved
  assert.ok(listSrc.includes('Translate All Categories'));
  assert.ok(listSrc.includes('BulkCategoryTranslationModal'));
  assert.ok(listSrc.includes('resolveCategoryTranslationStatus'));
  assert.ok(listSrc.includes('executeCategorySaveWithTranslation'));
  assert.ok(listSrc.includes('Retry Italian Translation'));

  assert.ok(bulkSrc.includes('Overwrite Existing Category Translations?'));
  assert.ok(bulkSrc.includes('Retry Failed'));
});

test('executeCategorySaveWithTranslation translates on create & changed source, skips unchanged updates, preserves existing IT, and handles DeepL failures safely', async () => {
  const { executeCategorySaveWithTranslation } = loadTsModule('src/lib/categorySaveWithTranslation.ts');

  // 1. Create category -> uses persisted category ID to translate & save IT
  let savedItId = null;
  let savedItContent = null;
  const createRes = await executeCategorySaveWithTranslation({
    isEdit: false,
    previousCategory: null,
    payload: { name: 'Shearling', slug: 'shearling' },
    englishSnapshotForHash: {
      name: 'Shearling',
      subtitle: 'Merino wool',
      description: 'Warm winter coats.',
      seoTitle: '',
      seoDescription: '',
    },
    saveEnglishFn: async (p) => makeCategory({ id: 'new-cat-99', ...p }),
    generatePreviewFn: async (req) => {
      assert.equal(req.resourceType, 'category');
      return {
        resourceType: 'category',
        sourceLang: 'en',
        targetLang: 'it',
        provider: 'deepl',
        sourceHash: 'h-new',
        translatedFields: {
          name: 'Montone',
          subtitle: 'Lana merino',
          description: 'Cappotti invernali caldi.',
        },
      };
    },
    saveItalianFn: async (id, content) => {
      savedItId = id;
      savedItContent = content;
      return { id, translationsIt: content, itSourceHash: 'h-new' };
    },
  });

  assert.equal(createRes.translationSynced, true);
  assert.equal(createRes.translationFailed, false);
  assert.equal(savedItId, 'new-cat-99');
  assert.deepEqual(savedItContent, {
    name: 'Montone',
    subtitle: 'Lana merino',
    description: 'Cappotti invernali caldi.',
  });

  // 2. Update unchanged source fields (e.g. featuredOrder only) -> skips DeepL completely
  const existingTranslated = makeCategory({
    id: 'cat-1',
    translationsIt: {
      name: 'Aviatore & Shearling',
      subtitle: 'Montone merino spagnolo',
      description: 'Capi in montone selezionati a mano.',
      seoTitle: 'Giacche Aviatore | AuraAdorn',
      seoDescription: 'Scopri le giacche aviatore in montone.',
    },
    itSourceHash: 'existing-hash',
  });

  let deepLCalled = 0;
  let saveItCalled = 0;
  const skipRes = await executeCategorySaveWithTranslation({
    isEdit: true,
    previousCategory: existingTranslated,
    payload: { featuredOrder: 5 },
    englishSnapshotForHash: existingTranslated,
    saveEnglishFn: async () => ({ ...existingTranslated, featuredOrder: 5 }),
    generatePreviewFn: async () => {
      deepLCalled++;
      throw new Error('Should not call DeepL when source is unchanged');
    },
    saveItalianFn: async () => {
      saveItCalled++;
      return { id: 'cat-1', translationsIt: {}, itSourceHash: 'x' };
    },
  });

  assert.equal(deepLCalled, 0);
  assert.equal(saveItCalled, 0);
  assert.equal(skipRes.translationSkipped, true);

  // 3. Update only `name` -> refreshes `name` via DeepL while preserving existing manual `description` & `subtitle`
  let updatedItPayload = null;
  const partialUpdateRes = await executeCategorySaveWithTranslation({
    isEdit: true,
    previousCategory: existingTranslated,
    payload: { name: 'Aviator Icons' },
    englishSnapshotForHash: { ...existingTranslated, name: 'Aviator Icons' },
    saveEnglishFn: async () => ({ ...existingTranslated, name: 'Aviator Icons' }),
    generatePreviewFn: async () => ({
      resourceType: 'category',
      sourceLang: 'en',
      targetLang: 'it',
      provider: 'deepl',
      sourceHash: 'h-2',
      translatedFields: {
        name: 'Icone Aviatore',
        subtitle: 'Sottotitolo DeepL',
        description: 'Descrizione DeepL',
        seoTitle: 'SEO DeepL',
        seoDescription: 'SEO Desc DeepL',
      },
    }),
    saveItalianFn: async (_id, content) => {
      updatedItPayload = content;
      return { id: 'cat-1', translationsIt: content, itSourceHash: 'h-2' };
    },
  });

  assert.equal(partialUpdateRes.translationSynced, true);
  assert.equal(updatedItPayload.name, 'Icone Aviatore');
  assert.equal(updatedItPayload.description, 'Capi in montone selezionati a mano.');
  assert.equal(updatedItPayload.subtitle, 'Montone merino spagnolo');

  // 4. DeepL failure does NOT roll back saved category and reports failure for retry
  const failRes = await executeCategorySaveWithTranslation({
    isEdit: true,
    previousCategory: existingTranslated,
    payload: { name: 'Aviator Pro' },
    englishSnapshotForHash: { ...existingTranslated, name: 'Aviator Pro' },
    saveEnglishFn: async () => ({ ...existingTranslated, name: 'Aviator Pro' }),
    generatePreviewFn: async () => {
      throw new Error('DeepL 503 unavailable');
    },
    saveItalianFn: async () => {
      throw new Error('Should not save IT');
    },
  });

  assert.equal(failRes.savedCategory.name, 'Aviator Pro');
  assert.equal(failRes.translationFailed, true);
  assert.match(failRes.translationError, /DeepL 503 unavailable/);
});
