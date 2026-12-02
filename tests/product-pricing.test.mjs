import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

function loadProductPricingModule() {
  const filePath = path.resolve('src/lib/productPricing.ts');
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

const { validateRegionalPricingErrors } = loadProductPricingModule();

test('1. Valid PKR sale price (integer and decimal) is accepted', () => {
  assert.deepEqual(
    validateRegionalPricingErrors({
      priceGlobal: 520,
      pricePK: 145000,
      salePricePK: 120000,
    }),
    {}
  );

  assert.deepEqual(
    validateRegionalPricingErrors({
      priceGlobal: 520,
      pricePK: '145000.50',
      salePricePK: '119999.25',
    }),
    {}
  );
});

test('2. PKR sale price equal to regular price is rejected', () => {
  const errs = validateRegionalPricingErrors({
    priceGlobal: 520,
    pricePK: 145000,
    salePricePK: 145000,
  });
  assert.match(errs.salePricePK || '', /strictly lower/i);
});

test('3. PKR sale price greater than regular price is rejected', () => {
  const errs = validateRegionalPricingErrors({
    priceGlobal: 520,
    pricePK: 145000,
    salePricePK: 160000,
  });
  assert.match(errs.salePricePK || '', /strictly lower/i);
});

test('4. Zero PKR sale price and sale price without regular PKR price are rejected', () => {
  const zeroErrs = validateRegionalPricingErrors({
    priceGlobal: 520,
    pricePK: 145000,
    salePricePK: '0',
  });
  assert.match(zeroErrs.salePricePK || '', /greater than zero/i);

  const missingRegErrs = validateRegionalPricingErrors({
    priceGlobal: 520,
    pricePK: '',
    salePricePK: 120000,
  });
  assert.match(missingRegErrs.salePricePK || '', /regular Pakistan price/i);
});

test('5. Blank PKR sale price is accepted', () => {
  assert.deepEqual(
    validateRegionalPricingErrors({
      priceGlobal: 520,
      pricePK: 145000,
      salePricePK: '',
    }),
    {}
  );
});

test('6. Existing EUR validation remains unchanged', () => {
  const errs = validateRegionalPricingErrors({
    priceGlobal: 0,
    salePriceGlobal: 100,
    priceIT: -5,
  });
  assert.match(errs.priceGlobal || '', /greater than zero/i);
  assert.match(errs.salePriceGlobal || '', /strictly lower/i);
  assert.match(errs.priceIT || '', /non-negative/i);
});
