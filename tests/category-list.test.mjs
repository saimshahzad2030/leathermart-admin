import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

function loadTsFile(relPath, mocks = {}) {
  const filePath = path.resolve(relPath);
  const source = fs.readFileSync(filePath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;

  const mod = { exports: {} };
  const customRequire = (id) => {
    if (mocks[id]) return mocks[id];
    if (id === './api/categories') return loadTsFile('src/lib/api/categories.ts', mocks);
    throw new Error(`Unexpected require in test: ${id}`);
  };
  const fn = new vm.Script(`(function(exports, require, module) { ${transpiled} })`).runInThisContext();
  fn(mod.exports, customRequire, mod);
  return mod.exports;
}

const {
  DEFAULT_CATEGORY_QUERY,
  canManageCategories,
  parseCategoryQueryFromSearchParams,
  serializeCategoryQueryToSearchParams,
  getActiveCategoryFilterChips,
} = loadTsFile('src/lib/categoryListUtils.ts');

test('1. parseCategoryQueryFromSearchParams applies defaults and rejects invalid values', () => {
  const empty = parseCategoryQueryFromSearchParams(new URLSearchParams());
  assert.deepEqual(empty, DEFAULT_CATEGORY_QUERY);

  const invalid = parseCategoryQueryFromSearchParams(
    new URLSearchParams('page=0&limit=500&status=bogus&hasProducts=nope&sortBy=hack&sortOrder=sideways')
  );
  assert.deepEqual(invalid, DEFAULT_CATEGORY_QUERY);

  const valid = parseCategoryQueryFromSearchParams(
    new URLSearchParams('page=3&limit=20&search=biker&status=draft&hasProducts=with_products&sortBy=name&sortOrder=desc')
  );
  assert.deepEqual(valid, {
    page: 3,
    limit: 20,
    search: 'biker',
    status: 'draft',
    hasProducts: 'with_products',
    sortBy: 'name',
    sortOrder: 'desc',
  });
});

test('2. serializeCategoryQueryToSearchParams omits defaults and round-trips active filters', () => {
  const defaultParams = serializeCategoryQueryToSearchParams(DEFAULT_CATEGORY_QUERY);
  assert.equal(defaultParams.toString(), '');

  const custom = {
    page: 2,
    limit: 20,
    search: 'bomber',
    status: 'published',
    hasProducts: 'without_products',
    sortBy: 'updatedAt',
    sortOrder: 'desc',
  };
  const serialized = serializeCategoryQueryToSearchParams(custom);
  assert.deepEqual(parseCategoryQueryFromSearchParams(serialized), custom);
});

test('3. getActiveCategoryFilterChips builds chips only for active search and filters', () => {
  assert.deepEqual(getActiveCategoryFilterChips(DEFAULT_CATEGORY_QUERY), []);

  const chips = getActiveCategoryFilterChips({
    ...DEFAULT_CATEGORY_QUERY,
    search: 'coat',
    status: 'draft',
    hasProducts: 'without_products',
  });
  assert.deepEqual(chips, [
    { key: 'search', label: 'Search: "coat"' },
    { key: 'status', label: 'Status: Draft' },
    { key: 'hasProducts', label: 'Without Products' },
  ]);
});

test('4. canManageCategories matches backend RBAC (super_admin and store_manager only)', () => {
  assert.equal(canManageCategories('super_admin'), true);
  assert.equal(canManageCategories('store_manager'), true);
  assert.equal(canManageCategories('content_editor'), false);
  assert.equal(canManageCategories('concierge'), false);
  assert.equal(canManageCategories(null), false);
});

test('5. categoriesApi.listCategoriesPaginated serializes query params and normalizes backend pagination', async () => {
  const calls = [];
  const categoriesMod = loadTsFile('src/lib/api/categories.ts', {
    './client': {
      apiClient: {
        get: async (url, config) => {
          calls.push({ url, config });
          return {
            data: {
              success: true,
              data: [{ id: 'cat-1', slug: 'biker', name: 'Biker', highlightSpecs: [], itemCount: 5 }],
              pagination: {
                currentPage: 2,
                limit: 10,
                totalCount: 15,
                totalPages: 2,
                hasNextPage: false,
                hasPrevPage: true,
              },
            },
          };
        },
      },
    },
  });

  const paged = await categoriesMod.categoriesApi.listCategoriesPaginated({
    page: 2,
    limit: 10,
    search: 'biker',
    status: 'published',
    hasProducts: 'with_products',
    sortBy: 'name',
    sortOrder: 'desc',
  });

  assert.equal(
    calls[0].url,
    '/admin/categories?page=2&limit=10&search=biker&status=published&hasProducts=with_products&sortBy=name&sortOrder=desc'
  );
  assert.equal(paged.data.length, 1);
  assert.deepEqual(paged.pagination, {
    currentPage: 2,
    limit: 10,
    totalCount: 15,
    totalPages: 2,
    hasNextPage: false,
    hasPrevPage: true,
  });

  // Backward-compatible listCategories() still returns Category[] and requests limit: 100
  const flat = await categoriesMod.categoriesApi.listCategories();
  assert.equal(flat.length, 1);
  assert.equal(calls[1].url, '/admin/categories');
  assert.deepEqual(calls[1].config, { params: { limit: 100 } });
});
