import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

function loadVariantsModule() {
  const filePath = path.resolve('src/lib/variants.ts');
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
  buildVariantSku,
  generateMissingVariants,
  validateProductVariants,
} = loadVariantsModule();

test('1. Partial matrix (Small+Black and Medium+Burgundy) validates without Cartesian combinations', () => {
  const err = validateProductVariants(
    [
      {
        sku: 'JKT-SMALL-BLACK',
        size: 'Small',
        color: 'Black',
        colorHex: '#11100F',
        inStock: true,
        stockQuantity: null,
        priceOverride: null,
      },
      {
        sku: 'JKT-MEDIUM-BURGUNDY',
        size: 'Medium',
        color: 'Burgundy',
        colorHex: '#4A181F',
        inStock: false,
        stockQuantity: null,
        priceOverride: null,
      },
    ],
    ['Small', 'Medium'],
    ['Black', 'Burgundy']
  );

  assert.equal(err, null);
});

test('2. Existing legacy product (48 (EU M) + Obsidian Black) validates without forced regeneration', () => {
  const err = validateProductVariants(
    [
      {
        id: '3df436c0-1907-49f0-9659-882a1372ea5f',
        sku: 'IDAHO-BIKER-STYLE-FASHION-JACKET-48-BLK',
        size: '48 (EU M)',
        color: 'Obsidian Black',
        colorHex: '#11100F',
        inStock: true,
        stockQuantity: null,
        priceOverride: null,
      },
    ],
    ['Small', 'Medium', 'Large'],
    ['Black', 'Burgundy']
  );

  assert.equal(err, null);
});

test('3 & 4 & 7. Newly generated variants default to inStock=false, stockQuantity=null, and preserve existing variants', () => {
  const existing = [
    {
      id: 'var-existing-1',
      sku: 'JKT-CUSTOM-SKU',
      size: 'Small',
      color: 'Black',
      colorHex: '#11100F',
      inStock: true,
      stockQuantity: 7,
      priceOverride: 890,
    },
    {
      id: 'var-existing-2',
      sku: 'JKT-MEDIUM-BLACK',
      size: 'Medium',
      color: 'Black',
      colorHex: '#11100F',
      inStock: false,
      stockQuantity: 0,
      priceOverride: null,
    },
  ];

  const { variants, addedCount } = generateMissingVariants({
    baseSku: 'JKT',
    selectedSizes: ['Small', 'Medium'],
    selectedColors: ['Black', 'Burgundy'],
    existingVariants: existing,
    availableColorsList: [
      { name: 'Black', hex: '#11100F' },
      { name: 'Burgundy', hex: '#4A181F' },
    ],
  });

  assert.equal(addedCount, 2);
  assert.equal(variants.length, 4);

  // Existing variants preserved verbatim
  assert.deepEqual(variants[0], existing[0]);
  assert.deepEqual(variants[1], existing[1]);

  // Newly generated variants default to out of stock and null stockQuantity
  const newlyGenerated = variants.slice(2);
  for (const nv of newlyGenerated) {
    assert.equal(nv.inStock, false);
    assert.equal(nv.stockQuantity, null);
    assert.equal(nv.priceOverride, null);
    assert.equal(nv.id, undefined);
  }
});

test('5. Duplicate size/color variants are rejected', () => {
  const err = validateProductVariants(
    [
      {
        sku: 'JKT-S-BLK-1',
        size: 'Small',
        color: 'Black',
        colorHex: '#11100F',
        inStock: true,
      },
      {
        sku: 'JKT-S-BLK-2',
        size: 'small',
        color: 'BLACK',
        colorHex: '#11100F',
        inStock: false,
      },
    ],
    ['Small'],
    ['Black']
  );

  assert.match(err || '', /Duplicate variant combination/i);
});

test('6. Products with no variants are allowed when allowEmpty=true', () => {
  const err = validateProductVariants([], ['Standard'], ['Black'], { allowEmpty: true });
  assert.equal(err, null);
});

test('8. Generated SKUs are guaranteed unique', () => {
  const used = new Set(['JKT-SMALL-BLACK']);
  const sku2 = buildVariantSku('JKT', 'Small', 'Black', used);
  const sku3 = buildVariantSku('JKT', 'Small', 'Black', used);
  assert.equal(sku2, 'JKT-SMALL-BLACK-2');
  assert.equal(sku3, 'JKT-SMALL-BLACK-3');
});
