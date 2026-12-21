# Wang Hao — Personal Site

English · [简体中文](README.zh-CN.md)

A record of my work in model application testing, inference systems, vision algorithms and reproducible AI tooling. Nothing is built ahead of time; the browser loads ES modules directly. Scrolling moves through four sections: a Macintosh workstation in a darkroom, a 35mm film ring, and a hardcover portfolio opened vertically. The upper leaf holds the introduction; the lower leaf holds contact details.

[Landing](https://redheartsecretman.top/) · [GitHub](https://github.com/RedHeartSecretMan) · [Google Scholar](https://scholar.google.com/citations?user=DSZT_oUAAAAJ&hl=zh-CN) · [Résumé](https://me.redheartsecretman.top/)

![Homepage preview](docs/preview.jpg)

## Quick start

```bash
python3 -m http.server 4173
```

Open <http://localhost:4173/>. Three live 3D scenes require an HTTP origin; opening the page as a `file://` URL will not load them.

## What the page contains

- **Home**: a procedurally modelled Macintosh 128K, M0110 keyboard, M0100 mouse and 3.5-inch floppy drive. The power switch collapses the CRT into a bright line the way the 1984 machine did, and the drive ejects a floppy labelled with the tiger-and-王 crest. Clicking the screen, keyboard or mouse dollies the camera into the glass and can be stopped or reversed at any point via wheel, touch, click, scrollbar or `Escape`. The darkroom background and floor mist share one smoke field and pour out from under the machine; the headline and welcome line dissolve into warm cloud together.
- **Work**: ten projects on a 35mm film ring, eight open-source repositories and two photonics papers, each with a live frame matching the active quality tier. Switch with drag, horizontal wheel, arrow keys or the dots; clicking a frame opens the project. The CRT on Home and the film ring share the same active project.
- **About**: five cotton sheets stacked on a black bookcloth board, indigo, gold, copper, vermilion and ivory from bottom to top. The ivory sheet carries the text, and the steel-spring titanium clamp on the spine holds the stack, with a small rotated tiger-and-王 crest inlaid in brushed steel. Clicking the dossier envelope releases the wax seal, swings the flap open and continues into the Résumé.
- **Contact**: the lower leaf of the same portfolio, with a titanium nameplate hung from the spine clamp on a braided cord. Drag the face to move it or tilt it, click or flick to flip it, drag the metal rim to inspect its sides or flick the bezel for a free multi-turn deceleration spin, or pull the cord itself. Hovering the four footer links lights the matching channel on the plaque.
- **Language and quality**: with no saved choice, the page picks Chinese for `CN`, `HK`, `TW`, `MO` IP locations and English elsewhere, falling back to browser language if the lookup fails; the top-right toggle saves your choice. The page also selects 4K, 2K or 1080p automatically from device, GPU, CPU cores and memory (1080p minimum) and accepts `?quality=4k|2k|1080p`. Phones and tablets load the About and Contact scenes only as they approach them. Chinese serif text uses a bundled LXGW Neo ZhiSong subset and Chinese machine prompts on the boot screen, ejected-floppy notice and plaque OLED display use a bundled Sarasa Mono SC subset, so phones, tablets and desktops show identical glyphs.
- **Accessibility**: without WebGL the page falls back to a readable document; `prefers-reduced-motion` skips the boot sequence and continuous motion; both languages switch at any time.

## Files

| File | Responsibility |
| --- | --- |
| `index.html` | Page structure, four sections, three WebGL canvases and fallback cards |
| `styles.css` | Self-hosted fonts, paper and hardcover layout, no-WebGL fallback |
| `redirect.js` | Bilingual copy, default language, carousel input, scroll-to-stage bridge, scene startup |
| `scene/stage.mjs` | Darkroom, floor, fog, CRT and film ring, hero typography, screen transition |
| `scene/macintosh.mjs` | Procedural Macintosh, curved CRT, keyboard, mouse, floppy drive |
| `scene/post.mjs` | Bloom, screen-space blend, barrel vignette, dispersion and grain |
| `scene/cards.mjs` | Live frames for the ten projects |
| `scene/quality.mjs` | Shared 4K / 2K / 1080p quality profiles and device selection |
| `scene/gpu-utils.mjs` | Shared periodic noise LUT, IGN dithering GLSL and static BufferGeometry batching |
| `scene/textures.mjs`, `scene/type.mjs`, `scene/timeline.mjs` | Marble and inlay textures, canvas typography, easing math |
| `scene/paper-envelope.mjs` | 3D dossier envelope, wax seal, letter unfold, full-screen ink handoff |
| `scene/metal-plaque.mjs` | Titanium nameplate, bail, braided cord, rim-drag rotation, recessed display |
| `scene/plaque-cord.mjs` | Elastic constraint physics for the hanging cord |
| `scene/plaque-text-layout.mjs` | Optical alignment for mixed Chinese, Latin and numeric plaque text |
| `fonts/`, `vendor/` | STIX Two Text, VT323, the LXGW Neo ZhiSong and Sarasa Mono SC subsets, Three.js runtime |
| `licenses.html` | Chinese and English font and runtime licences, plus the switch back to local IPA original fonts |

Module relationships, folio dimensions, quality rules and cord parameters are documented in [docs/architecture.md](docs/architecture.md).

## Cache versioning

`index.html` appends `?v=crt-stage-NN` to the stylesheet, `redirect.js` and the preloaded scene module (`scene/stage.mjs`, or `scene/metal-plaque.mjs` on `#footer` deep links). `redirect.js` uses the same stamp for dynamic scene imports. Imports between `scene/*.mjs` files carry no version, so a module can never be loaded twice under two keys. Bump the stamp with every style or scene change; release docs, `VERSION` and the boot-screen version move together.

## Verification

```bash
node --test tests/*.test.mjs
for f in redirect.js scene/*.mjs; do node --check "$f"; done
git diff --check
```

Tests cover the brand crest and favicon, release version consistency, Macintosh curved-CRT geometry and texture orientation, all four sections and the résumé entry point, the ten projects and Google Scholar links, carousel input and kinetic titles, bilingual copy and default language, self-hosted fonts and licences, the no-WebGL fallback, three quality tiers and every pipeline, film card layout, clamp steelwork and crest, cord physics and plaque interaction, foreground rope handoff, mixed-script plaque alignment, home fog and subtitle dissolve, CRT-reel sync, cache versioning, and the GitHub Pages artifact.

## Version

The current release is 0.1.2. See [CHANGELOG.md](CHANGELOG.md) for what changed.

## Licence

- STIX Two Text, VT323 and Sarasa Mono SC use the SIL Open Font License 1.1; the bundled LXGW Neo ZhiSong subset uses the IPA Font License 1.0. Licence files live in `fonts/`, and [licenses.html](licenses.html) also provides the switch back to local IPA original fonts.
- Three.js r169 is used under the MIT licence; the licence file is `vendor/THREE-LICENSE.txt`.
- The tiger-and-王 crest and every 3D scene are generated by this project's own code; no third-party models or textures are used.
