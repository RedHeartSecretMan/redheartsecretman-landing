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
  assert.doesNotMatch(html, /data-theater-arrival|data-arrival-arc|theater-arrival/);
  assert.doesNotMatch(styles, /\.theater-arrival|\.arrival-arc/);
  assert.doesNotMatch(read('scene/paper-envelope.mjs'), /data-theater-arrival|data-arrival-arc/);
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

test('browser tab titles use RedHeartSecretMan Landing across languages and meta tags', () => {
  assert.match(html, /<title>RedHeartSecretMan Landing<\/title>/);
  assert.match(html, /property="og:title" content="RedHeartSecretMan Landing"/);
  assert.match(script, /title: 'RedHeartSecretMan Landing'/);
  assert.doesNotMatch(script, /title: .*AI Engineer|title: .*AI \\u5de5\\u7a0b\\u5e08/);
  assert.match(html, /class="brand-name">WANG HAO<\/span>/);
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
  assert.match(read('licenses.html'), /<title>RedHeartSecretMan Landing<\/title>/);
  assert.match(read('licenses.html'), /document\.title = 'RedHeartSecretMan Landing';/);
  assert.doesNotMatch(read('licenses.html'), /RedHeartSecretMan Landing\s*-\s*Licen[cs]es/);
  assert.doesNotMatch(read('licenses.html'), /document\.title = .*许可/);
  assert.match(read('licenses.html'), /<h1>许可<\/h1>/);
  assert.match(read('licenses.html'), /data-license-lang="en"/);
  assert.match(read('licenses.html'), /<h1>Licences<\/h1>/);
  assert.match(read('licenses.html'), /id="assets-zh"/);
  assert.match(read('licenses.html'), /id="runtime-zh"/);
  assert.match(read('licenses.html'), /id="fonts-zh"/);
  assert.match(read('licenses.html'), /id="assets-en"/);
  assert.match(read('licenses.html'), /id="runtime-en"/);
  assert.match(read('licenses.html'), /id="fonts-en"/);
  assert.match(read('licenses.html'), /Back to home/);
  assert.match(read('licenses.html'), /data-font-source-toggle/);
  assert.match(read('licenses.html'), /landing-font-source/);
  assert.match(read('licenses.html'), /切换到本机 IPA 原始字体/);
  assert.match(read('licenses.html'), /Switch to local IPA original fonts/);
  assert.doesNotMatch(read('licenses.html'), /本项目代码生成|只保存在本机浏览器/);
  assert.match(read('licenses.html'), /均由代码程序化生成/);
  assert.match(read('licenses.html'), /href="\.\/vendor\/THREE-LICENSE\.txt"/);
  assert.doesNotMatch(read('licenses.html'), /← 返回首页/);
  assert.match(read('index.html'), /href="\.\/licenses\.html"/);
  assert.match(read('index.html'), /footer-meta[\s\S]*?REDHEARTSECRETMAN\.TOP · <a class="footer-license" href="\.\/licenses\.html"[^>]*>许可<\/a>/);
  assert.equal([...read('index.html').matchAll(/class="footer-license"/g)].length, 1);
});

test('license page returns to home or the homepage footer', () => {
  const license = read('licenses.html');
  assert.match(html, /<footer id="footer" class="site-footer obsidian">/);
  assert.match(license, /data-back="home" href="\.\/index\.html">返回首页<\/a>/);
  assert.match(license, /data-back="footer" href="\.\/index\.html#footer">返回页尾<\/a>/);
  assert.match(license, /Back to footer/);
  assert.match(html, /const footerLanding = location\.hash === '#footer';/);
  assert.match(html, /if \(footerLanding\) document\.documentElement\.classList\.add\('landing-footer'\);/);
  assert.match(html, /if \(location\.hash === '#footer'\) document\.body\.classList\.add\('webgl-ready'\);/);
  assert.match(html, /modulePreload\.href = footerLanding \? '\.\/scene\/metal-plaque\.mjs\?v=crt-stage-\d+' : '\.\/scene\/stage\.mjs\?v=crt-stage-\d+';/);
  assert.match(styles, /html\.landing-footer body\.reveal-ready \[data-reveal\]/);
  assert.match(styles, /html\.landing-footer \.envelope-3d-canvas,\s*body\.envelope-3d-ready \.envelope-3d-canvas/);
  assert.match(styles, /html\.landing-footer \.metal-plaque-frame,\s*body\.metal-3d-ready \.metal-plaque-frame/);
  assert.match(styles, /@keyframes footer-canvas-in/);
  assert.doesNotMatch(styles, /landing-footer-loading/);
  assert.doesNotMatch(html, /landing-footer-loading/);
  assert.match(script, /const startAtFooter = initialHash === '#footer';/);
  assert.match(script, /const snapToFooter = \(\) =>/);
  assert.match(script, /const pinFooterLanding = \(\) =>/);
  assert.match(script, /if \(startAtFooter\) \{\s*pinFooterLanding\(\);/);
  assert.match(script, /if \(!startAtFooter\) \{\s*startStage\(\);/);
  assert.match(script, /footerStageTimer = setTimeout\(startFooterStage, 2200\);/);
  assert.match(script, /if \(startAtFooter\) metalPlaque\.warmUp\?\.\(\);/);
  assert.match(script, /const suppressEntrance = startAtFooter && firstSilkPass;/);
  assert.match(script, /for \(const node of revealNodes\) node\.classList\.add\('is-visible'\);/);
  assert.doesNotMatch(script, /beginFooterLanding|footerLandingRevealed/);
});

test('ejected-floppy power-on boot and power-off collapse keep the insert-disk prompt', () => {
  const stage = read('scene/stage.mjs');
  assert.match(stage, /const diskPromptActive = state\.powered && !state\.diskInserted && state\.dolly < 0\.72;/);
  assert.match(stage, /crtBootMix = cp < 0\.78 \|\| diskPromptActive \? 1\.0 : 1\.0 - smoothstep\(0\.78, 1\.0, cp\);/);
  assert.match(stage, /if \(diskPromptActive\) state\.diskPromptMix = 1;/);
  assert.match(stage, /const wantDiskPrompt = !state\.diskInserted && !state\.booting && !state\.crtBooting && state\.dolly < 0\.72\s*&& \(state\.powered \|\| state\.crtPower > 0\.001\);/);
});

test('mobile headlines keep silk motion while viewport changes settle smoothly', () => {
  const stage = read('scene/stage.mjs');
  assert.match(script, /readSilkSizeScale/);
  assert.match(script, /node\?\.querySelector\?\.\('\.work-slide-title'\)/);
  assert.match(script, /Math\.min\(1, size \/ 58\)/);
  assert.match(script, /g\.sizeScale/);
  assert.match(script, /stableViewportHeight/);
  assert.match(script, /event\.pointerType === 'touch'/);
  assert.match(script, /about\.classList\.toggle\('paper-settled', settled\)/);
  assert.match(styles, /body\.webgl-ready \.paper\.paper-settled/);
  assert.match(stage, /const portraitMix = \(\) => 1 - smoothstep\(0\.88, 1\.02, state\.layoutAspect\)/);
  assert.match(stage, /state\.layoutAspect = reduceMotion \? camera\.aspect : damp\(state\.layoutAspect, camera\.aspect, 9\.0, dt\)/);
  assert.match(stage, /state\.viewZoom = reduceMotion \? 1 : damp\(state\.viewZoom, 1, 9\.0, dt\)/);
  assert.match(stage, /pendingViewport = true;/);
  assert.match(stage, /applyCanvasSize\(\);/);
  assert.doesNotMatch(stage, /renderScale\s*-\s*0\.08|slowFrameStreak/);
  assert.match(stage, /canvas\.getBoundingClientRect\(\)/);
  assert.match(stage, /new ResizeObserver/);
  assert.match(stage, /syncViewportNow\(\)/);
  assert.doesNotMatch(html, /cta-icon|cta-label/);
  assert.match(html, /class="resume-cta"[^>]*data-copy="resume">Résumé<\/a>/);
  assert.match(styles, /\.main-nav a::after,\s*\.resume-cta::after \{[\s\S]*?bottom: -2px;[\s\S]*?height: 1px;/);
  assert.match(styles, /body\[data-language='en'\] \.lang-toggle,\s*body\[data-language='zh'\] \.main-nav a,\s*body\[data-language='zh'\] \.resume-cta \{[\s\S]*?transform: translateY\(1px\);/);
  assert.match(styles, /\.resume-cta \{[\s\S]*?font-weight: 600;/);
  assert.match(script, /a\[href\^="\.\/licenses\.html"/);
  assert.match(script, /licenses\.html\?lang=\$\{language\}/);
});

test('widescreen hero keeps the headline anchored beside the Macintosh', () => {
  const stage = read('scene/stage.mjs');
  assert.match(stage, /const WIDE_HERO_ANCHOR_ASPECT = 1\.8;/);
  assert.match(stage, /const anchorWidth = Math\.min\(heroWidth, heroHeight \* WIDE_HERO_ANCHOR_ASPECT\);/);
  assert.match(stage, /state\.heroBaseX = -anchorWidth \* 0\.5 \+ planeWidth \* 0\.5 \+ anchorWidth \* edgeInset;/);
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
