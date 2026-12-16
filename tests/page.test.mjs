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
  assert.match(html, /data-dossier-envelope[^>]*href="https:\/\/me\.redheartsecretman\.top\//);
  assert.doesNotMatch(html, /class="coupon-cta"/);
  assert.doesNotMatch(html, /data-copy-email/);
  assert.match(html, /canonical" href="https:\/\/redheartsecretman\.top\//);
  assert.equal(read('CNAME').trim(), 'redheartsecretman.top');
});

test('Work lists the curated public repositories and Google Scholar papers', () => {
  const names = [
    'vllm-oxide',
    'vllm-dsf-rearguard',
    'dag-skill',
    'dsh-plugins',
    'agent-recipes',
    'a-share-research-skill',
    'clash-pooling',
    'any-translate',
    'Speckle-Transformer',
    'Aberration-PRDCNN',
  ];
  for (const language of ['en', 'zh']) {
    const block = script.match(new RegExp(`${language}: \\[([\\s\\S]*?)\\n    \\]`))?.[1];
    assert.ok(block, `${language} project list`);
    for (const name of names) assert.match(block, new RegExp(`title: '${name}'`));
  }
  assert.match(script, /if \(!project\.href\) project\.href = `\$\{REPO\}\/\$\{project\.title\}`/);
  assert.match(script, /citation_for_view=DSZT_oUAAAAJ/);
  assert.match(html, /scholar\.google\.com\/citations\?user=DSZT_oUAAAAJ/);
  const work = html.match(/<section id="work"[\s\S]*?<\/section>/)?.[0];
  assert.ok(work);
  assert.doesNotMatch(work, /me\.redheartsecretman\.top/);
});

test('the carousel supports pointer, wheel, keyboard, kinetic titles and gliding dot ring without UX hint text', () => {
  assert.match(html, /data-carousel/);
  assert.match(html, /aria-roledescription="carousel"/);
  assert.match(html, /data-dots/);
  assert.match(html, /data-dots-ring/);
  assert.match(html, /data-work-title-stage/);
  assert.doesNotMatch(html, /class="rail-arrow"|class="cue-hands"/);
  assert.doesNotMatch(html, /project-hint|拖动或使用方向键/);
  for (const hook of ['pointerdown', 'pointercancel', 'setPointerCapture', 'deltaX', 'ArrowLeft', 'onCarouselFrame', 'hitTestFilmFrame']) {
    assert.match(script, new RegExp(hook));
  }
  // Arrow glyphs never appear in visible text inside <a> links (icons use authored SVGs).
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

test('default language follows saved choice, IP country and browser fallback', () => {
  assert.match(script, /localStorage\.getItem\('landing-language'\)/);
  assert.match(script, /return value === 'en' \|\| value === 'zh' \? value : null;/);
  assert.match(script, /const ZH_COUNTRY_CODES = new Set\(\['CN', 'HK', 'TW', 'MO'\]\);/);
  assert.match(script, /https:\/\/api\.country\.is\//);
  assert.match(script, /const IP_LOOKUP_TIMEOUT_MS = 1200;/);
  assert.match(script, /controller\.abort\(\), IP_LOOKUP_TIMEOUT_MS/);
  assert.match(script, /credentials: 'omit'/);
  assert.match(script, /referrerPolicy: 'no-referrer'/);
  assert.match(script, /const detectBrowserLanguage = \(\) =>/);
  assert.match(script, /let language = savedLanguage \|\| detectBrowserLanguage\(\);/);
  assert.match(script, /let languageLocked = Boolean\(savedLanguage\);/);
  assert.match(script, /languageLocked = true;\s*applyLanguage\(language === 'zh' \? 'en' : 'zh'\);/);
  assert.match(script, /if \(!savedLanguage\) \{[\s\S]*?detectLanguageByIp\(\)\.then/);
  assert.match(script, /if \(detected && !languageLocked && detected !== language\)/);
  assert.match(script, /applyLanguage\(detected, false\);/);
});

test('the stage renders the Classic Macintosh workstation with live project reel cycling through vendored Three.js', () => {
  const stage = read('scene/stage.mjs');
  const mac = read('scene/macintosh.mjs');
  assert.match(script, /import\('\.\/scene\/stage\.mjs(?:\?[^']*)?'\)/);
  assert.match(stage, /vendor\/three\.module\.js/);
  assert.match(stage, /createMacintoshStation/);
  assert.match(stage, /REEL_INTERVAL_MS/);
  assert.match(stage, /HERO_AIR_FRAGMENT/);
  assert.match(stage, /smokeField/);
  assert.match(mac, /createCurvedCrtGeometry/);
  assert.ok(statSync(new URL('../vendor/three.module.js', import.meta.url)).size > 100000);
});

test('fonts are self-hosted with their licences', () => {
  for (const face of [
    'stix-two-text-latin',
    'stix-two-text-italic-latin',
    'vt323-latin',
    'lxgw-neo-zhisong-400',
    'sarasa-mono-sc-400',
  ]) {
    assert.match(styles, new RegExp(`fonts/${face}\\.woff2`));
    assert.ok(statSync(new URL(`../fonts/${face}.woff2`, import.meta.url)).size > 2000);
  }
  for (const licence of ['OFL-STIXTwoText.txt', 'OFL-VT323.txt', 'OFL-SarasaGothic.txt']) {
    assert.match(read(`fonts/${licence}`), /SIL Open Font License/);
  }
  assert.match(read('fonts/LICENSE-LXGWNeoZhiSong.txt'), /IPA Font License/);
  assert.doesNotMatch(styles, /fonts\.googleapis\.com|Noto/);
  assert.match(styles, /@font-face\s*\{[\s\S]*?font-family: 'LXGW Neo ZhiSong'[\s\S]*?font-weight: 400[\s\S]*?lxgw-neo-zhisong-400\.woff2/);
  assert.match(styles, /@font-face\s*\{[\s\S]*?font-family: 'Sarasa Mono SC'[\s\S]*?font-weight: 400[\s\S]*?sarasa-mono-sc-400\.woff2/);
  assert.match(styles, /--serif:[^;]*'LXGW Neo ZhiSong'/);
  assert.match(styles, /html\[data-font-source='ipa'\][\s\S]*?IPAexMincho[\s\S]*?IPAmjMincho/);
  for (const face of ['lxgw-neo-zhisong-400', 'sarasa-mono-sc-400']) {
    assert.match(read('index.html'), new RegExp(`rel="preload"[^>]*${face}\\.woff2`));
  }
  const type = read('scene/type.mjs');
  assert.match(type, /LXGW Neo ZhiSong/);
  assert.match(type, /Sarasa Mono SC/);
  assert.match(type, /export const MACHINE/);
  assert.match(type, /CJK_FONT_FACES/);
  assert.match(type, /landing-font-source/);
  for (const file of ['scene/cards.mjs', 'scene/paper-envelope.mjs', 'scene/metal-plaque.mjs', 'scene/macintosh.mjs', 'scene/stage.mjs']) {
    assert.match(read(file), /from '\.\/type\.mjs'/);
  }
  assert.match(read('scene/cards.mjs'), /lineZh[\s\S]*?family: SERIF/);
  assert.match(read('scene/stage.mjs'), /MACHINE/);
  assert.match(read('scene/metal-plaque.mjs'), /MACHINE/);
  assert.match(read('redirect.js'), /await ensureDisplayFonts\(\)/);
  assert.match(read('redirect.js'), /LXGW Neo ZhiSong/);
  assert.match(read('redirect.js'), /Sarasa Mono SC/);
  assert.match(read('licenses.html'), /IPA Font License 1.0/);
  assert.match(read('licenses.html'), /landing-font-source/);
  assert.match(read('index.html'), /href="\.\/licenses\.html"/);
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
  for (const directory of ['vendor', 'scene', 'fonts']) {
    assert.match(workflow, new RegExp(`cp -R [^\\n]*\\b${directory}\\b`));
  }
  assert.match(workflow, /cp index\.html styles\.css redirect\.js favicon\.svg licenses\.html/);
});
