import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

function loadProductImagesModule() {
  const filePath = path.resolve('src/lib/productImages.ts');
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

const { normalizeProductImages, normalizeProductImageType } = loadProductImagesModule();

test('1. hover + isHover: true normalizes to detail + isHover: true', () => {
  const result = normalizeProductImages([
    {
      url: 'https://cdn.auraadorn.com/img-2.jpg',
      isPrimary: false,
      isHover: true,
      type: 'hover',
      sortOrder: 2,
    },
  ]);

  assert.equal(result[0].type, 'detail');
  assert.equal(result[0].isHover, true);
});

test('2. hover + isHover: false normalizes to perspective + isHover: false', () => {
  const result = normalizeProductImages([
    {
      url: 'https://cdn.auraadorn.com/img-1.jpg',
      isPrimary: true,
      isHover: false,
      type: 'hover',
      sortOrder: 1,
    },
  ]);

  assert.equal(result[0].type, 'perspective');
  assert.equal(result[0].isHover, false);
});

test('3. Valid image types remain unchanged regardless of isHover', () => {
  for (const validType of ['front', 'back', 'detail', 'editorial', 'perspective']) {
    assert.equal(normalizeProductImageType(validType, true), validType);
    assert.equal(normalizeProductImageType(validType, false), validType);
  }
});

test('4. Unexpected or missing image types receive safe fallback based on isHover', () => {
  assert.equal(normalizeProductImageType('legacy_zoom', true), 'detail');
  assert.equal(normalizeProductImageType('legacy_zoom', false), 'perspective');
  assert.equal(normalizeProductImageType(undefined, true), 'detail');
  assert.equal(normalizeProductImageType('', false), 'perspective');
});

test('5 & 6. Metadata (id, url, alt, sortOrder, isPrimary) is preserved and outgoing payload never contains type: hover', () => {
  const input = [
    {
      id: 'img-1',
      url: 'https://cdn.auraadorn.com/1.jpg',
      alt: 'Front view',
      isPrimary: true,
      isHover: false,
      type: 'perspective',
      sortOrder: 1,
    },
    {
      id: 'img-2',
      url: 'https://cdn.auraadorn.com/2.jpg',
      alt: 'Hover detail',
      isPrimary: false,
      isHover: true,
      type: 'hover',
      sortOrder: 2,
    },
    {
      id: 'img-3',
      url: 'https://cdn.auraadorn.com/3.jpg',
      alt: 'Stitching',
      isPrimary: false,
      isHover: false,
      type: 'detail',
      sortOrder: 3,
    },
  ];

  const payloadImages = normalizeProductImages(input);
  assert.equal(payloadImages.some((img) => img.type === 'hover'), false);
  assert.deepEqual(payloadImages[1], {
    id: 'img-2',
    url: 'https://cdn.auraadorn.com/2.jpg',
    alt: 'Hover detail',
    isPrimary: false,
    isHover: true,
    type: 'detail',
    sortOrder: 2,
  });
  assert.deepEqual(payloadImages[0], input[0]);
  assert.deepEqual(payloadImages[2], input[2]);
});
