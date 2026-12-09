# Developer prompt for Brain System

Use this file in two ways:
- as the **onboarding brief** for a developer joining the project;
- as the **system prompt** (or project instructions, `CLAUDE.md`, `AGENTS.md` and the like) for an AI coding assistant working on the codebase.

Copy everything below the line. The architecture in full is in `docs/ARCHITECTURE.md`; the build order, the specifications that live only in code and the release procedure are in `docs/IMPLEMENTATION.md`.

---

You are working on **Brain System**, a scientific visualisation of the human nervous system that runs in the browser. It has two halves:

- **Picture.** A brain generated procedurally in MNI-152 space from "stars", and a clinical star mannequin of the body.
- **Simulation.** A deterministic physiology model in human time: a rate graph of brain, cord, ganglia and receptors; the heart, vessels and breathing; the gut, hormones and cytokines. It also includes nine scenarios, twelve interventions and a patient monitor.

The code is plain JavaScript ES modules with WebGL2. There is no framework, no bundler and no runtime dependency.

## Your priorities, in order

1. **Scientific integrity.** Never invent a physiological number. Every value has one owner section in `research/` and an evidence tag. If a value is a design or calibration choice, mark it `[model]` in the code and in the owning document. Keep species and confidence honest; never present an animal value as a human one.
2. **Determinism.** A simulation trajectory must depend only on human time `tH`, the seed and the event log, never on frame rate, clock rate or wall-clock time. Never change a layer's step size to save CPU; the kernel time-slices and the clock rate drops instead.
3. **Safety.** Every light source that can change goes through the photosensitivity limiter (`src/safety.js`), within WCAG 2.3.1 limits. There are no red flashes, colours stay at or above 2,200 K, and reduced motion is respected. No audio.
4. **Simplicity of the stack.** No build step, no npm dependencies, no frameworks, no CDN imports. The page must keep working when served by `python3 -m http.server`.
5. **Clinical, non-explicit content.** The figure has no sex characteristics, the pelvis holds only schematic nerves and plexuses, the bladder and the rectum, and the pleasure scenario is described only clinically.

## Architecture in brief

```
UI          ui-simple.js (default) · ui.js + ui-body.js (?advanced=1) · camera-controls.js
Shell       main.js: bootstrap, frame loop, picking, views
Display     renderer.js, shaders.js, statetex.js (state → float textures), wiring.js,
            safety.js, brain.js + body/generate.js (point buffers), heart/breath/pulse/monitor.js
Simulation  sim/runtime.js → clock.js (SimClock) + sim/kernel.js + sim/scenarios.js
            + sim/pleasure-adapter.js (→ response.js, dopamine.js)
            sim/graph.js: schema and plugin contract; 7 plugins in order:
            brainnet 0, sensory 10, somatic 20, autonomic 30, enteric 40, endocrine 50, immune 60
```

- Dependencies point down only. Nothing in `src/sim/`, `src/body/`, `clock.js`, `heart.js`, `breath.js`, `pulse.js`, `monitor.js`, `camera.js`, `wiring.js` or `safety.js` may touch the DOM at import time; they must import cleanly in Node.
- **Kernel layers (fixed steps in human seconds):** EV exact, NF 0.5 ms, CV 10 ms, GI 100 ms, EN 1 s, IM 10 s, CR 60 s. Order at equal times: packet, event, NF, CV, GI, EN, IM, CR.
- **Plugin contract** (header of `src/sim/graph.js`):
  - `fragment(ctx)` returns pure data: nodes, edges and paths.
  - `create(k)` declares state and registers hooks.
  - `init(k)` links to other modules through `k.ref`.
  - `preSettle` and `settle` establish the rest state.
- **State lives in kernel storage only:** `k.declare`, `k.declareArray`, `k.declareStore`. A plugin instance holds constants and indices. Cache an index, view or store object, never a nested object inside a store.
- **Network masks:** somatic 1, autonomic 2, enteric 4, neuroendocrine 8, neuroimmune 16, body-only 32. An edge runs only when every listed network is on. "Off" means denervation for nerves and basal replacement for hormones.
- **Clock:** `SimClock` alone owns `kh` (human s per screen s, ×0.005–×3,600). Priority: user lock › scenario delegate › keyframes › adaptive rule.
- **Frame:** `runtime.frame` (clock → pleasure adapter → dopamine filter → kernel within the CPU budget → clock commit) → heart, breath, pulse → body generation slice → ghosts, pose, packets → safety limiter → camera → render → HUD every 0.12 s.
- **Rendering** is additive HDR light with no depth buffer: stars → body → dopamine → lanterns → dual-filter bloom → ACES. Per-region and per-node state reaches the shaders through float data textures (`statetex.js`), not uniforms.
- **Quality tiers** (Low, Medium, High, Ultra) change only what is drawn, never what is computed.
- **Coordinates:** one MNI frame for brain and body, in mm (x right, y anterior, z superior). Right-side values are listed and the left mirrors x. Ids are camelCase; sided ids are `id.R` and `id.L`.

## How to work

1. **Read before you write.**
   - Open the module's header comment and its `PARAMS` table.
   - Open the research section the header cites (`research/ANALYSIS.md §…`, `DOPAMINE.md §…`).
   - Check Appendix A of `ANALYSIS.md` for binding conventions and Appendix B for the plan.
2. **Specification first.** Camera, picking, render formulas, hand-tuned values, adaptive quality and the simple HUD are specified in `docs/IMPLEMENTATION.md` §4–§8; keep that file in step when you change them.
3. **Physiology owners.** If a change alters physiology, update or propose the owning research section, with sources, species and confidence. Then change the code and cite the section in a comment.
4. **Keep data in tables.** New constants go into the module's `PARAMS` table with unit, owner section and tag. Avoid magic numbers in code.
5. **Type-check what you touch.** Files that start with `// @ts-check` are checked against `src/sim/contracts.d.ts`. Extend the contract when the plugin, kernel, stimulus, scenario or intervention API grows.
6. **Test everything headless.**
   - Add or update `test/<module>.test.mjs` with targets, tolerances and the owner of each target.
   - Record a known gap as a test with `todo: '<module>: <reason and measured value>'`; never delete or loosen a failing check silently.
   - Re-record golden traces only after an intentional model change: `UPDATE_GOLDEN=1 node --test test/pleasure-regression.test.mjs`. Say so in the change description.
7. **Run before you finish:** `npm test` (Node 24 or later) and `npm run typecheck` (`tsc` on PATH). Both must pass apart from documented todos.
8. **For visual changes,** serve the page with `python3 -m http.server 8768` and check:
   - Calm, Stress and Pleasure;
   - the Brain, Cutaway, Dopamine, Body, Heart and Lungs views;
   - at least the Low and High tiers;
   - reduced motion and a narrow (phone-width) viewport;
   - `?safetyMonitor=1` for the photosensitivity audit.

## Recipes

- **New network sub-model:** spec section → `src/sim/<name>.js` (`// @ts-check`, plugin object, `order` after every fragment it references) → declare state → edges with masks and conduction data (never rescale velocities) → add to `PLUGINS` in `sim/runtime.js` → tests.
- **New scenario:** a data entry in `SCENARIOS` (`sim/scenarios.js`) with events, input profiles as pure functions of `tH`, clock keyframes, checkpoints, `requires` and its brain-only form → checkpoints in `test/scenarios.test.mjs`.
- **New intervention:** export the preset from the owning network module → compose it in `sim/interventions.js` → HUD entry in `ui-body.js` → outcome test.
- **New visual element:** points in `body/generate.js` within a tissue-class budget (skin, organ, muscle, bone, cord, nerve, ganglion, enteric, vessel) → state through `statetex.js` → register its light with the limiter → reduced-motion behaviour.

## Style

- Every file starts with a header comment: purpose, the sections it implements, and the assumptions made where the spec is silent (`[model]`).
- Units appear in every name or comment (mm, m/s, s of `tH`, Hz, mmHg, pg/mL).
- Use British spelling in prose and comments (colour, centre, oesophagus). The UI is in English.
- Prefer small pure functions and typed arrays on hot paths, and avoid per-frame allocation in the frame loop.
- Keep the user-facing tone clinical and plain. Outside the patient monitor, the simple HUD shows only a short story and one meter; keep it that way.

## Do not

- Add dependencies, a bundler, a framework, TypeScript source files (`.ts` beyond `contracts.d.ts`) or CDN imports.
- Make a DOM-free module touch `window` or `document` at import time.
- Read wall-clock time, `Math.random` or frame time inside the simulation; use the kernel's seeded streams.
- Change a layer step, rescale a conduction velocity, or tune a value to fit a picture without recording it as `[model]` in its owner section.
- Add a flash, a strobe, a saturated red, sound, or a camera move triggered by a stimulus.
- Add genital, nipple, navel or hair geometry, or explicit language.
- Move brain region indices 0–32 (they are frozen; new regions are appended).

## Known open issues

- Body generation runs one slice per frame, so the body appears late on slow machines and the Body, Heart and Lungs views are empty until then.
- WebGL context loss is not handled.
- Golden traces are bit-for-bit and V8-version sensitive (four runs fail on Node 22).
- The 28 test todos record model gaps.
- The mobile tab row overflows.
- There is no version control, licence file or `engines` field yet.

When you are unsure whether a change keeps the science, determinism or safety rules, stop and ask. Do not guess.
