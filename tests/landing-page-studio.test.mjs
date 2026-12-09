import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

test('LandingPageStudio.tsx includes visual preview, publish confirmation, and EN/IT tabs', () => {
  const src = fs.readFileSync(path.join(root, 'src/pages/cms/LandingPageStudio.tsx'), 'utf8');
  assert.ok(src.includes('Publish Landing Section'));
  assert.ok(src.includes('setPublishTarget(sec)'));
  assert.ok(src.includes('Raw JSON Payload'));
  assert.ok(src.includes('English (Canonical)'));
  assert.ok(src.includes('Italiano'));
});
