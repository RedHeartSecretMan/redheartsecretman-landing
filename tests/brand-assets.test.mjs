import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const favicon = readFileSync(new URL('../favicon.svg', import.meta.url), 'utf8');
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const readmeZh = readFileSync(new URL('../README.zh-CN.md', import.meta.url), 'utf8');
const workflow = readFileSync(new URL('../.github/workflows/deploy.yml', import.meta.url), 'utf8');

test('brand Tiger-Wang crest assets and favicon match the current homepage', () => {
  assert.match(html, /favicon\.svg\?v=7/);
  assert.match(html, /class="brand-logo"/);
  assert.match(html, /class="crest-ink"/);
  assert.match(html, /class="crest-core"/);
  assert.match(favicon, /#f4ede2/i);
  assert.match(favicon, /#e6493b/i);
  assert.match(readme, /\]\(docs\/preview\.jpg\)/);
  assert.match(readme, /\]\(README\.zh-CN\.md\)/);
  assert.match(readmeZh, /\]\(README\.md\)/);
  assert.doesNotMatch(workflow, /three\.core\.js/);
});
