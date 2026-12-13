import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const html = read('index.html');
const script = read('redirect.js');
const styles = read('styles.css');

test('the page keeps its sections, stage canvas and r\u00e9sum\u00e9 destination', () => {
  for (const id of ['home', 'work', 'about', 'contact']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(html, /id="stage-canvas"/);
  assert.match(html, /href="https:\/\/me\.redheartsecretman\.top\//);
  assert.match(html, /canonical" href="https:\/\/redheartsecretman\.top\//);
  assert.equal(read('CNAME').trim(), 'redheartsecretman.top');
});

test('Work lists the public projects and links to each repository', () => {
  const names = ['vllm-oxide', 'dag-skill', 'a-share-research-skill', 'any-translate'];
  for (const language of ['en', 'zh']) {
    const block = script.match(new RegExp(`${language}: \\[([\\s\\S]*?)\\n    \\]`))?.[1];
    assert.ok(block, `${language} project list`);
    for (const name of names) assert.match(block, new RegExp(`title: '${name}'`));
  }
  assert.match(script, /project\.href = `\$\{REPO\}\/\$\{project\.title\}`/);
  const work = html.match(/<section id="work"[\s\S]*?<\/section>/)?.[0];
  assert.ok(work);
  assert.doesNotMatch(work, /me\.redheartsecretman\.top/);
});

test('the carousel responds to pointer, wheel and keyboard input without arrow controls', () => {
  assert.match(html, /data-carousel/);
  assert.match(html, /aria-roledescription="carousel"/);
  assert.match(html, /data-dots/);
  assert.doesNotMatch(html, /data-prev|data-next/);
  for (const hook of ['pointerdown', 'pointercancel', 'setPointerCapture', 'deltaX', 'ArrowLeft']) {
    assert.match(script, new RegExp(hook));
  }
  // Links are quiet by default; arrow glyphs never appear in visible copy.
  for (const match of html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)) {
    assert.doesNotMatch(match[1].replace(/<[^>]*>/g, ''), /[\u2197\u2191\u2193\u2190\u2192]/);
  }
});

test('both languages cover every copy hook used by the page', () => {
  const hooks = [...html.matchAll(/data-copy(?:-html)?="([^"]+)"/g)].map((match) => match[1]);
  assert.ok(hooks.length > 10);
  const tables = Object.fromEntries(['en', 'zh'].map((language) => [
    language, script.match(new RegExp(`\\n    ${language}: \\{([\\s\\S]*?)\\n    \\},`))?.[1],
  ]));
  for (const [language, table] of Object.entries(tables)) {
    assert.ok(table, `${language} copy table`);
    for (const hook of new Set(hooks)) {
      const leaf = hook.split('.').pop();
      assert.match(table, new RegExp(`\\b${leaf}:`), `${language} is missing ${hook}`);
    }
  }
  assert.match(script, /landing-language/);
});

test('the stage loads the licensed CRT asset through the vendored Three.js runtime', () => {
  const stage = read('scene/stage.mjs');
  assert.match(script, /import\('\.\/scene\/stage\.mjs(?:\?[^']*)?'\)/);
  assert.match(stage, /vendor\/three\.module\.js/);
  assert.match(stage, /vendor\/loaders\/GLTFLoader\.js/);
  assert.match(stage, /television_02_1k\.gltf/);
  assert.match(stage, /attachCrtDisplay/);
  assert.ok(statSync(new URL('../assets/television_02/television_02.bin', import.meta.url)).size > 10000);
  assert.ok(statSync(new URL('../vendor/three.module.js', import.meta.url)).size > 100000);
});

test('fonts are self-hosted with their licences', () => {
  for (const face of ['stix-two-text-latin', 'stix-two-text-italic-latin', 'vt323-latin']) {
    assert.match(styles, new RegExp(`fonts/${face}\\.woff2`));
    assert.ok(statSync(new URL(`../fonts/${face}.woff2`, import.meta.url)).size > 2000);
  }
  for (const licence of ['OFL-STIXTwoText.txt', 'OFL-VT323.txt']) {
    assert.match(read(`fonts/${licence}`), /SIL Open Font License/);
  }
  assert.doesNotMatch(styles, /fonts\.googleapis\.com/);
});

test('the page stays readable without WebGL and hides stage-painted copy with it', () => {
  assert.match(styles, /body:not\(\.webgl-ready\)/);
  assert.match(styles, /body\.webgl-ready \.stage-copy/);
  assert.match(html, /class="hero-copy stage-copy"/);
  assert.match(html, /class="project-copy stage-copy"/);
  assert.match(script, /stage-fallback/);
  assert.match(script, /prefers-reduced-motion/);
});

test('deployment publishes every runtime directory the page imports', () => {
  const workflow = read('.github/workflows/deploy.yml');
  for (const directory of ['assets', 'vendor', 'scene', 'fonts']) {
    assert.match(workflow, new RegExp(`cp -R [^\\n]*\\b${directory}\\b`));
  }
  assert.match(workflow, /cp index\.html styles\.css redirect\.js crt-display\.mjs favicon\.svg/);
});
