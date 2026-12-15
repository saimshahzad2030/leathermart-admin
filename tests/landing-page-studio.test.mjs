import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

const root = path.resolve(import.meta.dirname, '..');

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
  const dir = path.dirname(relPath);
  const localRequire = (specifier) => {
    if (specifier.startsWith('./') || specifier.startsWith('../')) {
      const targetRel = path.join(dir, `${specifier}.ts`).replace(/\\/g, '/');
      return loadTsModule(targetRel);
    }
    if (specifier.startsWith('@/')) {
      const targetRel = path.join('src', `${specifier.slice(2)}.ts`).replace(/\\/g, '/');
      if (fs.existsSync(path.join(root, targetRel))) {
        return loadTsModule(targetRel);
      }
    }
    return {};
  };
  const fn = new vm.Script(`(function(exports, module, require) { ${transpiled} })`).runInThisContext();
  fn(mod.exports, mod, localRequire);
  return mod.exports;
}

function loadLandingPageHelpers() {
  return loadTsModule('src/lib/landingPageHelpers.ts');
}

function loadTrustSectionConfig() {
  const filePath = path.join(root, 'src/lib/trustSectionConfig.ts');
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

function loadCraftsmanshipConfig() {
  const filePath = path.join(root, 'src/lib/craftsmanshipConfig.ts');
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

function loadLeatherDetailConfig() {
  const filePath = path.join(root, 'src/lib/leatherDetailConfig.ts');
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

test('LandingPageStudio.tsx includes visual preview, publish confirmation, and EN/IT tabs', () => {
  const src = fs.readFileSync(path.join(root, 'src/pages/cms/LandingPageStudio.tsx'), 'utf8');
  assert.ok(src.includes('Publish Landing Section'));
  assert.ok(src.includes('setPublishTarget(sec)'));
  assert.ok(src.includes('<LandingSectionPreview'));
  assert.ok(src.includes('English (Canonical)'));
  assert.ok(src.includes('Italiano'));
});

test('LandingPageStudio.tsx renders section-specific editors for editorial_story, craftsmanship, trust_section, and social_editorial', () => {
  const src = fs.readFileSync(path.join(root, 'src/pages/cms/LandingPageStudio.tsx'), 'utf8');
  assert.ok(src.includes("sectionType === 'editorial_story'"));
  assert.ok(src.includes("sectionType === 'craftsmanship'"));
  assert.ok(src.includes("sectionType === 'trust_section'"));
  assert.ok(src.includes("sectionType === 'social_editorial'"));
  assert.ok(src.includes('CraftsmanshipDesigner'));
  assert.ok(src.includes('Content & Pillars'));
  assert.ok(src.includes('Trust Perks'));
});

test('LandingPageStudio.tsx maps 422 fieldErrors to inline sectionKey and title inputs', () => {
  const src = fs.readFileSync(path.join(root, 'src/pages/cms/LandingPageStudio.tsx'), 'utf8');
  assert.ok(src.includes('parseApiError'));
  assert.ok(src.includes("getFieldError(fieldErrors, 'sectionKey')"));
  assert.ok(src.includes("getFieldError(fieldErrors, 'title')"));
  assert.ok(src.includes('aria-invalid={Boolean(getFieldError(fieldErrors'));
});

test('LandingPageStudio.tsx excludes already-created section types from Add Section', () => {
  const src = fs.readFileSync(path.join(root, 'src/pages/cms/LandingPageStudio.tsx'), 'utf8');
  assert.ok(src.includes('availableSectionTypes'));
  assert.ok(src.includes('All available section types have been added.'));
});

test('LandingPageStudio.tsx uses branded ConfirmDialog instead of window.confirm for unsaved changes', () => {
  const src = fs.readFileSync(path.join(root, 'src/pages/cms/LandingPageStudio.tsx'), 'utf8');
  assert.equal(src.includes('window.confirm'), false);
  assert.ok(src.includes('Discard unsaved changes?'));
  assert.ok(src.includes('Keep Editing'));
  assert.ok(src.includes('Discard Changes'));
});

test('CraftsmanshipDesigner.tsx exposes all Craftsmanship fields including ctaLabel, ctaHref, pillar reordering, and preview pillars', () => {
  const src = fs.readFileSync(path.join(root, 'src/pages/cms/LandingPageStudio.tsx'), 'utf8');
  const designerSrc = fs.readFileSync(path.join(root, 'src/components/cms/CraftsmanshipDesigner.tsx'), 'utf8');
  assert.ok(src.includes('<CraftsmanshipDesigner'));

  assert.ok(designerSrc.includes("setField('heading'"));
  assert.ok(designerSrc.includes("setField('eyebrow'"));
  assert.ok(designerSrc.includes("setField('body'"));
  assert.ok(designerSrc.includes("setField('ctaLabel'"));
  assert.ok(designerSrc.includes("setField('ctaHref'"));
  assert.ok(designerSrc.includes('Move pillar up'));
  assert.ok(designerSrc.includes('Move pillar down'));
  assert.ok(designerSrc.includes('updateLocalizedPillar'));
  assert.ok(src.includes('activePreviewContent?.pillars') || src.includes('<LandingSectionPreview'));
  assert.ok(src.includes('Draft differs from live'));
});

test('landingPageHelpers preserves all Craftsmanship fields, >2 array items, order, record identity, and draft/published state', () => {
  const {
    initializeSectionEditorState,
    moveArrayItem,
    updateLocalizedPillar,
    mergeDraftContent,
  } = loadLandingPageHelpers();

  const fourPillars = [
    { title: 'Architectural Patterning', description: '32-piece precision pattern' },
    { title: 'Full-Grain Hides', description: 'Ethically sourced nappa' },
    { title: 'Hand-Finished Seams', description: 'Double-needle stitching' },
    { title: 'Bespoke Hardware', description: 'Solid brushed brass' },
  ];

  const detail = {
    id: 'sec-craft-1',
    sectionKey: 'craftsmanship',
    sectionType: 'craftsmanship',
    title: 'Craftsmanship',
    sortOrder: 3,
    isVisible: true,
    isPublished: true,
    version: 4,
    publishedAt: '2026-12-10T10:38:52.570Z',
    updatedAt: '2026-12-10T10:40:00.000Z',
    createdAt: '2026-12-09T10:00:00.000Z',
    translationStatus: { hasIt: true, isItStale: false },
    draftContent: {
      eyebrow: 'THE ATELIER',
      heading: 'Handcrafted by Master Leather Artisans (Draft)',
      body: 'Every garment is individually cut and stitched.',
      ctaLabel: 'Explore Our Craft',
      ctaHref: '/our-craft',
      pillars: fourPillars,
      customExtraFlag: 'preserve-me',
    },
    publishedContent: {
      eyebrow: 'THE ATELIER',
      heading: 'Handcrafted by Master Leather Artisans',
      body: 'Every garment is individually cut and stitched.',
      ctaLabel: 'Explore Our Craft',
      ctaHref: '/our-craft',
      pillars: fourPillars.slice(0, 3),
    },
    draftTranslationsIt: {
      heading: 'Realizzato a mano da maestri artigiani',
      pillars: [{ title: 'Taglio Architettonico', description: 'Modello a 32 pezzi' }],
    },
    publishedTranslationsIt: null,
    draftSourceHash: 'hash-draft',
    itSourceHash: 'hash-draft',
  };

  // 1. Correct record selection & all fields + all 4 pillars loaded (no 2-item truncation)
  const state = initializeSectionEditorState(detail);
  assert.equal(state.id, 'sec-craft-1');
  assert.equal(state.sectionKey, 'craftsmanship');
  assert.equal(state.sectionType, 'craftsmanship');
  assert.equal(state.draftEn.eyebrow, 'THE ATELIER');
  assert.equal(state.draftEn.ctaLabel, 'Explore Our Craft');
  assert.equal(state.draftEn.ctaHref, '/our-craft');
  assert.equal(state.draftEn.pillars.length, 4);
  assert.deepEqual(state.draftEn.pillars, fourPillars);

  // 2. Accurate draft/published state representation
  assert.equal(state.isPublished, true);
  assert.equal(state.version, 4);
  assert.equal(state.hasUnpublishedChanges, true);
  assert.equal(state.publishedContent.pillars.length, 3);

  // 3. Reordering preserves count and updates order
  const reordered = moveArrayItem(state.draftEn.pillars, 2, -1);
  assert.equal(reordered.length, 4);
  assert.equal(reordered[1].title, 'Hand-Finished Seams');
  assert.equal(reordered[2].title, 'Full-Grain Hides');

  // 4. Editing & saving preserves unrepresented properties
  const savedPayload = mergeDraftContent(state.draftEn, {
    heading: 'Updated Craftsmanship Heading',
    pillars: reordered,
  });
  assert.equal(savedPayload.ctaLabel, 'Explore Our Craft');
  assert.equal(savedPayload.ctaHref, '/our-craft');
  assert.equal(savedPayload.customExtraFlag, 'preserve-me');
  assert.equal(savedPayload.pillars.length, 4);

  // 5. Localized pillars alignment preserves all 4 canonical slots without truncation
  const updatedItPillars = updateLocalizedPillar(
    state.draftIt.pillars,
    state.draftEn.pillars,
    3,
    { title: 'Ferramenta su Misura', description: 'Ottone spazzolato' }
  );
  assert.equal(updatedItPillars.length, 4);
  assert.equal(updatedItPillars[0].title, 'Taglio Architettonico');
  assert.equal(updatedItPillars[3].title, 'Ferramenta su Misura');
});

test('LeatherDetailDesigner.tsx exposes all leather_detail_showcase fields and removes obsolete backend schema warning', () => {
  const src = fs.readFileSync(path.join(root, 'src/pages/cms/LandingPageStudio.tsx'), 'utf8');
  const designerSrc = fs.readFileSync(path.join(root, 'src/components/cms/LeatherDetailDesigner.tsx'), 'utf8');
  const previewSrc = fs.readFileSync(path.join(root, 'src/components/cms/LeatherDetailPreview.tsx'), 'utf8');
  const landingPreviewSrc = fs.readFileSync(path.join(root, 'src/components/cms/LandingSectionPreview.tsx'), 'utf8');

  assert.ok(src.includes('<LeatherDetailDesigner'));
  assert.ok(src.includes('Content & Anatomy'));
  assert.equal(src.includes('require backend schema extension before CMS editing'), false);
  assert.equal(designerSrc.includes('require backend schema extension before CMS editing'), false);

  assert.ok(designerSrc.includes("setField('heading'"));
  assert.ok(designerSrc.includes("setField('eyebrow'"));
  assert.ok(designerSrc.includes("setField('subheading'"));
  assert.ok(designerSrc.includes("setField('body'"));
  assert.ok(designerSrc.includes("setField('ctaLabel'"));
  assert.ok(designerSrc.includes("setField('ctaHref'"));
  assert.ok(designerSrc.includes("setField('grainImage'"));
  assert.ok(designerSrc.includes("setField('grainImageAlt'"));
  assert.ok(designerSrc.includes("setField('imageEyebrow'"));
  assert.ok(designerSrc.includes("setField('imageTitle'"));
  assert.ok(designerSrc.includes("setField('imageCaption'"));
  assert.ok(designerSrc.includes("setField('specsTitle'"));
  assert.ok(designerSrc.includes("setField('specsDescription'"));
  assert.ok(designerSrc.includes('Add Specification'));
  assert.ok(designerSrc.includes('Add Feature Card'));
  assert.ok(designerSrc.includes('Leather Detail Layout & Visual Controls'));

  assert.ok(landingPreviewSrc.includes('LeatherDetailPreview'));
  assert.ok(previewSrc.includes('normalized.grainImageAlt'));
  assert.ok(previewSrc.includes('max-w-[375px]'));
});

test('landingPageHelpers preserves all leather_detail_showcase fields, arrays, unrepresented fields, and draft/published state', () => {
  const { initializeSectionEditorState, moveArrayItem, mergeDraftContent } = loadLandingPageHelpers();

  const detail = {
    id: 'sec-lds-1',
    sectionKey: 'leather-detail-showcase',
    sectionType: 'leather_detail_showcase',
    title: 'Leather Detail Showcase',
    sortOrder: 4,
    isVisible: true,
    isPublished: true,
    version: 3,
    publishedAt: '2026-12-10T10:57:22.469Z',
    updatedAt: '2026-12-10T10:58:00.000Z',
    createdAt: '2026-12-09T10:00:00.000Z',
    translationStatus: { hasIt: false, isItStale: false },
    draftContent: {
      eyebrow: 'MATERIALITY',
      heading: 'Supple Grain, Architectural Form (Draft)',
      body: 'Drum-dyed for rich, lasting depth.',
      grainImage: 'https://cdn.example.com/grain.jpg',
      grainImageAlt: 'Close-up of full-grain sheep nappa leather',
      ctaLabel: 'View Leather Guide',
      ctaHref: '/shop',
      specs: [
        { label: 'Hide Selection', value: 'Full-Grain' },
        { label: 'Dye Compliance', value: 'AZO-Free' },
        { label: 'Craftsmanship', value: 'Hand-Skived' },
        { label: 'Interior Lining', value: 'Bemberg Cupro' },
      ],
    },
    publishedContent: {
      eyebrow: 'MATERIALITY',
      heading: 'Supple Grain, Architectural Form',
      body: 'Drum-dyed for rich, lasting depth.',
      ctaLabel: 'View Leather Guide',
      ctaHref: '/shop',
    },
    draftTranslationsIt: null,
    publishedTranslationsIt: null,
    draftSourceHash: 'hash-lds',
    itSourceHash: null,
  };

  const state = initializeSectionEditorState(detail);
  assert.equal(state.id, 'sec-lds-1');
  assert.equal(state.sectionKey, 'leather-detail-showcase');
  assert.equal(state.sectionType, 'leather_detail_showcase');
  assert.equal(state.isPublished, true);
  assert.equal(state.hasUnpublishedChanges, true);
  assert.equal(state.draftEn.grainImage, 'https://cdn.example.com/grain.jpg');
  assert.equal(state.draftEn.grainImageAlt, 'Close-up of full-grain sheep nappa leather');
  assert.equal(state.draftEn.specs.length, 4);
  assert.equal(state.publishedContent.heading, 'Supple Grain, Architectural Form');

  // Reordering and saving preserves array count, order, and all supported/unrepresented fields
  const reorderedSpecs = moveArrayItem(state.draftEn.specs, 3, -1);
  const saved = mergeDraftContent(state.draftEn, {
    eyebrow: 'MATERIALITY UPDATED',
    heading: 'Architectural Grain',
    body: 'Updated body copy.',
    grainImage: 'https://cdn.example.com/grain-v2.jpg',
    grainImageAlt: 'Updated macro grain alt text',
    ctaLabel: 'Explore Hides',
    ctaHref: '/our-craft',
    specs: reorderedSpecs,
  });

  assert.equal(saved.eyebrow, 'MATERIALITY UPDATED');
  assert.equal(saved.heading, 'Architectural Grain');
  assert.equal(saved.body, 'Updated body copy.');
  assert.equal(saved.grainImage, 'https://cdn.example.com/grain-v2.jpg');
  assert.equal(saved.grainImageAlt, 'Updated macro grain alt text');
  assert.equal(saved.ctaLabel, 'Explore Hides');
  assert.equal(saved.ctaHref, '/our-craft');
  assert.equal(saved.specs.length, 4);
  assert.equal(saved.specs[2].label, 'Interior Lining');
});

test('LandingPageStudio.tsx supports trust_section perk reordering, IT alignment, preview, and extended fields when present', () => {
  const src = fs.readFileSync(path.join(root, 'src/pages/cms/LandingPageStudio.tsx'), 'utf8');
  const start = src.indexOf("sectionType === 'trust_section'");
  const end = src.indexOf("sectionType === 'social_editorial'");
  assert.ok(start !== -1 && end > start);
  const block = src.slice(start, end);

  assert.ok(block.includes("setField('heading'"));
  assert.ok(block.includes("setField('eyebrow'"));
  assert.ok(block.includes("setField('perks'"));
  assert.ok(block.includes('Move perk up'));
  assert.ok(block.includes('Move perk down'));
  assert.ok(block.includes('updateLocalizedItem'));
  assert.ok(block.includes('iconName'));
  assert.ok(block.includes('subtext'));
  assert.ok(block.includes('Visual Design & Layout'));
  assert.ok(block.includes('Trust Section Columns'));
  assert.ok(block.includes('Section Alignment'));
  assert.ok(block.includes('Card Alignment'));
  assert.ok(block.includes('Show Card Icons'));
  assert.ok(block.includes('Show Card Footers'));
  assert.ok(block.includes('Show Card Borders'));
  const previewSrc = fs.readFileSync(path.join(root, 'src/components/cms/LandingSectionPreview.tsx'), 'utf8');
  assert.ok(previewSrc.includes('<TrustSectionPreview'));
  assert.ok(src.includes('<LandingSectionPreview'));
});

test('landingPageHelpers preserves all trust_section fields, >3 perks, order, icons, subtext, and draft/published state', () => {
  const {
    initializeSectionEditorState,
    moveArrayItem,
    updateLocalizedItem,
    mergeDraftContent,
  } = loadLandingPageHelpers();

  const fourPerks = [
    { title: 'Express Delivery', description: 'Insured courier', iconName: 'Truck', subtext: '2-4 Days' },
    { title: 'Artisan Craft', description: 'Hand-cut hides', iconName: 'Sparkles', subtext: 'Top-Grain' },
    { title: 'Secure Checkout', description: 'Encrypted payments', iconName: 'ShieldCheck', subtext: 'SSL Protected' },
    { title: 'Easy Returns', description: '30-day policy', iconName: 'RotateCcw', subtext: 'Hassle-Free' },
  ];

  const detail = {
    id: 'sec-trust-1',
    sectionKey: 'trust-section',
    sectionType: 'trust_section',
    title: 'Trust Section',
    sortOrder: 6,
    isVisible: true,
    isPublished: true,
    version: 2,
    publishedAt: '2026-12-10T12:00:00.000Z',
    updatedAt: '2026-12-10T12:30:00.000Z',
    createdAt: '2026-12-09T10:00:00.000Z',
    translationStatus: { hasIt: true, isItStale: false },
    draftContent: {
      eyebrow: 'AURAADORN PROMISE',
      heading: 'The AuraAdorn Standard (Draft)',
      description: 'Craftsmanship backed by service.',
      perks: fourPerks,
    },
    publishedContent: {
      heading: 'The AuraAdorn Standard',
      perks: fourPerks.slice(0, 3),
    },
    draftTranslationsIt: {
      heading: 'Lo Standard AuraAdorn',
      perks: [{ title: 'Consegna Espressa', description: 'Corriere assicurato', subtext: '2-4 Giorni' }],
    },
    publishedTranslationsIt: null,
    draftSourceHash: 'hash-trust',
    itSourceHash: 'hash-trust',
  };

  const state = initializeSectionEditorState(detail);
  assert.equal(state.id, 'sec-trust-1');
  assert.equal(state.isPublished, true);
  assert.equal(state.hasUnpublishedChanges, true);
  assert.equal(state.draftEn.eyebrow, 'AURAADORN PROMISE');
  assert.equal(state.draftEn.description, 'Craftsmanship backed by service.');
  assert.equal(state.draftEn.perks.length, 4);
  assert.equal(state.draftEn.perks[0].iconName, 'Truck');
  assert.equal(state.draftEn.perks[3].subtext, 'Hassle-Free');

  const reordered = moveArrayItem(state.draftEn.perks, 3, -1);
  assert.equal(reordered.length, 4);
  assert.equal(reordered[2].iconName, 'RotateCcw');

  const saved = mergeDraftContent(state.draftEn, {
    heading: 'Updated Standard',
    perks: reordered,
  });
  assert.equal(saved.eyebrow, 'AURAADORN PROMISE');
  assert.equal(saved.description, 'Craftsmanship backed by service.');
  assert.equal(saved.perks[2].subtext, 'Hassle-Free');

  const updatedItPerks = updateLocalizedItem(state.draftIt.perks, state.draftEn.perks, 2, {
    title: 'Checkout Sicuro',
    description: 'Pagamenti crittografati',
  });
  assert.equal(updatedItPerks.length, 4);
  assert.equal(updatedItPerks[0].subtext, '2-4 Giorni');
  assert.equal(updatedItPerks[2].title, 'Checkout Sicuro');
});

test('trustSectionConfig normalizes invalid config safely, preserves legacy content, and persists full payload via backend (no localStorage)', () => {
  const {
    DEFAULT_TRUST_PRESENTATION,
    normalizeTrustPresentation,
    normalizeTrustSectionContent,
    buildTrustSectionBackendPayload,
    buildTrustTranslationItPayload,
    mergeTrustPreviewContent,
  } = loadTrustSectionConfig();
  const { initializeSectionEditorState } = loadLandingPageHelpers();

  // 0. Ensure localStorage is NOT used for Trust Section persistence
  const configSrc = fs.readFileSync(path.join(root, 'src/lib/trustSectionConfig.ts'), 'utf8');
  const studioSrc = fs.readFileSync(path.join(root, 'src/pages/cms/LandingPageStudio.tsx'), 'utf8');
  assert.equal(configSrc.includes('localStorage'), false);
  assert.equal(studioSrc.includes('saveTrustDesignerDraftLocal'), false);
  assert.equal(studioSrc.includes('hydrateTrustDraftContent'), false);

  // 1. Invalid / injected presentation values fall back safely to Storefront defaults
  const sanitized = normalizeTrustPresentation({
    columns: 99,
    sectionAlign: 'justify; background:url(evil)',
    cardSurface: 'arbitrary-css',
    showIcons: 'yes',
    iconSize: 'huge',
  });
  assert.deepEqual(sanitized, DEFAULT_TRUST_PRESENTATION);

  // 2. Existing legacy published content `{ heading, perks }` loads cleanly with safe defaults
  const legacyNormalized = normalizeTrustSectionContent({
    heading: 'The AuraAdorn Standard',
    perks: [
      { title: 'Express Delivery', description: 'Insured courier' },
      { title: 'Secure Checkout', description: 'Encrypted payments' },
    ],
  });
  assert.equal(legacyNormalized.heading, 'The AuraAdorn Standard');
  assert.equal(legacyNormalized.perks.length, 2);
  assert.equal(legacyNormalized.perks[0].iconName, 'ShieldCheck');
  assert.deepEqual(legacyNormalized.presentation, DEFAULT_TRUST_PRESENTATION);

  // 3. Complete backend payload includes eyebrow, description, perk iconName/subtext, and presentation
  const fullDraft = {
    eyebrow: 'AURAADORN PROMISE',
    heading: 'The AuraAdorn Standard',
    description: 'Backed by artisanal service.',
    perks: [
      { id: 'p1', iconName: 'Truck', title: 'Express Delivery', description: '2-4 days', subtext: 'Complimentary' },
      { id: 'p2', iconName: 'Sparkles', title: 'Artisan Craft', description: 'Hand-cut', subtext: 'Top-Grain' },
    ],
    presentation: {
      ...DEFAULT_TRUST_PRESENTATION,
      columns: 2,
      sectionAlign: 'left',
      cardAlign: 'center',
      showIcons: false,
      cardSurface: 'elevated',
    },
  };

  const wirePayload = buildTrustSectionBackendPayload(fullDraft);
  assert.equal(wirePayload.eyebrow, 'AURAADORN PROMISE');
  assert.equal(wirePayload.heading, 'The AuraAdorn Standard');
  assert.equal(wirePayload.description, 'Backed by artisanal service.');
  assert.equal(wirePayload.perks[0].id, 'p1');
  assert.equal(wirePayload.perks[0].iconName, 'Truck');
  assert.equal(wirePayload.perks[0].subtext, 'Complimentary');
  assert.equal(wirePayload.presentation.columns, 2);
  assert.equal(wirePayload.presentation.sectionAlign, 'left');
  assert.equal(wirePayload.presentation.cardAlign, 'center');
  assert.equal(wirePayload.presentation.showIcons, false);
  assert.equal(wirePayload.presentation.cardSurface, 'elevated');

  // 4. Save -> Reload -> Publish round-trip preserves presentation & extended content from backend
  const savedBackendRecord = {
    id: 'sec-trust-backend',
    sectionKey: 'trust-section',
    sectionType: 'trust_section',
    title: 'Trust Section',
    sortOrder: 6,
    isVisible: true,
    isPublished: false,
    version: 4,
    publishedAt: null,
    updatedAt: '2026-12-10T14:50:00.000Z',
    createdAt: '2026-12-09T10:00:00.000Z',
    translationStatus: { hasIt: false, isItStale: false },
    draftContent: wirePayload,
    publishedContent: null,
    draftTranslationsIt: null,
    publishedTranslationsIt: null,
    draftSourceHash: 'hash-v4',
    itSourceHash: null,
  };

  const reloadedState = initializeSectionEditorState(savedBackendRecord);
  const hydrated = normalizeTrustSectionContent(reloadedState.draftEn);
  assert.equal(hydrated.eyebrow, 'AURAADORN PROMISE');
  assert.equal(hydrated.description, 'Backed by artisanal service.');
  assert.equal(hydrated.perks[0].iconName, 'Truck');
  assert.equal(hydrated.perks[0].subtext, 'Complimentary');
  assert.equal(hydrated.presentation.columns, 2);
  assert.equal(hydrated.presentation.showIcons, false);

  const publishedRecord = {
    ...savedBackendRecord,
    isPublished: true,
    publishedContent: savedBackendRecord.draftContent,
    publishedAt: '2026-12-10T14:52:00.000Z',
    version: 5,
  };
  const publishedState = initializeSectionEditorState(publishedRecord);
  assert.equal(publishedState.isPublished, true);
  assert.equal(publishedState.hasUnpublishedChanges, false);
  assert.equal(publishedState.publishedContent.presentation.columns, 2);
  assert.equal(publishedState.publishedContent.perks[1].iconName, 'Sparkles');

  // 5. Italian editing does not overwrite English content or presentation settings
  const draftIt = {
    eyebrow: 'PROMESSA AURAADORN',
    heading: 'Lo Standard AuraAdorn',
    perks: [{ title: 'Consegna Espressa', description: '2-4 giorni', subtext: 'Gratuita' }],
  };
  const itWirePayload = buildTrustTranslationItPayload(draftIt, fullDraft);
  assert.equal(itWirePayload.eyebrow, 'PROMESSA AURAADORN');
  assert.equal(itWirePayload.presentation, undefined);
  assert.equal(itWirePayload.perks.length, 2);
  assert.equal(itWirePayload.perks[0].iconName, undefined);
  assert.equal(itWirePayload.perks[1].title, 'Artisan Craft');

  const itPreview = mergeTrustPreviewContent(fullDraft, draftIt, 'it');
  assert.equal(itPreview.eyebrow, 'PROMESSA AURAADORN');
  assert.equal(itPreview.perks[0].iconName, 'Truck');
  assert.equal(itPreview.presentation.columns, 2);
  assert.equal(fullDraft.eyebrow, 'AURAADORN PROMISE');
  assert.equal(fullDraft.presentation.columns, 2);
});

test('All 7 landing section types have standardized Desktop/Mobile Live Preview and complete backend fields', () => {
  const studioSrc = fs.readFileSync(path.join(root, 'src/pages/cms/LandingPageStudio.tsx'), 'utf8');
  const previewSrc = fs.readFileSync(path.join(root, 'src/components/cms/LandingSectionPreview.tsx'), 'utf8');

  // Every section type is rendered in LandingSectionPreview
  for (const type of [
    'hero',
    'editorial_story',
    'craftsmanship',
    'leather_detail_showcase',
    'signature_banner',
    'trust_section',
    'social_editorial',
  ]) {
    assert.ok(previewSrc.includes(type), `Missing preview for ${type}`);
  }

  // Desktop / Mobile 375px viewport support in both LandingSectionPreview and TrustSectionPreview
  const trustPreviewSrc = fs.readFileSync(path.join(root, 'src/components/cms/TrustSectionPreview.tsx'), 'utf8');
  assert.ok(previewSrc.includes('max-w-[375px]'));
  assert.ok(trustPreviewSrc.includes('max-w-[375px]'));
  assert.ok(previewSrc.includes('Placeholder Image'));

  // Missing backend-supported fields added across hero, signature_banner, social_editorial
  assert.ok(studioSrc.includes("setField('secondaryCtaLabel'"));
  assert.ok(studioSrc.includes("setField('secondaryCtaHref'"));
  assert.ok(studioSrc.includes("setField('backgroundImageAlt'"));
  assert.ok(studioSrc.includes("setField('imageAlt'"));
  assert.ok(studioSrc.includes('Move look up'));
  assert.ok(studioSrc.includes('Move look down'));
  assert.ok(studioSrc.includes('Image Alt Text'));
});

test('mergeLocalizedSectionPreview preserves canonical media/order and does not mutate draftEn', () => {
  const { mergeLocalizedSectionPreview } = loadLandingPageHelpers();

  const draftEn = {
    eyebrow: 'NEW SEASON',
    title: 'Handcrafted Leather',
    backgroundImage: 'https://cdn.example.com/hero.jpg',
    primaryCtaHref: '/shop',
    features: ['Sheep Nappa', 'Hand-Cut', 'Express Courier'],
    looks: [
      { image: 'https://cdn.example.com/l1.jpg', caption: 'Look 1', alt: 'Alt 1' },
      { image: 'https://cdn.example.com/l2.jpg', caption: 'Look 2', alt: 'Alt 2' },
    ],
  };

  const draftIt = {
    eyebrow: 'NUOVA STAGIONE',
    title: 'Pelle Artigianale',
    features: ['Nappa di Pecora', '', 'Corriere Espresso'],
    looks: [{ caption: 'Look Italiano 1' }],
  };

  const merged = mergeLocalizedSectionPreview(draftEn, draftIt, 'it');
  assert.equal(merged.eyebrow, 'NUOVA STAGIONE');
  assert.equal(merged.title, 'Pelle Artigianale');
  assert.equal(merged.backgroundImage, 'https://cdn.example.com/hero.jpg');
  assert.equal(merged.primaryCtaHref, '/shop');
  assert.deepEqual(merged.features, ['Nappa di Pecora', 'Hand-Cut', 'Corriere Espresso']);
  assert.equal(merged.looks.length, 2);
  assert.equal(merged.looks[0].caption, 'Look Italiano 1');
  assert.equal(merged.looks[0].image, 'https://cdn.example.com/l1.jpg');
  assert.equal(merged.looks[1].caption, 'Look 2');

  // Original draftEn remains unmutated
  assert.equal(draftEn.eyebrow, 'NEW SEASON');
  assert.equal(draftEn.title, 'Handcrafted Leather');
});

test('CraftsmanshipDesigner & CraftsmanshipPreview expose all Storefront fields, 14 presentation controls, and Desktop/Mobile preview', () => {
  const studioSrc = fs.readFileSync(path.join(root, 'src/pages/cms/LandingPageStudio.tsx'), 'utf8');
  const designerSrc = fs.readFileSync(path.join(root, 'src/components/cms/CraftsmanshipDesigner.tsx'), 'utf8');
  const previewSrc = fs.readFileSync(path.join(root, 'src/components/cms/CraftsmanshipPreview.tsx'), 'utf8');
  const landingPreviewSrc = fs.readFileSync(path.join(root, 'src/components/cms/LandingSectionPreview.tsx'), 'utf8');

  // LandingSectionPreview delegates craftsmanship to CraftsmanshipPreview
  assert.ok(landingPreviewSrc.includes('CraftsmanshipPreview'));
  assert.ok(previewSrc.includes('max-w-[375px]'));
  assert.ok(previewSrc.includes('data-testid="landing-preview-craftsmanship"'));
  assert.ok(previewSrc.includes('data-testid="craftsmanship-preview-callout"'));
  assert.ok(previewSrc.includes('pres.showNumbers'));
  assert.ok(previewSrc.includes('pres.showDetail'));

  // Studio uses dedicated CraftsmanshipDesigner & Content & Pillars tab
  assert.ok(studioSrc.includes('<CraftsmanshipDesigner'));
  assert.ok(studioSrc.includes('Content & Pillars'));

  // Designer exposes pillar number, detail, calloutHeading, calloutDesc, ctaLabel, ctaHref, and 14 visual controls
  assert.ok(designerSrc.includes('Pillar ${idx + 1} Number'));
  assert.ok(designerSrc.includes('Card Footer / Detail Text'));
  assert.ok(designerSrc.includes("setField('calloutHeading'"));
  assert.ok(designerSrc.includes("setField('calloutDesc'"));
  assert.ok(designerSrc.includes('Craftsmanship Layout & Visual Controls'));
  assert.ok(designerSrc.includes('Craftsmanship Columns'));
  assert.ok(designerSrc.includes('Craftsmanship Card Surface'));
  assert.ok(designerSrc.includes('Show Pillar Numbers'));
  assert.ok(designerSrc.includes('Show Supporting Footer'));
  assert.ok(designerSrc.includes('Show Bottom Editorial Banner'));
});

test('Craftsmanship normalization, invalid presentation sanitization, save -> reload -> publish, and IT isolation', () => {
  const { initializeSectionEditorState, moveArrayItem } = loadLandingPageHelpers();
  const {
    DEFAULT_CRAFTSMANSHIP_PRESENTATION,
    normalizeCraftsmanshipPresentation,
    normalizeCraftsmanshipContent,
    buildCraftsmanshipBackendPayload,
    buildCraftsmanshipTranslationItPayload,
    mergeCraftsmanshipPreviewContent,
  } = loadCraftsmanshipConfig();

  // 1. Legacy compatibility: missing presentation & pillar number/detail
  const legacyNormalized = normalizeCraftsmanshipContent({
    eyebrow: 'HERITAGE',
    heading: 'Built in Milan',
    body: 'Handcrafted.',
    pillars: [{ title: 'Leather', description: 'Full-grain hide' }],
    ctaLabel: 'Explore',
    ctaHref: '/our-craft',
  });
  assert.equal(legacyNormalized.pillars[0].number, '');
  assert.equal(legacyNormalized.pillars[0].detail, '');
  assert.deepEqual(legacyNormalized.presentation, DEFAULT_CRAFTSMANSHIP_PRESENTATION);

  // 2. Invalid presentation values sanitize safely
  const sanitized = normalizeCraftsmanshipPresentation({
    columns: 99,
    sectionAlign: 'justify',
    cardSurface: 'neon',
    showBorders: 'yes',
    showNumbers: false,
    showDetail: 'nope',
    showCallout: false,
    calloutVariant: 'solid',
  });
  assert.equal(sanitized.columns, 4);
  assert.equal(sanitized.sectionAlign, 'left');
  assert.equal(sanitized.cardSurface, 'obsidian');
  assert.equal(sanitized.showBorders, true);
  assert.equal(sanitized.showNumbers, false);
  assert.equal(sanitized.showDetail, true);
  assert.equal(sanitized.showCallout, false);
  assert.equal(sanitized.calloutVariant, 'solid');

  // 3. Reorder pillars and build backend payload without dropping extended fields
  const reordered = moveArrayItem(
    [
      { number: '01', title: 'P1', description: 'D1', detail: 'Det1' },
      { number: '02', title: 'P2', description: 'D2', detail: 'Det2' },
    ],
    0,
    1
  );
  const fullDraft = normalizeCraftsmanshipContent({
    eyebrow: 'ITALIAN ATELIER',
    heading: 'Master Leatherwork',
    body: 'Crafted to last decades.',
    pillars: reordered,
    calloutHeading: 'Every Seam. Built to Age.',
    calloutDesc: 'Discover our workshop.',
    ctaLabel: 'Our Craft',
    ctaHref: '/our-craft',
    presentation: {
      ...DEFAULT_CRAFTSMANSHIP_PRESENTATION,
      columns: 3,
      cardSurface: 'glass',
      showCallout: true,
      calloutVariant: 'solid',
    },
  });

  const wirePayload = buildCraftsmanshipBackendPayload(fullDraft);
  assert.equal(wirePayload.pillars[0].title, 'P2');
  assert.equal(wirePayload.pillars[0].detail, 'Det2');
  assert.equal(wirePayload.calloutHeading, 'Every Seam. Built to Age.');
  assert.equal(wirePayload.calloutDesc, 'Discover our workshop.');
  assert.equal(wirePayload.presentation.columns, 3);
  assert.equal(wirePayload.presentation.cardSurface, 'glass');

  // 4. Reload from backend -> hydrate -> publish preserves all fields
  const savedRecord = {
    id: 'sec-craft-1',
    sectionKey: 'craftsmanship',
    sectionType: 'craftsmanship',
    title: 'Craftsmanship & Heritage',
    sortOrder: 3,
    isVisible: true,
    draftContent: wirePayload,
    publishedContent: null,
    translations: {},
    isPublished: false,
    publishedAt: null,
    version: 2,
  };
  const reloaded = initializeSectionEditorState(savedRecord);
  const hydrated = normalizeCraftsmanshipContent(reloaded.draftEn);
  assert.equal(hydrated.calloutHeading, 'Every Seam. Built to Age.');
  assert.equal(hydrated.pillars[0].number, '02');
  assert.equal(hydrated.pillars[0].detail, 'Det2');
  assert.equal(hydrated.presentation.columns, 3);
  assert.equal(hydrated.presentation.calloutVariant, 'solid');

  // 5. IT translation payload omits presentation/numbers/hrefs and merges cleanly for preview
  const draftIt = {
    heading: 'Maestria Artigiana',
    calloutHeading: 'Ogni Cucitura. Fatta per Durare.',
    pillars: [{ title: 'Pelle Pieno Fiore', detail: 'Pellame Italiano' }],
  };
  const itPayload = buildCraftsmanshipTranslationItPayload(draftIt, fullDraft);
  assert.equal(itPayload.presentation, undefined);
  assert.equal(itPayload.ctaHref, undefined);
  assert.equal(itPayload.pillars[0].number, '02');
  assert.equal(itPayload.pillars[0].detail, 'Pellame Italiano');
  assert.equal(itPayload.pillars[1].title, 'P1');

  const itPreview = mergeCraftsmanshipPreviewContent(fullDraft, draftIt, 'it');
  assert.equal(itPreview.heading, 'Maestria Artigiana');
  assert.equal(itPreview.calloutHeading, 'Ogni Cucitura. Fatta per Durare.');
  assert.equal(itPreview.pillars[0].number, '02');
  assert.equal(itPreview.pillars[0].detail, 'Pellame Italiano');
  assert.equal(itPreview.presentation.columns, 3);
  assert.equal(fullDraft.heading, 'Master Leatherwork');
});

test('LeatherDetailConfig normalizes legacy aliases, sanitizes presentation, preserves save -> reload -> publish, and isolates IT', () => {
  const { initializeSectionEditorState, moveArrayItem } = loadLandingPageHelpers();
  const {
    DEFAULT_LEATHER_DETAIL_PRESENTATION,
    normalizeLeatherDetailPresentation,
    normalizeLeatherDetailContent,
    buildLeatherDetailBackendPayload,
    buildLeatherDetailTranslationItPayload,
    mergeLeatherDetailPreviewContent,
  } = loadLeatherDetailConfig();

  // 1. Legacy alias normalization
  const legacy = normalizeLeatherDetailContent({
    eyebrow: 'MATERIALITY',
    title: 'Legacy Title',
    description: 'Legacy Description',
    image: 'https://cdn.example.com/legacy.jpg',
    anatomyTitle: 'Anatomy',
    anatomyDesc: 'Top grain',
    detailBullets: [{ label: 'Hide', value: 'Sheep Nappa' }],
    cards: [{ title: 'Patina', description: 'Ages richly' }],
  });
  assert.equal(legacy.heading, 'Legacy Title');
  assert.equal(legacy.body, 'Legacy Description');
  assert.equal(legacy.grainImage, 'https://cdn.example.com/legacy.jpg');
  assert.equal(legacy.specsTitle, 'Anatomy');
  assert.equal(legacy.specs[0].label, 'Hide');
  assert.equal(legacy.features[0].title, 'Patina');
  assert.equal(legacy.features[0].iconName, 'Sparkles');
  assert.deepEqual(legacy.presentation, DEFAULT_LEATHER_DETAIL_PRESENTATION);

  // 2. Invalid presentation enum sanitization
  const sanitized = normalizeLeatherDetailPresentation({
    sectionAlign: 'justify',
    layoutDirection: 'image-right',
    featureColumns: 99,
    cardSurface: 'neon',
    showImageOverlay: 'yes',
    showSpecsPanel: false,
  });
  assert.equal(sanitized.sectionAlign, 'center');
  assert.equal(sanitized.layoutDirection, 'image-right');
  assert.equal(sanitized.featureColumns, 'auto');
  assert.equal(sanitized.cardSurface, 'glass');
  assert.equal(sanitized.showImageOverlay, true);
  assert.equal(sanitized.showSpecsPanel, false);

  // 3. Reorder specs & features and serialize full backend payload
  const reorderedSpecs = moveArrayItem(
    [
      { label: 'Hide Selection', value: 'Sheep Nappa' },
      { label: 'Dye Compliance', value: 'AZO-Free' },
    ],
    0,
    1
  );
  const reorderedFeatures = moveArrayItem(
    [
      { title: 'Organic Patina', description: 'Rich finish', iconName: 'Sparkles' },
      { title: 'Featherweight', description: 'Supple drape', iconName: 'Feather' },
    ],
    0,
    1
  );

  const fullDraft = normalizeLeatherDetailContent({
    eyebrow: 'TACTILE EXPERIENCE',
    heading: 'Feel the Difference',
    subheading: 'Small marks make each piece unique.',
    body: 'Full-grain Italian leather.',
    grainImage: 'https://cdn.example.com/grain.jpg',
    grainImageAlt: 'Macro leather grain',
    imageEyebrow: 'AZO-FREE NATURAL LEATHER',
    imageTitle: '100% Top-Grain Sheep Nappa',
    imageCaption: 'MACRO 1:1 CAPTURE',
    specsTitle: 'MATERIAL ANATOMY',
    specsDescription: 'Finest layer of the hide.',
    specs: reorderedSpecs,
    features: reorderedFeatures,
    ctaLabel: 'EXPLORE FINISHED GARMENTS',
    ctaHref: '/shop',
    presentation: {
      ...DEFAULT_LEATHER_DETAIL_PRESENTATION,
      layoutDirection: 'image-right',
      featureColumns: 2,
      cardSurface: 'elevated',
      showBorders: false,
    },
  });

  const wirePayload = buildLeatherDetailBackendPayload(fullDraft);
  assert.equal(wirePayload.specs[0].label, 'Dye Compliance');
  assert.equal(wirePayload.features[0].iconName, 'Feather');
  assert.equal(wirePayload.presentation.layoutDirection, 'image-right');
  assert.equal(wirePayload.presentation.featureColumns, 2);

  // 4. Reload from backend -> hydrate -> publish preserves all fields
  const reloaded = initializeSectionEditorState({
    id: 'sec-lds-2',
    sectionKey: 'leather-detail-showcase',
    sectionType: 'leather_detail_showcase',
    title: 'Leather Detail Showcase',
    sortOrder: 4,
    isVisible: true,
    draftContent: wirePayload,
    publishedContent: null,
    translations: {},
    isPublished: false,
    publishedAt: null,
    version: 4,
  });
  const hydrated = normalizeLeatherDetailContent(reloaded.draftEn);
  assert.equal(hydrated.imageCaption, 'MACRO 1:1 CAPTURE');
  assert.equal(hydrated.specs[1].label, 'Hide Selection');
  assert.equal(hydrated.features[0].title, 'Featherweight');
  assert.equal(hydrated.presentation.cardSurface, 'elevated');

  // 5. Italian editing does not overwrite English canonical content or presentation
  const draftIt = {
    heading: 'Senti la Differenza',
    imageCaption: 'SCATTO MACRO 1:1',
    specs: [{ label: 'Conformità Coloranti' }],
    features: [{ title: 'Leggerezza' }],
  };
  const itPayload = buildLeatherDetailTranslationItPayload(draftIt, fullDraft);
  assert.equal(itPayload.presentation, undefined);
  assert.equal(itPayload.grainImage, undefined);
  assert.equal(itPayload.ctaHref, undefined);
  assert.equal(itPayload.specs[0].label, 'Conformità Coloranti');
  assert.equal(itPayload.specs[0].value, 'AZO-Free');
  assert.equal(itPayload.features[0].iconName, 'Feather');

  const itPreview = mergeLeatherDetailPreviewContent(fullDraft, draftIt, 'it');
  assert.equal(itPreview.heading, 'Senti la Differenza');
  assert.equal(itPreview.imageCaption, 'SCATTO MACRO 1:1');
  assert.equal(itPreview.grainImage, 'https://cdn.example.com/grain.jpg');
  assert.equal(itPreview.presentation.layoutDirection, 'image-right');
  assert.equal(fullDraft.heading, 'Feel the Difference');
});

test('LandingPageStudio table removes standalone Preview eye button, uses cursor-pointer/not-allowed, immediate Edit loading, and accurate Publish actions', () => {
  const src = fs.readFileSync(path.join(root, 'src/pages/cms/LandingPageStudio.tsx'), 'utf8');

  // Preview eye button and standalone preview modal removed from table
  assert.equal(src.includes('title="Preview Draft"'), false);
  assert.equal(src.includes('setPreviewId'), false);

  // Visibility toggle & inline editor live preview preserved
  assert.ok(src.includes('<Eye className="w-3 h-3" />'));
  assert.ok(src.includes('<EyeOff className="w-3 h-3" />'));
  assert.ok(src.includes('<LandingSectionPreview'));

  // Cursor & accessibility UX on table actions
  assert.ok(src.includes('cursor-pointer disabled:cursor-not-allowed'));
  assert.ok(src.includes('focus-visible:ring-2'));

  // Immediate Edit loading feedback & error/retry
  assert.ok(src.includes('loadingEditId'));
  assert.ok(src.includes('data-testid="editor-loading-skeleton"'));
  assert.ok(src.includes('editLoadError'));
  assert.ok(src.includes('if (loadingEditId) return;'));
  assert.ok(src.includes('if (reorderMutation.isPending) return;'));

  // Publication state badges & conditional Publish / Publish Changes actions
  assert.ok(src.includes('resolveSectionPublicationState'));
  assert.ok(src.includes('getPublicationBadgeMeta'));
  assert.ok(src.includes("pubState === 'draft' || pubState === 'unpublished_changes' || pubState === 'publishing'"));
  assert.ok(src.includes("'Publish Changes'"));
});

test('Publication state resolution handles Draft, Published (with key-order/alias/metadata normalization), Unpublished Changes, Publishing, and independent IT staleness', () => {
  const {
    hasMeaningfulDraftChanges,
    resolveSectionPublicationState,
    getPublicationBadgeMeta,
    initializeSectionEditorState,
  } = loadLandingPageHelpers();

  // 1. Draft when no published snapshot exists
  assert.equal(
    resolveSectionPublicationState({ sectionType: 'hero', isPublished: false }),
    'draft'
  );
  assert.equal(getPublicationBadgeMeta('draft').label, 'Draft');

  // 2. Publishing state takes precedence while pending
  assert.equal(
    resolveSectionPublicationState({ sectionType: 'hero', isPublished: false }, { isPublishing: true }),
    'publishing'
  );
  assert.equal(getPublicationBadgeMeta('publishing').label, 'Publishing...');

  // 3. Published when canonical draft matches published regardless of key order, legacy aliases, or metadata
  const publishedSnapshot = {
    eyebrow: 'MATERIALITY',
    title: 'Supple Grain',
    description: 'Drum-dyed hide.',
    image: 'https://cdn.example.com/grain.jpg',
    specs: [{ label: 'Hide', value: 'Sheep Nappa' }],
    updatedAt: '2026-12-10T10:00:00.000Z',
  };
  const reorderedNormalizedDraft = {
    specs: [{ value: 'Sheep Nappa', label: 'Hide' }],
    grainImage: 'https://cdn.example.com/grain.jpg',
    body: 'Drum-dyed hide.',
    heading: 'Supple Grain',
    eyebrow: 'MATERIALITY',
    updatedAt: '2026-12-10T12:00:00.000Z',
  };
  assert.equal(
    hasMeaningfulDraftChanges('leather_detail_showcase', reorderedNormalizedDraft, publishedSnapshot),
    false
  );
  assert.equal(
    resolveSectionPublicationState(
      { sectionType: 'leather_detail_showcase', isPublished: true },
      { detail: { draftContent: reorderedNormalizedDraft, publishedContent: publishedSnapshot } }
    ),
    'published'
  );
  assert.equal(getPublicationBadgeMeta('published').label, 'Published');

  // 4. Unpublished Changes when nested spec, feature, image, or presentation changes
  const modifiedDraft = {
    ...reorderedNormalizedDraft,
    presentation: { layoutDirection: 'image-right' },
  };
  assert.equal(
    hasMeaningfulDraftChanges('leather_detail_showcase', modifiedDraft, publishedSnapshot),
    true
  );
  assert.equal(
    resolveSectionPublicationState(
      { sectionType: 'leather_detail_showcase', isPublished: true },
      { detail: { draftContent: modifiedDraft, publishedContent: publishedSnapshot } }
    ),
    'unpublished_changes'
  );
  assert.equal(getPublicationBadgeMeta('unpublished_changes').label, 'Unpublished Changes');

  // 5. Explicit backend hasUnpublishedChanges metadata is respected and IT staleness stays independent
  assert.equal(
    resolveSectionPublicationState({ sectionType: 'hero', isPublished: true, hasUnpublishedChanges: true }),
    'unpublished_changes'
  );
  const initState = initializeSectionEditorState({
    id: 'sec-it-indep',
    sectionKey: 'hero',
    sectionType: 'hero',
    title: 'Hero',
    sortOrder: 0,
    isVisible: true,
    isPublished: true,
    version: 2,
    publishedAt: '2026-12-10T10:00:00.000Z',
    updatedAt: '2026-12-10T10:00:00.000Z',
    createdAt: '2026-12-10T09:00:00.000Z',
    draftContent: { title: 'Hero' },
    publishedContent: { title: 'Hero' },
    draftTranslationsIt: { title: 'Eroe' },
    publishedTranslationsIt: null,
    draftSourceHash: 'h1',
    itSourceHash: 'h0',
    translationStatus: { hasIt: true, isItStale: true },
  });
  assert.equal(initState.hasUnpublishedChanges, false);
  assert.equal(initState.isItStale, true);
});

test('Publish ConfirmDialog uses neutral primary styling while preserving destructive delete confirmation', () => {
  const studioSrc = fs.readFileSync(path.join(root, 'src/pages/cms/LandingPageStudio.tsx'), 'utf8');
  const dialogSrc = fs.readFileSync(path.join(root, 'src/components/common/ConfirmDialog.tsx'), 'utf8');

  // ConfirmDialog defaults to destructive for delete, supports neutral primary when isDestructive={false}, and wraps long titles
  assert.ok(dialogSrc.includes('isDestructive = true'));
  assert.ok(dialogSrc.includes("variant={isDestructive ? 'danger' : 'primary'}"));
  assert.ok(dialogSrc.includes('bg-surface-hover text-primary border border-theme'));
  assert.ok(dialogSrc.includes('break-words min-w-0'));
  assert.ok(dialogSrc.includes('disabled={isLoading}'));

  // Publish ConfirmDialog explicitly disables destructive styling and guards pending submissions
  const pubIdx = studioSrc.indexOf('title="Publish Landing Section"');
  assert.ok(pubIdx !== -1);
  const pubWindow = studioSrc.slice(Math.max(0, pubIdx - 350), pubIdx + 250);
  assert.ok(pubWindow.includes('isDestructive={false}'));
  assert.ok(pubWindow.includes('!publishMutation.isPending'));
});

test('LandingPageStudio simplifies to single Save Changes, adds Translate All Sections to Italian, and keeps Retry recovery', () => {
  const studioSrc = fs.readFileSync(path.join(root, 'src/pages/cms/LandingPageStudio.tsx'), 'utf8');
  const bulkModalSrc = fs.readFileSync(
    path.join(root, 'src/components/cms/BulkLandingTranslationModal.tsx'),
    'utf8'
  );

  // Manual separate buttons removed; unified Save Changes + Translate All Sections + Retry added
  assert.equal(studioSrc.includes('Generate IT Draft (DeepL)'), false);
  assert.equal(studioSrc.includes('Save English Draft'), false);
  assert.equal(studioSrc.includes('Save Italian Translation'), false);
  assert.ok(studioSrc.includes('Translate All Sections to Italian'));
  assert.ok(studioSrc.includes('Save Changes'));
  assert.ok(studioSrc.includes('Retry Italian Translation'));
  assert.ok(studioSrc.includes('BulkLandingTranslationModal'));
  assert.ok(studioSrc.includes('executeLandingSaveWithTranslation'));

  assert.ok(bulkModalSrc.includes('Overwrite Existing Section Translations?'));
  assert.ok(bulkModalSrc.includes('Retry Failed'));
});

test('executeLandingSaveWithTranslation auto-translates all 7 section types on create/edit, skips unchanged, preserves manual IT, and isolates DeepL failures', async () => {
  const {
    executeLandingSaveWithTranslation,
    selectSectionsForBulkTranslation,
    runBulkLandingTranslation,
  } = loadTsModule('src/lib/landingTranslationSave.ts');

  const sectionTypes = [
    'hero',
    'editorial_story',
    'craftsmanship',
    'leather_detail_showcase',
    'signature_banner',
    'trust_section',
    'social_editorial',
  ];

  // 1. Create each of the 7 section types -> translates & saves IT using persisted section ID
  for (const sType of sectionTypes) {
    let savedItId = null;
    const res = await executeLandingSaveWithTranslation({
      isCreating: true,
      sectionType: sType,
      payloadDraftContent: { heading: `Heading ${sType}`, title: `Title ${sType}` },
      draftIt: {},
      saveSourceFn: async () => ({
        id: `id-${sType}`,
        sectionKey: sType,
        sectionType: sType,
        title: `Title ${sType}`,
        sortOrder: 0,
        isVisible: true,
        isPublished: false,
        version: 1,
        publishedAt: null,
        updatedAt: '2026-12-15T00:00:00Z',
        translationStatus: { hasIt: false, isItStale: false },
        draftContent: { heading: `Heading ${sType}`, title: `Title ${sType}` },
        publishedContent: null,
        draftTranslationsIt: null,
        publishedTranslationsIt: null,
        draftSourceHash: 'h1',
        itSourceHash: null,
        createdAt: '2026-12-15T00:00:00Z',
      }),
      generatePreviewFn: async (req) => {
        assert.equal(req.resourceType, 'landing_section');
        return {
          resourceType: 'landing_section',
          sourceLang: 'en',
          targetLang: 'it',
          provider: 'deepl',
          sourceHash: 'h1',
          translatedFields: { heading: `Titolo ${sType}`, title: `Titolo ${sType}` },
        };
      },
      saveItFn: async (id, content) => {
        savedItId = id;
        return {
          id,
          sectionKey: sType,
          sectionType: sType,
          title: `Title ${sType}`,
          sortOrder: 0,
          isVisible: true,
          isPublished: false,
          version: 1,
          publishedAt: null,
          updatedAt: '2026-12-15T00:00:00Z',
          translationStatus: { hasIt: true, isItStale: false },
          draftContent: { heading: `Heading ${sType}`, title: `Title ${sType}` },
          publishedContent: null,
          draftTranslationsIt: content,
          publishedTranslationsIt: null,
          draftSourceHash: 'h1',
          itSourceHash: 'h1',
          createdAt: '2026-12-15T00:00:00Z',
        };
      },
    });
    assert.equal(savedItId, `id-${sType}`);
    assert.equal(res.translationSynced, true);
    assert.equal(res.translationFailed, false);
  }

  // 2. Unchanged English + current IT -> skips DeepL
  let deepLCalls = 0;
  const skipRes = await executeLandingSaveWithTranslation({
    isCreating: false,
    sectionType: 'hero',
    payloadDraftContent: { title: 'Hero EN' },
    draftIt: { title: 'Eroe IT' },
    initialDraftEn: { title: 'Hero EN' },
    initialDraftIt: { title: 'Eroe IT' },
    wasItStale: false,
    saveSourceFn: async () => ({
      id: 'hero-1',
      sectionKey: 'hero',
      sectionType: 'hero',
      title: 'Hero',
      sortOrder: 0,
      isVisible: true,
      isPublished: true,
      version: 1,
      publishedAt: null,
      updatedAt: '2026-12-15T00:00:00Z',
      translationStatus: { hasIt: true, isItStale: false },
      draftContent: { title: 'Hero EN' },
      publishedContent: null,
      draftTranslationsIt: { title: 'Eroe IT' },
      publishedTranslationsIt: null,
      draftSourceHash: 'h1',
      itSourceHash: 'h1',
      createdAt: '2026-12-15T00:00:00Z',
    }),
    generatePreviewFn: async () => {
      deepLCalls++;
      throw new Error('Should not call DeepL');
    },
    saveItFn: async () => {
      throw new Error('Should not save IT');
    },
  });
  assert.equal(deepLCalls, 0);
  assert.equal(skipRes.translationSkipped, true);

  // 3. DeepL failure preserves saved English section and reports translationFailed
  const failRes = await executeLandingSaveWithTranslation({
    isCreating: false,
    sectionType: 'hero',
    payloadDraftContent: { title: 'Hero Updated' },
    draftIt: { title: 'Eroe IT' },
    initialDraftEn: { title: 'Hero EN' },
    initialDraftIt: { title: 'Eroe IT' },
    saveSourceFn: async () => ({
      id: 'hero-1',
      sectionKey: 'hero',
      sectionType: 'hero',
      title: 'Hero Updated',
      sortOrder: 0,
      isVisible: true,
      isPublished: true,
      version: 1,
      publishedAt: null,
      updatedAt: '2026-12-15T00:00:00Z',
      translationStatus: { hasIt: true, isItStale: true },
      draftContent: { title: 'Hero Updated' },
      publishedContent: null,
      draftTranslationsIt: { title: 'Eroe IT' },
      publishedTranslationsIt: null,
      draftSourceHash: 'h2',
      itSourceHash: 'h1',
      createdAt: '2026-12-15T00:00:00Z',
    }),
    generatePreviewFn: async () => {
      throw new Error('DeepL 503');
    },
    saveItFn: async () => {
      throw new Error('Should not save IT');
    },
  });
  assert.equal(failRes.savedSection.title, 'Hero Updated');
  assert.equal(failRes.translationFailed, true);
  assert.match(failRes.translationError, /DeepL 503/);

  // 4. Bulk selection, manual preservation, and partial failure isolation
  const summaries = [
    { id: 's1', sectionKey: 'hero', sectionType: 'hero', title: 'Hero', sortOrder: 0, isVisible: true, isPublished: true, version: 1, publishedAt: null, updatedAt: '', translationStatus: { hasIt: false, isItStale: false } },
    { id: 's2', sectionKey: 'story', sectionType: 'editorial_story', title: 'Story', sortOrder: 1, isVisible: true, isPublished: true, version: 1, publishedAt: null, updatedAt: '', translationStatus: { hasIt: true, isItStale: true } },
    { id: 's3', sectionKey: 'banner', sectionType: 'signature_banner', title: 'Banner', sortOrder: 2, isVisible: true, isPublished: true, version: 1, publishedAt: null, updatedAt: '', translationStatus: { hasIt: true, isItStale: false } },
  ];
  assert.deepEqual(selectSectionsForBulkTranslation(summaries, 'missing_only').map((s) => s.id), ['s1']);
  assert.deepEqual(selectSectionsForBulkTranslation(summaries, 'missing_and_stale').map((s) => s.id), ['s1', 's2']);
  assert.deepEqual(selectSectionsForBulkTranslation(summaries, 'all').map((s) => s.id), ['s1', 's2', 's3']);

  const savedBulk = [];
  const bulkRes = await runBulkLandingTranslation({
    sections: [summaries[0], summaries[1]],
    concurrency: 2,
    overwrite: false,
    getSectionFn: async (id) => ({
      ...summaries.find((s) => s.id === id),
      draftContent: { title: `EN ${id}`, subtitle: `Sub ${id}` },
      publishedContent: null,
      draftTranslationsIt: id === 's2' ? { title: 'Storia Manuale' } : null,
      publishedTranslationsIt: null,
      draftSourceHash: 'h',
      itSourceHash: null,
      createdAt: '',
    }),
    generateFn: async (req) => {
      if (req.fields.title === 'EN s1') throw new Error('DeepL 429');
      return {
        resourceType: 'landing_section',
        sourceLang: 'en',
        targetLang: 'it',
        provider: 'deepl',
        sourceHash: 'h',
        translatedFields: { title: 'DeepL Title', subtitle: 'Sottotitolo IT' },
      };
    },
    saveItFn: async (id, content) => {
      savedBulk.push({ id, content });
      return { id, draftTranslationsIt: content };
    },
  });
  assert.deepEqual(bulkRes.succeededIds, ['s2']);
  assert.equal(bulkRes.failures.length, 1);
  assert.equal(bulkRes.failures[0].id, 's1');
  assert.equal(savedBulk[0].content.title, 'Storia Manuale');
  assert.equal(savedBulk[0].content.subtitle, 'Sottotitolo IT');
});

test('LandingPageStudio publishMutation updates list & detail caches immediately and uses staleTime 0', () => {
  const studioSrc = fs.readFileSync(path.join(root, 'src/pages/cms/LandingPageStudio.tsx'), 'utf8');

  assert.ok(studioSrc.includes('staleTime: 0'));
  assert.ok(studioSrc.includes("queryClient.setQueryData<LandingSectionSummary[]>(\n          ['admin-landing-sections']"));
  assert.ok(studioSrc.includes('hasUnpublishedChanges: false'));
  assert.ok(studioSrc.includes('if (editingId === published.id)'));
});
