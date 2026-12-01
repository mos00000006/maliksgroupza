import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';

test('V9 purchasing interface has an unambiguous module name and default export', () => {
  const dir = new URL('../app/stock-operations/', import.meta.url);
  const sales = readFileSync(new URL('checker-sales.tsx', dir), 'utf8');
  const match = sales.match(/import PurchasingPlan from ['"]\.\/([^'"]+)['"]/);
  assert.ok(match);
  assert.equal(match[1], 'checker-purchasing-panel');
  const candidates = readdirSync(dir).filter(name => name.replace(/\.(?:mjs|js|mts|ts|jsx|tsx|json)$/, '') === match[1]);
  assert.deepEqual(candidates, ['checker-purchasing-panel.tsx']);
  const panel = readFileSync(new URL(candidates[0], dir), 'utf8');
  assert.match(panel, /export default function PurchasingPlan\(/);
  assert.match(panel, /from ['"]\.\/checker-purchasing\.mjs['"]/);
  assert.ok(existsSync(new URL('checker-purchasing.mjs', dir)));
});
