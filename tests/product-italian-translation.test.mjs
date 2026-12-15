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
      const tsPath = fs.existsSync(`${resolvedBase}.ts`)
        ? `${resolvedBase}.ts`
        : resolvedBase;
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

function makeProduct(overrides = {}) {
  return {
    id: 'prod-1',
    sku: 'LM-BIKER-01',
    slug: 'milano-biker-jacket',
    name: 'Milano Biker Jacket',
    tagline: 'Full-grain sheep nappa',
    description: 'Handcrafted Italian leather jacket.',
    editorialQuote: 'Timeless Milanese tailoring.',
    seoTitle: 'Milano Biker Jacket | AuraAdorn',
    seoDescription: 'Shop handcrafted biker leather jacket.',
    price: 590,
    isPublished: true,
    isFeatured: false,
    isBestseller: false,
    isNewArrival: false,
    leatherType: 'Full-Grain Italian Calfskin',
    hardware: 'Brushed gunmetal YKK zippers',
    lining: 'Cupro twill',
    modelInfo: 'Model is 185cm wearing size 48',
    specifications: ['100% Top-Grain Nappa', 'Hand-finished seams'],
    careInstructions: ['Specialist leather clean only', 'Store on wide wooden hanger'],
    images: [],
    variants: [],
    category: 'biker-men',
    gender: 'men',
    styles: [],
    ...overrides,
  };
}

test('extractProductTranslatableFields excludes non-translatable data and computeProductSourceHashClient detects stale English edits', async () => {
  const {
    extractProductTranslatableFields,
    computeProductSourceHashClient,
    resolveProductTranslationStatus,
  } = loadTsModule('src/lib/productTranslationHelpers.ts');

  const p = makeProduct();
  const extracted = extractProductTranslatableFields(p);
  assert.deepEqual(Object.keys(extracted), [
    'name',
    'tagline',
    'description',
    'editorialQuote',
    'seoTitle',
    'seoDescription',
    'leatherType',
    'hardware',
    'lining',
    'modelInfo',
    'specifications',
    'careInstructions',
  ]);
  assert.deepEqual(extracted.specifications, ['100% Top-Grain Nappa', 'Hand-finished seams']);
  assert.deepEqual(extracted.careInstructions, [
    'Specialist leather clean only',
    'Store on wide wooden hanger',
  ]);
  assert.equal(extracted.sku, undefined);
  assert.equal(extracted.slug, undefined);
  assert.equal(extracted.price, undefined);
  assert.equal(extracted.id, undefined);

  // Untranslated
  assert.equal(resolveProductTranslationStatus(p), 'not_translated');

  // Partial translation (missing Section 5 arrays etc.) -> needs_update even if hash matches
  const hash = await computeProductSourceHashClient(p);
  assert.ok(hash.length === 64);
  const partialTranslatedProduct = makeProduct({
    translationsIt: { name: 'Giacca Biker Milano', description: 'Descrizione IT' },
    itSourceHash: hash,
  });
  assert.equal(resolveProductTranslationStatus(partialTranslatedProduct, hash), 'needs_update');

  // Fully translated & current
  const translatedProduct = makeProduct({
    translationsIt: {
      name: 'Giacca Biker Milano',
      tagline: 'Nappa pieno fiore',
      description: 'Giacca in pelle italiana fatta a mano.',
      editorialQuote: 'Sartoria milanese senza tempo.',
      seoTitle: 'Giacca Biker Milano | AuraAdorn',
      seoDescription: 'Acquista giacca biker in pelle.',
      leatherType: 'Pelle di vitello pieno fiore',
      hardware: 'Cerniere YKK canna di fucile',
      lining: 'Twill di cupro',
      modelInfo: 'Il modello è alto 185cm e indossa taglia 48',
      specifications: ['100% Nappa pieno fiore', 'Cuciture rifinite a mano'],
      careInstructions: ['Pulizia specialistica', 'Conservare su gruccia larga'],
    },
    itSourceHash: hash,
  });
  assert.equal(resolveProductTranslationStatus(translatedProduct, hash), 'translated');

  // English edited -> hash changes -> needs_update
  const editedProduct = { ...translatedProduct, name: 'Milano Biker Jacket v2' };
  const editedHash = await computeProductSourceHashClient(editedProduct);
  assert.notEqual(editedHash, hash);
  assert.equal(resolveProductTranslationStatus(editedProduct, editedHash), 'needs_update');

  // Nested specification array edited -> hash changes -> needs_update
  const editedSpecProduct = {
    ...translatedProduct,
    specifications: ['100% Top-Grain Nappa', 'Hand-waxed seams'],
  };
  const editedSpecHash = await computeProductSourceHashClient(editedSpecProduct);
  assert.notEqual(editedSpecHash, hash);
  assert.equal(resolveProductTranslationStatus(editedSpecProduct, editedSpecHash), 'needs_update');

  // Missing itSourceHash -> needs_update
  assert.equal(
    resolveProductTranslationStatus(makeProduct({ translationsIt: { name: 'X' }, itSourceHash: null })),
    'needs_update'
  );
});

test('generateProductItalianPreview and buildProductTranslationSavePayload enforce backend contract', async () => {
  const {
    generateProductItalianPreview,
    buildProductTranslationSavePayload,
    createInitialProductTranslationDraft,
  } = loadTsModule('src/lib/productTranslationHelpers.ts');

  const p = makeProduct({ editorialQuote: '' });
  const originalJson = JSON.stringify(p);
  const requests = [];

  const preview = await generateProductItalianPreview(p, async (req) => {
    requests.push(req);
    return {
      resourceType: req.resourceType,
      sourceLang: 'en',
      targetLang: 'it',
      provider: 'deepl',
      sourceHash: 'prod-hash-1',
      translatedFields: Object.fromEntries(
        Object.entries(req.fields).map(([k, v]) => [
          k,
          Array.isArray(v) ? v.map((item) => `${item} [IT]`) : `${v} [IT]`,
        ])
      ),
    };
  });

  assert.equal(requests.length, 1);
  assert.equal(requests[0].resourceType, 'product');
  assert.equal(requests[0].fields.editorialQuote, undefined); // empty omitted
  assert.equal(preview.translatedFields.name, 'Milano Biker Jacket [IT]');
  assert.deepEqual(preview.translatedFields.specifications, [
    '100% Top-Grain Nappa [IT]',
    'Hand-finished seams [IT]',
  ]);
  assert.deepEqual(preview.translatedFields.careInstructions, [
    'Specialist leather clean only [IT]',
    'Store on wide wooden hanger [IT]',
  ]);
  assert.equal(preview.translatedFields.hardware, 'Brushed gunmetal YKK zippers [IT]');
  assert.equal(JSON.stringify(p), originalJson); // English intact

  // Manual edit + strict save payload (no overwrite key, no empty fields)
  const draft = {
    ...createInitialProductTranslationDraft(p),
    ...preview.translatedFields,
    name: 'Giacca Milano Modificata',
  };
  const savePayload = buildProductTranslationSavePayload(draft);
  assert.equal(savePayload.name, 'Giacca Milano Modificata');
  assert.deepEqual(savePayload.specifications, [
    '100% Top-Grain Nappa [IT]',
    'Hand-finished seams [IT]',
  ]);
  assert.equal(savePayload.editorialQuote, undefined);
  assert.equal(savePayload.overwrite, undefined);
});

test('selectProductsForBulkTranslation & runBulkProductTranslation handle modes, bounded concurrency, partial failures, and cancellation', async () => {
  const {
    computeProductSourceHashClient,
    selectProductsForBulkTranslation,
    runBulkProductTranslation,
  } = loadTsModule('src/lib/productTranslationHelpers.ts');

  const p1 = makeProduct({ id: 'p1', name: 'Untranslated Jacket' });
  const p2Base = makeProduct({ id: 'p2', name: 'Current Jacket' });
  const p2Hash = await computeProductSourceHashClient(p2Base);
  const p2 = {
    ...p2Base,
    translationsIt: {
      name: 'Giacca Attuale',
      tagline: 'Nappa pieno fiore',
      description: 'Giacca in pelle italiana.',
      editorialQuote: 'Sartoria milanese.',
      seoTitle: 'Giacca Attuale | AuraAdorn',
      seoDescription: 'Acquista giacca in pelle.',
      leatherType: 'Vitello pieno fiore',
      hardware: 'Cerniere YKK',
      lining: 'Twill di cupro',
      modelInfo: 'Modello 185cm taglia 48',
      specifications: ['100% Nappa', 'Cuciture a mano'],
      careInstructions: ['Pulizia specialistica', 'Gruccia larga'],
    },
    itSourceHash: p2Hash,
  };
  const p3 = makeProduct({
    id: 'p3',
    name: 'Stale Jacket',
    translationsIt: { name: 'Vecchia Giacca' },
    itSourceHash: 'stale-hash',
  });

  const all = [p1, p2, p3];
  const hashes = { p1: await computeProductSourceHashClient(p1), p2: p2Hash, p3: await computeProductSourceHashClient(p3) };

  assert.deepEqual(
    selectProductsForBulkTranslation(all, 'missing_only', hashes).map((x) => x.id),
    ['p1']
  );
  assert.deepEqual(
    selectProductsForBulkTranslation(all, 'missing_and_stale', hashes).map((x) => x.id),
    ['p1', 'p3']
  );
  assert.deepEqual(
    selectProductsForBulkTranslation(all, 'all', hashes).map((x) => x.id),
    ['p1', 'p2', 'p3']
  );

  // Bounded concurrency + partial failure preservation
  let active = 0;
  let maxActive = 0;
  const savedIds = [];
  const progressEvents = [];

  const result = await runBulkProductTranslation({
    products: all,
    concurrency: 2,
    generateFn: async (req) => {
      active++;
      maxActive = Math.max(maxActive, active);
      await new Promise((r) => setTimeout(r, 15));
      active--;
      if (req.fields.name === 'Current Jacket') {
        throw new Error('DeepL rate limit');
      }
      return {
        resourceType: 'product',
        sourceLang: 'en',
        targetLang: 'it',
        provider: 'deepl',
        sourceHash: 'h',
        translatedFields: { name: `${req.fields.name} [IT]` },
      };
    },
    saveFn: async (id) => {
      savedIds.push(id);
      return { id };
    },
    onProgress: (prog) => progressEvents.push(prog),
  });

  assert.ok(maxActive <= 2);
  assert.deepEqual(result.succeededIds.sort(), ['p1', 'p3']);
  assert.deepEqual(savedIds.sort(), ['p1', 'p3']);
  assert.equal(result.failures.length, 1);
  assert.equal(result.failures[0].id, 'p2');
  assert.match(result.failures[0].error, /DeepL rate limit/);
  assert.equal(progressEvents[progressEvents.length - 1].processed, 3);

  // Cancellation stops before processing remaining items
  const controller = new AbortController();
  controller.abort();
  const cancelledRes = await runBulkProductTranslation({
    products: all,
    signal: controller.signal,
    generateFn: async () => {
      throw new Error('Should not run when aborted');
    },
    saveFn: async () => ({}),
  });
  assert.equal(cancelledRes.cancelled, true);
  assert.equal(cancelledRes.totalAttempted, 0);
});

test('ProductForm remains untouched while ProductList and translation modals wire status, overwrite ConfirmDialog, and bulk workflow', () => {
  const productFormSrc = fs.readFileSync(path.join(root, 'src/pages/products/ProductForm.tsx'), 'utf8');
  const productListSrc = fs.readFileSync(path.join(root, 'src/pages/products/ProductList.tsx'), 'utf8');
  const singleModalSrc = fs.readFileSync(
    path.join(root, 'src/components/products/ProductItalianTranslationModal.tsx'),
    'utf8'
  );
  const bulkModalSrc = fs.readFileSync(
    path.join(root, 'src/components/products/BulkProductTranslationModal.tsx'),
    'utf8'
  );

  // ProductForm remains untouched (does not embed the new Product/Bulk translation modals)
  assert.equal(productFormSrc.includes('ProductItalianTranslationModal'), false);
  assert.equal(productFormSrc.includes('BulkProductTranslationModal'), false);

  // ProductList has compact status badges & separate modal triggers
  assert.ok(productListSrc.includes('IT: Translated'));
  assert.ok(productListSrc.includes('IT: Needs update'));
  assert.ok(productListSrc.includes('IT: Not translated'));
  assert.ok(productListSrc.includes('Translate to Italian'));
  assert.ok(productListSrc.includes('Translate All Products to Italian'));

  // Neutral overwrite ConfirmDialog & explicit save
  assert.ok(singleModalSrc.includes('Overwrite Existing Italian Translation?'));
  assert.ok(singleModalSrc.includes('isDestructive={false}'));
  assert.ok(singleModalSrc.includes('Save Italian Translation'));
  assert.ok(singleModalSrc.includes('Editorial Narrative & Specifications'));
  assert.ok(singleModalSrc.includes('Technical & Craft Specifications'));
  assert.ok(singleModalSrc.includes('Leather Care & Presentation Instructions'));
  assert.ok(bulkModalSrc.includes('Overwrite Existing Product Translations?'));
  assert.ok(bulkModalSrc.includes('isDestructive={false}'));
  assert.ok(bulkModalSrc.includes('Retry Failed'));
});

test('executeProductSaveWithTranslation triggers DeepL only on English text changes, preserves manual IT edits, and handles DeepL failure safely', async () => {
  const { executeProductSaveWithTranslation } = loadTsModule('src/lib/productSaveWithTranslation.ts');
  const { createInitialProductTranslationDraft } = loadTsModule('src/lib/productTranslationHelpers.ts');

  const baseProduct = makeProduct({
    translationsIt: {
      name: 'Giacca Biker Milano',
      tagline: 'Nappa pieno fiore',
      description: 'Descrizione manuale curata.',
      editorialQuote: 'Citazione IT.',
      seoTitle: 'Giacca Biker Milano | AuraAdorn',
      seoDescription: 'Acquista giacca biker.',
      leatherType: 'Pelle di vitello',
      hardware: 'Cerniere YKK',
      lining: 'Twill di cupro',
      modelInfo: 'Modello 185cm taglia 48',
      specifications: ['Nappa 100% [IT]', 'Cuciture a mano [IT]'],
      careInstructions: ['Pulizia specialistica [IT]', 'Gruccia larga [IT]'],
    },
    itSourceHash: 'existing-hash',
  });

  // 1. Non-textual change (price/stock only) -> skips DeepL and saveItalianFn completely
  let previewCount = 0;
  let saveItCount = 0;
  const nonTextResult = await executeProductSaveWithTranslation({
    isEdit: true,
    previousProduct: baseProduct,
    payload: { price: 650 },
    englishSnapshotForHash: baseProduct,
    itDraft: createInitialProductTranslationDraft(baseProduct),
    saveEnglishFn: async () => ({ ...baseProduct, price: 650 }),
    generatePreviewFn: async () => {
      previewCount++;
      throw new Error('Should not call DeepL');
    },
    saveItalianFn: async () => {
      saveItCount++;
      return { id: baseProduct.id, translationsIt: {}, itSourceHash: 'x' };
    },
  });
  assert.equal(previewCount, 0);
  assert.equal(saveItCount, 0);
  assert.equal(nonTextResult.translationSkipped, true);

  // 2. Manual IT edit only (English unchanged) -> saves manual IT without calling DeepL
  const manualDraft = createInitialProductTranslationDraft(baseProduct);
  manualDraft.tagline = 'Pelle nappa modificata a mano';
  let savedManualPayload = null;
  const manualResult = await executeProductSaveWithTranslation({
    isEdit: true,
    previousProduct: baseProduct,
    payload: {},
    englishSnapshotForHash: baseProduct,
    itDraft: manualDraft,
    saveEnglishFn: async () => baseProduct,
    generatePreviewFn: async () => {
      previewCount++;
      throw new Error('Should not call DeepL on IT-only edit');
    },
    saveItalianFn: async (_id, content) => {
      saveItCount++;
      savedManualPayload = content;
      return { id: baseProduct.id, translationsIt: content, itSourceHash: 'h' };
    },
  });
  assert.equal(previewCount, 0);
  assert.equal(saveItCount, 1);
  assert.equal(manualResult.translationSynced, true);
  assert.equal(savedManualPayload.tagline, 'Pelle nappa modificata a mano');

  // 3. English name + specification change -> calls DeepL, updates changed fields, preserves unchanged manual IT description!
  const updatedEnSnapshot = {
    ...baseProduct,
    name: 'Milano Biker Jacket Pro',
    specifications: ['100% Top-Grain Nappa', 'Hand-waxed seams'],
  };
  let savedMergedPayload = null;
  const enChangedResult = await executeProductSaveWithTranslation({
    isEdit: true,
    previousProduct: baseProduct,
    payload: { name: 'Milano Biker Jacket Pro' },
    englishSnapshotForHash: updatedEnSnapshot,
    itDraft: createInitialProductTranslationDraft(baseProduct),
    saveEnglishFn: async () => updatedEnSnapshot,
    generatePreviewFn: async () => {
      previewCount++;
      return {
        resourceType: 'product',
        sourceLang: 'en',
        targetLang: 'it',
        provider: 'deepl',
        sourceHash: 'new-hash',
        translatedFields: {
          name: 'Giacca Biker Milano Pro [IT]',
          description: 'DeepL generic description',
          specifications: ['Nappa 100% [IT]', 'Cuciture cerate a mano [IT]'],
        },
      };
    },
    saveItalianFn: async (_id, content) => {
      savedMergedPayload = content;
      return { id: baseProduct.id, translationsIt: content, itSourceHash: 'new-hash' };
    },
  });
  assert.equal(previewCount, 1);
  assert.equal(enChangedResult.translationSynced, true);
  assert.equal(savedMergedPayload.name, 'Giacca Biker Milano Pro [IT]');
  assert.equal(savedMergedPayload.description, 'Descrizione manuale curata.'); // unchanged EN -> manual IT preserved!
  assert.deepEqual(savedMergedPayload.specifications, [
    'Nappa 100% [IT]',
    'Cuciture cerate a mano [IT]',
  ]);

  // 4. DeepL failure preserves saved English product and reports translationFailed
  const phases = [];
  const failResult = await executeProductSaveWithTranslation({
    isEdit: true,
    previousProduct: baseProduct,
    payload: { name: 'Milano Biker Jacket Pro' },
    englishSnapshotForHash: updatedEnSnapshot,
    itDraft: createInitialProductTranslationDraft(baseProduct),
    saveEnglishFn: async () => updatedEnSnapshot,
    generatePreviewFn: async () => {
      throw new Error('DeepL 503 unavailable');
    },
    saveItalianFn: async () => ({ id: baseProduct.id, translationsIt: {}, itSourceHash: '' }),
    onPhaseChange: (p) => phases.push(p),
  });
  assert.equal(failResult.savedProduct.name, 'Milano Biker Jacket Pro');
  assert.equal(failResult.translationFailed, true);
  assert.match(failResult.translationError, /DeepL 503 unavailable/);
  assert.deepEqual(phases, ['saving_product', 'translating_italian', 'translation_failed']);
});

test('ProductForm removes standalone IT action buttons while preserving editable IT section and retry recovery', () => {
  const productFormSrc = fs.readFileSync(path.join(root, 'src/pages/products/ProductForm.tsx'), 'utf8');
  const sectionSrc = fs.readFileSync(
    path.join(root, 'src/components/products/ProductItalianTranslationSection.tsx'),
    'utf8'
  );

  // Old standalone panel & manual buttons removed from ProductForm
  assert.equal(productFormSrc.includes('ItalianTranslationPanel'), false);
  assert.ok(productFormSrc.includes('ProductItalianTranslationSection'));
  assert.ok(productFormSrc.includes('executeProductSaveWithTranslation'));

  // Section has NO standalone Translate to Italian / Generate IT Draft / Save Italian Translation buttons
  assert.equal(sectionSrc.includes('Generate IT Draft'), false);
  assert.equal(sectionSrc.includes('Save Italian Translation'), false);
  assert.equal(sectionSrc.includes('Save Italian Changes'), false);
  assert.equal(sectionSrc.includes('Translate to Italian'), false);

  // Section preserves editable fields, progress/status indicators, and failure retry
  assert.ok(sectionSrc.includes('Translating Italian...'));
  assert.ok(sectionSrc.includes('Saved successfully'));
  assert.ok(sectionSrc.includes('Italian translation failed'));
  assert.ok(sectionSrc.includes('Retry Italian Translation'));
});

test('Section 5 (Editorial Narrative & Specifications) preserves sparse index alignment and merges partial IT arrays', () => {
  const { buildProductTranslationSavePayload } = loadTsModule('src/lib/productTranslationHelpers.ts');
  const { mergeAutoTranslatedWithManualDraft } = loadTsModule('src/lib/productSaveWithTranslation.ts');

  // Sparse array preserves interior alignment while trimming trailing empty entries
  const payload = buildProductTranslationSavePayload({
    description: 'Descrizione editoriale completa.',
    editorialQuote: 'Citazione del curatore.',
    specifications: ['Spec 1 IT', '', 'Spec 3 IT', ''],
    careInstructions: ['Cura 1 IT', 'Cura 2 IT'],
  });
  assert.equal(payload.description, 'Descrizione editoriale completa.');
  assert.equal(payload.editorialQuote, 'Citazione del curatore.');
  assert.deepEqual(payload.specifications, ['Spec 1 IT', '', 'Spec 3 IT']);
  assert.deepEqual(payload.careInstructions, ['Cura 1 IT', 'Cura 2 IT']);

  // Partial IT array keeps manual entry at idx 0 and fills missing idx 1..2 from DeepL
  const merged = mergeAutoTranslatedWithManualDraft({
    changedEnglishFields: ['name'],
    generatedPreview: {
      name: 'Giacca Bomber IT',
      specifications: ['Auto 1', 'Auto 2', 'Auto 3'],
      careInstructions: ['Cura Auto 1', 'Cura Auto 2'],
    },
    currentDraft: {
      name: 'Vecchio Nome',
      tagline: '',
      description: 'Descrizione manuale',
      editorialQuote: 'Citazione manuale',
      seoTitle: '',
      seoDescription: '',
      leatherType: '',
      hardware: '',
      lining: '',
      modelInfo: '',
      specifications: ['Manuale 1', '', ''],
      careInstructions: ['', ''],
    },
    hadExistingTranslation: true,
  });

  assert.equal(merged.name, 'Giacca Bomber IT');
  assert.equal(merged.description, 'Descrizione manuale');
  assert.equal(merged.editorialQuote, 'Citazione manuale');
  assert.deepEqual(merged.specifications, ['Manuale 1', 'Auto 2', 'Auto 3']);
  assert.deepEqual(merged.careInstructions, ['Cura Auto 1', 'Cura Auto 2']);
});

test('executeProductSaveWithTranslation fills missing Section 5 arrays without overwriting existing IT fields or populated arrays', async () => {
  const { executeProductSaveWithTranslation } = loadTsModule('src/lib/productSaveWithTranslation.ts');
  const { createInitialProductTranslationDraft } = loadTsModule('src/lib/productTranslationHelpers.ts');

  const partialProduct = makeProduct({
    translationsIt: {
      name: 'Giacca Bomber IT',
      tagline: 'Tagline IT',
      description: 'Descrizione manuale esistente.',
      editorialQuote: 'Citazione manuale esistente.',
    },
    itSourceHash: 'matching-hash',
  });

  let savedItPayload = null;
  const fillResult = await executeProductSaveWithTranslation({
    isEdit: true,
    previousProduct: partialProduct,
    payload: {},
    englishSnapshotForHash: partialProduct,
    itDraft: createInitialProductTranslationDraft(partialProduct),
    saveEnglishFn: async () => partialProduct,
    generatePreviewFn: async () => ({
      resourceType: 'product',
      sourceLang: 'en',
      targetLang: 'it',
      provider: 'deepl',
      sourceHash: 'matching-hash',
      translatedFields: {
        name: 'Giacca Bomber DeepL',
        description: 'Descrizione DeepL',
        editorialQuote: 'Citazione DeepL',
        specifications: ['100% Nappa pieno fiore', 'Cuciture rifinite a mano'],
        careInstructions: ['Pulizia specialistica', 'Conservare su gruccia larga'],
      },
    }),
    saveItalianFn: async (_id, content) => {
      savedItPayload = content;
      return { id: partialProduct.id, translationsIt: content, itSourceHash: 'matching-hash' };
    },
  });

  assert.equal(fillResult.translationSynced, true);
  assert.equal(savedItPayload.description, 'Descrizione manuale esistente.');
  assert.equal(savedItPayload.editorialQuote, 'Citazione manuale esistente.');
  assert.deepEqual(savedItPayload.specifications, [
    '100% Nappa pieno fiore',
    'Cuciture rifinite a mano',
  ]);
  assert.deepEqual(savedItPayload.careInstructions, [
    'Pulizia specialistica',
    'Conservare su gruccia larga',
  ]);

  // Empty draft arrays must not overwrite populated DB translation arrays
  const fullProduct = makeProduct({
    translationsIt: {
      name: 'Giacca Bomber IT',
      tagline: 'Tagline IT',
      description: 'Descrizione IT',
      editorialQuote: 'Citazione IT',
      seoTitle: 'SEO IT',
      seoDescription: 'SEO Desc IT',
      leatherType: 'Pelle IT',
      hardware: 'Metallo IT',
      lining: 'Fodera IT',
      modelInfo: 'Modello IT',
      specifications: ['Spec DB 1', 'Spec DB 2'],
      careInstructions: ['Cura DB 1', 'Cura DB 2'],
    },
    itSourceHash: 'matching-hash',
  });

  const emptyArrayDraft = {
    ...createInitialProductTranslationDraft(fullProduct),
    specifications: ['', ''],
    careInstructions: ['', ''],
  };
  let guardedPayload = null;
  await executeProductSaveWithTranslation({
    isEdit: true,
    previousProduct: fullProduct,
    payload: {},
    englishSnapshotForHash: fullProduct,
    itDraft: emptyArrayDraft,
    saveEnglishFn: async () => fullProduct,
    generatePreviewFn: async () => ({
      resourceType: 'product',
      sourceLang: 'en',
      targetLang: 'it',
      provider: 'deepl',
      sourceHash: 'matching-hash',
      translatedFields: {},
    }),
    saveItalianFn: async (_id, content) => {
      guardedPayload = content;
      return { id: fullProduct.id, translationsIt: content, itSourceHash: 'matching-hash' };
    },
  });

  assert.deepEqual(guardedPayload.specifications, ['Spec DB 1', 'Spec DB 2']);
  assert.deepEqual(guardedPayload.careInstructions, ['Cura DB 1', 'Cura DB 2']);
});

test('runBulkProductTranslation preserves manual IT fields & partial arrays when overwrite=false, supports explicit overwrite=true, and surfaces 429 errors', async () => {
  const { runBulkProductTranslation } = loadTsModule('src/lib/productTranslationHelpers.ts');

  const productWithManualIt = makeProduct({
    id: 'bulk-1',
    translationsIt: {
      description: 'Descrizione manuale curata.',
      editorialQuote: 'Citazione manuale del curatore.',
      specifications: ['Spec Manuale 1', ''],
      careInstructions: ['', 'Cura Manuale 2'],
    },
    itSourceHash: 'old-hash',
  });

  // 1. overwrite: false -> preserves manual description, editorialQuote, and populated array indices; fills missing fields
  const savedNonOverwrite = [];
  const resPreserve = await runBulkProductTranslation({
    products: [productWithManualIt],
    overwrite: false,
    generateFn: async () => ({
      resourceType: 'product',
      sourceLang: 'en',
      targetLang: 'it',
      provider: 'deepl',
      sourceHash: 'new-hash',
      translatedFields: {
        name: 'Giacca Biker DeepL',
        tagline: 'Nappa DeepL',
        description: 'Descrizione DeepL sovrascritta',
        editorialQuote: 'Citazione DeepL sovrascritta',
        specifications: ['Spec DeepL 1', 'Spec DeepL 2'],
        careInstructions: ['Cura DeepL 1', 'Cura DeepL 2'],
      },
    }),
    saveFn: async (id, content) => {
      savedNonOverwrite.push({ id, content });
      return { id };
    },
  });

  assert.equal(resPreserve.succeededIds.length, 1);
  assert.equal(savedNonOverwrite[0].content.name, 'Giacca Biker DeepL');
  assert.equal(savedNonOverwrite[0].content.tagline, 'Nappa DeepL');
  assert.equal(savedNonOverwrite[0].content.description, 'Descrizione manuale curata.');
  assert.equal(savedNonOverwrite[0].content.editorialQuote, 'Citazione manuale del curatore.');
  assert.deepEqual(savedNonOverwrite[0].content.specifications, ['Spec Manuale 1', 'Spec DeepL 2']);
  assert.deepEqual(savedNonOverwrite[0].content.careInstructions, ['Cura DeepL 1', 'Cura Manuale 2']);

  // 2. Empty DeepL output never erases existing translations (even when overwrite=true)
  const savedEmptyGuard = [];
  await runBulkProductTranslation({
    products: [productWithManualIt],
    overwrite: true,
    generateFn: async () => ({
      resourceType: 'product',
      sourceLang: 'en',
      targetLang: 'it',
      provider: 'deepl',
      sourceHash: 'new-hash',
      translatedFields: {
        name: 'Giacca Biker Overwrite',
        description: '',
        specifications: [],
        careInstructions: [''],
      },
    }),
    saveFn: async (id, content) => {
      savedEmptyGuard.push({ id, content });
      return { id };
    },
  });

  assert.equal(savedEmptyGuard[0].content.name, 'Giacca Biker Overwrite');
  assert.equal(savedEmptyGuard[0].content.description, 'Descrizione manuale curata.');
  assert.equal(savedEmptyGuard[0].content.editorialQuote, 'Citazione manuale del curatore.');
  assert.deepEqual(savedEmptyGuard[0].content.specifications, ['Spec Manuale 1']);
  assert.deepEqual(savedEmptyGuard[0].content.careInstructions, ['', 'Cura Manuale 2']);

  // 3. Explicit overwrite: true replaces non-empty fields with non-empty DeepL results
  const savedOverwrite = [];
  await runBulkProductTranslation({
    products: [productWithManualIt],
    overwrite: true,
    generateFn: async () => ({
      resourceType: 'product',
      sourceLang: 'en',
      targetLang: 'it',
      provider: 'deepl',
      sourceHash: 'new-hash',
      translatedFields: {
        name: 'Giacca Biker Overwrite',
        description: 'Descrizione DeepL nuova',
        editorialQuote: 'Citazione DeepL nuova',
        specifications: ['Spec DeepL 1', 'Spec DeepL 2'],
        careInstructions: ['Cura DeepL 1', 'Cura DeepL 2'],
      },
    }),
    saveFn: async (id, content) => {
      savedOverwrite.push({ id, content });
      return { id };
    },
  });

  assert.equal(savedOverwrite[0].content.description, 'Descrizione DeepL nuova');
  assert.equal(savedOverwrite[0].content.editorialQuote, 'Citazione DeepL nuova');
  assert.deepEqual(savedOverwrite[0].content.specifications, ['Spec DeepL 1', 'Spec DeepL 2']);
  assert.deepEqual(savedOverwrite[0].content.careInstructions, ['Cura DeepL 1', 'Cura DeepL 2']);

  // 4. 429 rate-limit error is surfaced in failures for retry without counting as success
  const pOk = makeProduct({ id: 'ok-1', name: 'Ok Jacket' });
  const p429 = makeProduct({ id: 'rl-1', name: 'Rate Limited Jacket' });
  const res429 = await runBulkProductTranslation({
    products: [pOk, p429],
    concurrency: 2,
    generateFn: async (req) => {
      if (req.fields.name === 'Rate Limited Jacket') {
        const err = new Error('Request failed with status code 429');
        err.response = {
          status: 429,
          data: { message: 'Translation rate limit exceeded. Please wait a moment and retry failed items.' },
        };
        throw err;
      }
      return {
        resourceType: 'product',
        sourceLang: 'en',
        targetLang: 'it',
        provider: 'deepl',
        sourceHash: 'h',
        translatedFields: { name: 'Giacca Ok' },
      };
    },
    saveFn: async (id) => ({ id }),
  });

  assert.deepEqual(res429.succeededIds, ['ok-1']);
  assert.equal(res429.failures.length, 1);
  assert.equal(res429.failures[0].id, 'rl-1');
  assert.match(res429.failures[0].error, /Translation rate limit exceeded/);
});
