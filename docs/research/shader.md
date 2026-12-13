# Shader reference brief

Source: <https://www.shader.se/>. Local route: `/` on `redheartsecretman.top`.

## Observed structure

- A fixed black WebGL stage fills the viewport while a scroll container drives the page.
- The top navigation is a thin, always-visible row: logo, Home, Selected Work, About Us, Contact, and an outbound CTA.
- The hero uses a very large serif headline on the left, a 3D retro-computer scene on the right, a small scroll cue, atmospheric fog, and subtle film grain.
- Selected Work is a full-screen project carousel. Pointer drag, touch, touchpad and keyboard input update the active project and its screen signal while the stage stays aligned with the copy.
- About Us is a long, typographic narrative with one inline résumé reference.
- Contact is a sparse grid of enquiry, résumé, social and location details followed by a minimal footer without divider rules.

## Local mapping (2026-12-13)

The page now follows the same structure as the reference: one fixed WebGL stage,
scroll as a camera track, and the whole viewport treated as a CRT.

- `index.html`: semantic sections, navigation, carousel container, dots, résumé links and contact content. Hero and Work copy carry `stage-copy`; once WebGL runs the stage paints that copy and the DOM keeps it for readers and assistive tools.
- `styles.css`: self-hosted faces, header, scroll track, the cream About/Contact pages, and the no-WebGL document fallback.
- `redirect.js`: bilingual copy tables, carousel state and input, navigation state, scroll-to-stage bridge, and stage start-up with a fallback when WebGL is unavailable.
- `scene/stage.mjs`: boot splash, room scene (nebula, starfield, smoke, lights), the CRT model, the Work scene, and the dolly from the room into the glass. Past `DOLLY_CUT` the Work scene renders directly at viewport resolution instead of through the render target, and a short static burst covers the hand-over.
- `scene/post.mjs`: scene -> two-level bloom -> barrel curve, RGB fringe, rolling band, tone mapping, vignette and grain. `frame` blends from full-bleed to looking through the tube.
- `scene/cards.mjs`, `scene/textures.mjs`, `scene/type.mjs`, `scene/timeline.mjs`: project film frames, procedural nebula/smoke/sprockets, canvas typography, and the scroll/camera math.
- `vendor/three.module.js` is the active Three.js r169 runtime; `vendor/THREE-LICENSE.txt` is retained.
- `assets/television_02/television_02_1k.gltf` is the CRT asset from [Poly Haven Television 02](https://polyhaven.com/sr/a/television_02), by Benny Weimer, under Poly Haven's CC0 dedication.
- `fonts/` holds STIX Two Text and VT323 under the SIL OFL, with both licences. They are self-hosted because the WebGL canvas cannot use a remote stylesheet font.

### Differences that remain

Shader's deck has roughly 24 screens, including client logos, a mail-in coupon and
several joke scenes. This page keeps four sections. Its 3D assets, photography and
copy are its own; nothing is reused here. The project film frames are drawn from the
repositories' own subjects, not from screenshots or measured numbers.


## CRT inner-glass repair (2026-10-24)

The previous generated overlay had inverted vertical UVs and an invented curvature,
with depth testing disabled. Moving or resizing that overlay cannot fit the source
model's actual glass. The HTTP preview reproduced the same fault; it was not a
file-URL cache issue.

`crt-display.mjs` partitions the original indexed mesh into case and glass material
groups. Its glass is one disconnected atlas island: **289 vertices, 512 triangles**.
Positions, normals and triangle winding remain byte-for-byte unchanged. No overlay
mesh or depth-order override is added. The source glass bounds in metres are:

- X: -0.16010 to 0.15644
- Y: 0.14021 to 0.37741
- Z: 0.09008 to 0.12190 (a curved surface, not a plane)

Only glass UVs are remapped: +X maps to increasing U, +Y to increasing V, with
`CanvasTexture.flipY = true`. The original casing retains its atlas UVs and material.
This follows Three.js [material groups](https://threejs.org/docs/pages/BufferGeometry.html)
and [CanvasTexture](https://threejs.org/docs/pages/CanvasTexture.html) contracts.
The screen texture uses a 4:3 canvas, and boot noise starts after the model loads.

Validation: `node --test tests/*.test.mjs` checks source triangle/vertex preservation,
upright UV orientation and ray intersections at the screen centre, edges and bezel.
HTTP previews verified English, Chinese, an alternate pointer angle and a Work slide
change, without browser console errors. Evidence is under `docs/verification/`;
`docs/preview.jpg` is the current homepage preview used by the README.
