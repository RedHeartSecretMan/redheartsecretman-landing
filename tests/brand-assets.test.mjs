import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const licenses = readFileSync(new URL('../licenses.html', import.meta.url), 'utf8');
const favicon = readFileSync(new URL('../favicon.svg', import.meta.url), 'utf8');
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const readmeZh = readFileSync(new URL('../README.zh-CN.md', import.meta.url), 'utf8');
const workflow = readFileSync(new URL('../.github/workflows/deploy.yml', import.meta.url), 'utf8');
const version = readFileSync(new URL('../VERSION', import.meta.url), 'utf8').trim();
const changelog = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
const stage = readFileSync(new URL('../scene/stage.mjs', import.meta.url), 'utf8');
const plaque = readFileSync(new URL('../scene/metal-plaque.mjs', import.meta.url), 'utf8');
const script = readFileSync(new URL('../redirect.js', import.meta.url), 'utf8');

test('brand Tiger-Wang crest assets and favicon match the current homepage', () => {
  assert.match(html, /favicon\.svg\?v=7/);
  assert.match(html, /class="brand-logo"/);
  assert.match(html, /class="crest-ink"/);
  assert.match(html, /class="crest-core"/);
  assert.match(favicon, /#f4ede2/i);
  assert.match(favicon, /#e6493b/i);
  assert.match(readme, /\]\(docs\/preview\.jpg\)/);
  assert.match(readmeZh, /\]\(docs\/preview-zh-CN\.jpg\)/);
  assert.ok(statSync(new URL('../docs/preview.jpg', import.meta.url)).size > 10000);
  assert.ok(statSync(new URL('../docs/preview-zh-CN.jpg', import.meta.url)).size > 10000);
  assert.match(workflow, /cp docs\/preview\.jpg docs\/preview-zh-CN\.jpg _site\/docs\//);
  assert.match(readme, /\]\(README\.zh-CN\.md\)/);
  assert.match(readmeZh, /\]\(README\.md\)/);
  assert.doesNotMatch(workflow, /three\.core\.js/);
});

test('release version matches VERSION, boot screen and docs', () => {
  const escaped = version.replace(/\./g, '\\.');
  assert.equal(version, '0.1.2');
  assert.ok(stage.includes(`fillText('v${version}  ·  REDHEARTSECRETMAN.TOP'`));
  assert.match(changelog, new RegExp(`## ${escaped} —`));
  assert.doesNotMatch(changelog, /发布于|2026-12-\d{2}/);
  assert.match(readme, new RegExp(`current release is ${escaped}`, 'i'));
  assert.match(readmeZh, new RegExp(`当前版本 ${escaped}`));
  assert.doesNotMatch(readme, /released 2026|2026-12-\d{2}/);
  assert.doesNotMatch(readmeZh, /发布于|2026-12-\d{2}/);
});

test('cache versions stay on entry imports and out of scene internals', () => {
  const stamp = html.match(/styles\.css\?v=(crt-stage-\d+)/)?.[1];
  assert.ok(stamp);
  assert.ok(html.includes(`scene/stage.mjs?v=${stamp}`));
  assert.ok(html.includes(`redirect.js?v=${stamp}`));
  assert.ok(licenses.includes('./fonts/lxgw-neo-zhisong-400.woff2'));
  for (const name of ['stage.mjs', 'paper-envelope.mjs', 'metal-plaque.mjs']) {
    assert.ok(script.includes(`./scene/${name}?v=${stamp}`));
  }
  assert.doesNotMatch(stage, /from '\.\/[^']+\?v=/);
  assert.doesNotMatch(plaque, /from '\.\/[^']+\?v=/);
});
