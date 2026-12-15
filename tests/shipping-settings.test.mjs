import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

function loadShippingSettingsModule() {
  const filePath = path.resolve('src/lib/shippingSettings.ts');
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

const {
  canEditShippingSettings,
  parsePkrShippingFromSettings,
  validateShippingInputs,
  buildShippingPayload,
} = loadShippingSettingsModule();

test('1. Unconfigured PKR shipping loads as empty strings without inventing defaults', () => {
  const parsed = parsePkrShippingFromSettings({
    freeShippingThreshold: 250,
    standardShippingCost: 15,
    countries: [{ code: 'IT', name: 'Italy', rate: 0, days: '1–2 business days' }],
  });

  assert.equal(parsed.freeShippingThresholdPkr, '');
  assert.equal(parsed.standardShippingCostPkr, '');
});

test('2. Saved shipping.pkr and top-level aliases load accurately on reopen', () => {
  const fromNested = parsePkrShippingFromSettings({
    freeShippingThreshold: 250,
    standardShippingCost: 15,
    pkr: { freeShippingThreshold: 120000, standardShippingCost: 1800 },
    countries: [],
  });
  assert.deepEqual(fromNested, {
    freeShippingThresholdPkr: '120000',
    standardShippingCostPkr: '1800',
  });

  const fromAliases = parsePkrShippingFromSettings({
    freeShippingThreshold: 250,
    standardShippingCost: 15,
    freeShippingThresholdPkr: 95000,
    standardShippingCostPkr: 1500,
    countries: [],
  });
  assert.deepEqual(fromAliases, {
    freeShippingThresholdPkr: '95000',
    standardShippingCostPkr: '1500',
  });
});

test('3. Saving PKR shipping preserves existing EUR settings and countries', () => {
  const eurCountries = [
    { code: 'IT', name: 'Italy', rate: 0, days: '1–2 business days' },
    { code: 'DE', name: 'Germany', rate: 15, days: '2–3 business days' },
  ];

  const payload = buildShippingPayload({
    freeShippingThreshold: 250,
    standardShippingCost: 15,
    countries: eurCountries,
    freeShippingThresholdPkr: '120000',
    standardShippingCostPkr: '1800',
  });

  assert.equal(payload.freeShippingThreshold, 250);
  assert.equal(payload.standardShippingCost, 15);
  assert.deepEqual(payload.countries, eurCountries);
  assert.deepEqual(payload.pkr, {
    freeShippingThreshold: 120000,
    standardShippingCost: 1800,
  });
});

test('4. Rejects partial PKR inputs and negative monetary values', () => {
  const partialErrs = validateShippingInputs({
    freeShippingThreshold: 250,
    standardShippingCost: 15,
    freeShippingThresholdPkr: '120000',
    standardShippingCostPkr: '',
  });
  assert.ok(partialErrs['shipping.pkr.standardShippingCost']);

  const negativeErrs = validateShippingInputs({
    freeShippingThreshold: -10,
    standardShippingCost: 15,
    freeShippingThresholdPkr: '120000',
    standardShippingCostPkr: '-500',
  });
  assert.ok(negativeErrs['shipping.freeShippingThreshold']);
  assert.ok(negativeErrs['shipping.pkr.standardShippingCost']);
});

test('5. EUR-only settings save cleanly when PKR fields are left blank', () => {
  const errs = validateShippingInputs({
    freeShippingThreshold: 250,
    standardShippingCost: 15,
    freeShippingThresholdPkr: '',
    standardShippingCostPkr: '',
  });
  assert.deepEqual(errs, {});

  const payload = buildShippingPayload({
    freeShippingThreshold: 250,
    standardShippingCost: 15,
    countries: [{ code: 'IT', name: 'Italy', rate: 0, days: '1–2 business days' }],
    freeShippingThresholdPkr: '',
    standardShippingCostPkr: '',
  });
  assert.equal(payload.pkr, undefined);
  assert.equal(payload.freeShippingThreshold, 250);
  assert.equal(payload.standardShippingCost, 15);
});

test('6. Role-based permissions allow super_admin/store_manager and restrict view-only roles', () => {
  assert.equal(canEditShippingSettings('super_admin'), true);
  assert.equal(canEditShippingSettings('store_manager'), true);
  assert.equal(canEditShippingSettings('content_editor'), false);
  assert.equal(canEditShippingSettings('concierge'), false);
  assert.equal(canEditShippingSettings(null), false);
});

test('7. Zero (0) PKR shipping cost and threshold are preserved as valid explicit values', () => {
  const parsed = parsePkrShippingFromSettings({
    freeShippingThreshold: 250,
    standardShippingCost: 15,
    pkr: { freeShippingThreshold: 0, standardShippingCost: 0 },
    countries: [],
  });
  assert.deepEqual(parsed, {
    freeShippingThresholdPkr: '0',
    standardShippingCostPkr: '0',
  });

  const errs = validateShippingInputs({
    freeShippingThreshold: 0,
    standardShippingCost: 0,
    freeShippingThresholdPkr: '0',
    standardShippingCostPkr: '0',
  });
  assert.deepEqual(errs, {});

  const payload = buildShippingPayload({
    freeShippingThreshold: 0,
    standardShippingCost: 0,
    countries: [],
    freeShippingThresholdPkr: '0',
    standardShippingCostPkr: '0',
  });
  assert.deepEqual(payload.pkr, { freeShippingThreshold: 0, standardShippingCost: 0 });
});

test('8. SettingsPage removes duplicate Footer, Announcement Bar, Regional Shipping, and Search Suggestion Chips while preserving PlatformBrandingTab and FooterNavigationEditor', () => {
  const settingsSrc = fs.readFileSync(
    path.resolve('src/pages/settings/SettingsPage.tsx'),
    'utf8'
  );
  const footerTabPath = path.resolve('src/pages/settings/components/FooterSettingsTab.tsx');
  const footerEditorSrc = fs.readFileSync(
    path.resolve('src/components/navigation/FooterNavigationEditor.tsx'),
    'utf8'
  );

  assert.equal(fs.existsSync(footerTabPath), false);
  assert.equal(settingsSrc.includes('FooterSettingsTab'), false);
  assert.equal(settingsSrc.includes('Footer & Navigation'), false);
  assert.equal(settingsSrc.includes("activeTab === 'footer'"), false);
  assert.equal(settingsSrc.includes('Announcement Bar'), false);
  assert.equal(settingsSrc.includes("activeTab === 'announcement'"), false);
  assert.equal(settingsSrc.includes('Regional Shipping'), false);
  assert.equal(settingsSrc.includes("activeTab === 'shipping'"), false);
  assert.equal(settingsSrc.includes('Search Suggestion Chips'), false);
  assert.equal(settingsSrc.includes('Storefront Search Chips'), false);
  assert.equal(settingsSrc.includes('updateSearchKeywords'), false);

  assert.ok(settingsSrc.includes('PlatformBrandingTab'));
  assert.ok(footerEditorSrc.includes('Footer Brand Description'));
});
