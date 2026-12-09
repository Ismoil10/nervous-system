# Brain System: design, technology stack and architecture

This document is the developer's map of Brain System. It explains how the project was designed, which technologies it uses, how the code is organised and how it is built, run, tested and extended. The physiology and every number belong to the research documents in `research/`; this file explains the software that carries them.

Last reviewed against the code: 9 November 2026.

## 1. What the project is

Brain System is a scientific visualisation of the human nervous system that runs in a browser. The brain is generated procedurally in MNI-152 space from "stars" (each star stands for many neurons). In whole-body mode, a clinical mannequin of stars carries the brain's networks through the body: somatic, autonomic, enteric, neuroendocrine and neuroimmune.

Under the picture runs a deterministic physiological simulation in human time:

- a rate graph of brain, spinal cord, ganglia and receptors;
- the heart, vessels and breathing;
- the gut, hormones and cytokines.

Each part runs on its own fixed time step. Signals travel along the nerves as population volleys at human conduction velocities, slowed only by the clock shown on screen.

On top of the simulation sit scenarios (touching a hot object, standing up, a meal, an acute stressor, infection and fever, and others), interventions (spinal cord injury, vagotomy, atropine and others) and a patient monitor.

| Quantity | Value |
|---|---|
| Application code (`src/`) | 47 JavaScript ES modules, ≈ 25,400 lines, plus `src/sim/contracts.d.ts` |
| Shell | `index.html` (≈ 850 lines), `style.css` (≈ 1,100 lines) |
| Tests | 33 files in `test/`, ≈ 8,500 lines, 656 tests |
| Design documents | 8 files in `research/`, ≈ 13,300 lines |
| Source captures | 148 Wikipedia captures in `raw/` |
| Simulation graph | 1,283 nodes, 2,207 edges, 414 named paths, 7 plugins |
| Brain regions | 125 (indices 0–32 are frozen from the first build) |

## 2. Design principles

These principles explain most decisions in the code. A change that breaks one of them needs a stated reason.

1. **The research documents are the specification.** `research/ANALYSIS.md` is the contract for the whole-body model: Appendix A holds the binding conventions and Appendix B the implementation plan. `DOPAMINE.md`, `RESPONSE.md`, `HEART.md`, `LUNGS.md`, `PULSE.md`, `BODY-FORM.md` and `CLOSEUP.md` own their subsystems. Code comments cite sections (`§7.4`, `A.5`, `B.6`) so that each line can be traced to its rationale.
2. **Every number has one owner and an evidence tag.** A value is defined in exactly one document section and restated elsewhere only with a reference to its owner. Design or calibration choices are tagged `[model]`, both in the documents and in the code (≈ 375 tags in `src/`). Species and confidence are recorded, so the model never presents a rat measurement as a human one.
3. **Deterministic, human-time simulation.** Physiology runs in human seconds (`tH`) on fixed grids. Display runs in screen seconds (`tS`). The clock rate `kh` (human seconds per screen second) links the two. A trajectory depends only on `tH`, the seed and the event log, never on the frame rate. When the CPU cannot keep up, the effective clock rate drops; the step size never changes.
4. **No build step and no dependencies.** The browser loads plain ES modules. `package.json` exists only so that Node treats `src/*.js` as ES modules in the headless tests. Nothing is bundled, transpiled or downloaded at run time: the brain and the body are generated procedurally from analytic geometry.
5. **DOM-free core.** The simulation (`src/sim/`), the geometry (`src/body/`), the heart, breath, pulse and monitor models, the camera maths, the safety limiter and the wiring never touch the DOM at import time. They load in Node, which is what makes the large headless test suite possible.
6. **Plugins own their state through the kernel.** Network modules declare their state in kernel storage instead of keeping it in their own objects. Snapshot, restore, the resting-state cache and replay identity therefore work for every module without module-specific code.
7. **Everything is additive light.** Nothing is opaque and there is no depth buffer. The scene is HDR emission, bloom and ACES tonemapping. Colours come from Planck's law and CIE 1931 (neurons 7,000–9,500 K, body ≥ 5,500 K, dopamine 2,300 K).
8. **Safety is designed in, not added later.** A photosensitivity limiter holds every 10° window of the screen to WCAG 2.3.1 thresholds. Firing is drawn as twinkle, never as synchronous flashes. Large brightness changes are low-passed. Reduced motion is honoured. No audio is ever played.
9. **Clinical, non-explicit content.** The figure has no sex characteristics (male reference proportions). The pelvis holds only schematic nerves and plexuses, the bladder and the rectum. The pleasure scenario is described only clinically.
10. **Tier-independent model.** Quality tiers change what is drawn, never what is computed. Every tier runs the same plugins on the same grids.

## 3. Technology stack

| Concern | Technology | Notes |
|---|---|---|
| Language | JavaScript (ES2022), ES modules | No framework, no bundler, no runtime dependencies |
| Type safety | TypeScript compiler in check mode only | `// @ts-check` in 21 modules, checked against `src/sim/contracts.d.ts`; `tsc -p .` with `noEmit` |
| Graphics | WebGL2, GLSL ES 3.00 | Point sprites, float data textures (`texelFetch`), HDR framebuffers, dual-filter bloom, ACES |
| UI | Hand-written HTML and CSS | Two HUDs: simple (default) and full (`?advanced=1`); ARIA attributes throughout |
| Persistence | `localStorage` (guarded) | Only per-viewer conveniences: open dropdowns, style choice, settings |
| Tests | Node built-in test runner (`node --test`) | Headless; no browser, no test framework dependency |
| Serving | Any static HTTP server | `python3 -m http.server 8768`; ES modules do not load over `file://` |
| Target browsers | Chrome, Edge, Firefox with WebGL2 | A missing WebGL2 context shows a readable message |
| Tooling expectations | Node 24 or later for tests; `tsc` on PATH for the type check | `tsc` is not an npm dependency |

Rendering assets (the HDR pipeline, bloom, the star point-spread function, adaptive quality and the HUD style) came from the earlier Pleasure Galaxy project, removed on 2 November 2026.

## 4. Repository layout

```
brain-system/
├── index.html            Page shell: canvas, both HUDs, dialogs; loads src/main.js
├── style.css             HUD styles, layout, responsive rules
├── package.json          "type": "module"; scripts: test, typecheck
├── tsconfig.json         allowJs, noEmit, checks src/**
├── start.bat             Windows launcher (static server + browser)
├── README.md             User-facing guide: features, controls, URL parameters
├── docs/                 Developer documentation (this file, IMPLEMENTATION.md, DEVELOPER_PROMPT.md)
├── research/             The specification and design rationale (see §15)
├── raw/                  Source captures cited as [G file Lx]
├── src/
│   ├── main.js           Entry point: hardware detection, generation, frame loop, HUD wiring
│   ├── sim/              Simulation core (DOM-free)
│   │   ├── graph.js          Graph schema, plugin contract, buildGraph
│   │   ├── kernel.js         Multi-rate deterministic integrator
│   │   ├── runtime.js        DOM-free frame loop: clock, adapter, kernel, scenarios, HUD actions
│   │   ├── brainnet.js       Brain fragment: nuclei, areas, tracts, ports, arousal, modulators
│   │   ├── sensory.js        Receptor transduction, adaptation, psychophysics
│   │   ├── somatic.js        Cord segments, motor pools, reflexes
│   │   ├── autonomic.js      Baroreflex, sympathetic and parasympathetic outflow, cardiovascular state
│   │   ├── enteric.js        Gut slow waves, peristalsis, MMC, transit, gut hormones
│   │   ├── endocrine.js      HPA axis, adrenal medulla, RAAS, AVP and others
│   │   ├── immune.js         Innate response, cytokines, fever, sickness behaviour
│   │   ├── stimuli.js        Stimulus records, senses, sites, arrival-time overlay
│   │   ├── scenarios.js      The nine scenarios and the scenario player
│   │   ├── interventions.js  Intervention catalogue
│   │   ├── pleasure-adapter.js Wraps the legacy response and dopamine models
│   │   └── contracts.d.ts    Type contracts for the checked files
│   ├── body/             Body frame, geometry, point generation, picking, vessel/airway/heart forms
│   ├── anatomy.js        MNI coordinates of every brain structure; PRNG
│   ├── brain.js          Brain point populations and the extra-nuclei buffer
│   ├── dopamine.js       Dopamine model (pleasure scenario)
│   ├── response.js       Sexual-response driver of the pleasure scenario
│   ├── heart.js, breath.js, pulse.js, monitor.js   Beat, breath, pulse wave, patient monitor
│   ├── clock.js          SimClock: the sole owner of kh
│   ├── renderer.js, shaders.js, statetex.js, gl-utils.js, color.js   Rendering
│   ├── wiring.js         Kernel packets onto body paths, network ghosts, limb pose, overlays
│   ├── safety.js         Photosensitivity limiter
│   ├── performance.js    Quality tiers and adaptive quality
│   ├── camera.js, camera-controls.js, view-pick.js   Camera maths, input, depth under cursor
│   └── ui.js, ui-body.js, ui-simple.js, heart-ui.js, lung-ui.js   HUDs
└── test/                 Headless suite (*.test.mjs) and test/golden/
```

## 5. Architecture overview

The application has four layers. Dependencies point downwards only: the simulation never imports rendering or UI code.

```mermaid
flowchart TB
  subgraph UI["UI layer (DOM)"]
    SH["ui-simple.js<br/>Calm · Stress · Pleasure, views, monitor"]
    FH["ui.js + ui-body.js<br/>full HUD (?advanced=1)"]
    CC["camera-controls.js"]
  end
  subgraph APP["Application shell"]
    MAIN["main.js<br/>bootstrap, frame loop, picking, views"]
  end
  subgraph VIS["Display layer (DOM-free maths + WebGL)"]
    WIR["wiring.js<br/>packets → body paths, ghosts, pose"]
    SAF["safety.js<br/>photosensitivity limiter"]
    ST["statetex.js<br/>state → float textures"]
    REN["renderer.js + shaders.js<br/>HDR, bloom, ACES"]
    GEN["brain.js, body/generate.js<br/>point buffers"]
    BEAT["heart.js, breath.js, pulse.js, monitor.js"]
  end
  subgraph SIM["Simulation core (DOM-free)"]
    RT["sim/runtime.js"]
    CLK["clock.js (SimClock)"]
    K["sim/kernel.js"]
    G["sim/graph.js"]
    P["7 plugins:<br/>brainnet, sensory, somatic, autonomic,<br/>enteric, endocrine, immune"]
    SC["scenarios.js, interventions.js, stimuli.js"]
    OA["pleasure-adapter.js → response.js, dopamine.js"]
  end
  SH --> MAIN
  FH --> MAIN
  CC --> MAIN
  MAIN --> RT
  MAIN --> WIR & SAF & ST & REN & GEN & BEAT
  RT --> CLK & K & SC & OA
  K --> G
  G --> P
  K --> P
```

## 6. Simulation core

### 6.1. The graph and the plugin contract (`sim/graph.js`)

The simulation graph is a static table of nodes and edges. Each network module (plugin) contributes a fragment. `buildGraph` merges the fragments, resolves ids, computes path lengths and conduction delays, and returns flat arrays with CSR indices (`inOff`, `inEdge`, `outOff`, `outEdge`). Nothing in `graph.js` integrates time.

A plugin is a plain object:

```js
export const plugin = {
  id: 'autonomic',     // unique
  scope: 'body',       // 'brain' (brainnet, sensory) or 'body' (the five networks)
  order: 30,           // fragment-building and stepping order
  fragment(ctx) { return { nodes, edges, paths }; },   // graph build time, pure data
  create(k) { /* declare state, register hooks */ return instance; },  // once per kernel
};
```

| Plugin | Scope | Order | Role |
|---|---|---|---|
| `brainnet` | brain | 0 | Nuclei, cortical areas, tracts, the 21 ports body fragments attach to, five modulator pools, arousal state machine |
| `sensory` | brain | 10 | Receptor transduction, adaptation, Stevens' power law |
| `somatic` | body | 20 | 31 cord segments × 2 sides, DRG, motor pools, reflex interneurons |
| `autonomic` | body | 30 | Baroreceptors, sympathetic and parasympathetic outflow, cardiovascular state |
| `enteric` | body | 40 | 250-cell gut grid, slow waves, peristalsis, MMC, gut hormones |
| `endocrine` | body | 50 | HPA axis and other hormone axes on the 1-s layer |
| `immune` | body | 60 | Innate cytokine kinetics, fever set point, sickness behaviour |

Rules that keep the graph sound:

- Fragments are built in `order`, so body fragments can reference brain ports and nuclei through `ctx.has`, `ctx.pos` and `ctx.node`.
- A node id is declared by exactly one fragment, unless it is marked `shared: true`.
- An edge's delay is `len_mm / v_mps / 1000 + nSyn · t_syn` (plus neuromuscular transmission for muscle targets). Length comes from the path polyline, or 1.2 × the centre distance. Velocity comes from the fibre or tract tables and is never rescaled.
- Each edge carries a 5-bit AND mask of the networks it needs (somatic 1, autonomic 2, enteric 4, neuroendocrine 8, neuroimmune 16), plus bit 32 for body-only edges. An edge runs only when every listed network is on.
- Edge transport is `ring` (NF → NF, read from the source's history ring), `event` (packets; delays above 4.096 s) or `layer` (any edge touching a non-NF node, read by the owning plugin in its own layer step).

### 6.2. State ownership

All dynamic state lives in kernel storage:

- `k.declare(name, init, { unit, basal, body })` declares a scalar in `k.vars` (a `Float64Array`);
- `k.declareArray(name, length, init)` declares a typed-array view;
- `k.declareStore(name, () => object)` declares a JSON-cloneable object.

Declared names are visible to the HUD as `k.state.<name>`. Plugin objects and instances hold only constants and indices. A plugin caches an index, a view or a store object, never a nested object inside a store, because restore replaces store contents in place.

Kernel lifecycle:
1. The NF rate graph is built from the graph.
2. `create(k)` runs for every plugin in order.
3. Storage is finalised.
4. `init(k)` runs for every plugin. This is the link phase, where a plugin resolves other modules' state with `k.ref`.
5. `k.settle()` establishes the rest state: tonic drives are solved, `preSettle` sets resting inputs, the NF graph settles for 3 s of `tH`, then `settle` runs.

### 6.3. The kernel (`sim/kernel.js`)

The kernel is a single deterministic multi-rate integrator in human time:

| Layer | Step | Contents |
|---|---|---|
| EV | exact | Packets and events (binary heap ordered by time, edge, sequence) |
| NF | 0.5 ms | Neural rate graph: `τ dr/dt = −r + F(x)`, exponential Euler, logistic transfer |
| CV | 10 ms | Cardiovascular |
| GI | 100 ms | Gut |
| EN | 1 s | Endocrine |
| IM | 10 s | Immune |
| CR | 60 s | Circadian |

At equal times the order is: packet, event, then the layer steps NF, CV, GI, EN, IM, CR.

Performance techniques:
- per-source history rings (8 to 8,192 samples) for delayed reads;
- an active set with a 16,384-slot timing wheel, so quiet nodes sleep;
- state-driven striding (quasi-static nodes step coarsely);
- coarse 1-s CV steps after 10 s of quiescence;
- time slicing, where the kernel checks its CPU budget every 16 scheduler iterations and stops at a step boundary.

Random streams use mulberry32 on explicit state, so snapshots include the streams and replays are bit-identical.

Network gains ramp between 0 and 1 over one human second when a network is switched. "Off" means denervation for nerves (states relax by their own kinetics) and basal replacement for hormones (never zero).

### 6.4. The clock (`clock.js`)

`SimClock` is the only owner of `kh`. Its sources, in priority order:
1. user lock;
2. scenario delegate (the pleasure scenario's own clock, used verbatim);
3. scenario keyframes;
4. the adaptive rule.

Non-delegate sources move `kh` in log space at a limited slew rate, so playback reads as log time. Before a stimulus the clock descends so that the first volley stays visible for about 2.5 screen seconds. The range is ×0.005 to ×3,600, with presets `reflex` 0.01, `pain` 0.1, `autonomic` 1, `gut` 10, `endocrine` 60, `immune` 900 and `circadian` 3,600.

### 6.5. Runtime (`sim/runtime.js`)

`Runtime` is the DOM-free part of the frame loop. It owns the clock, the pleasure adapter with its two legacy models, the kernel with all seven plugins and the scenario player, and it turns HUD actions into model actions. `main.js` adds rendering, the camera and the HUD. The headless tests drive the same object, so the integrated loop is tested without a browser.

### 6.6. Scenarios, interventions and stimuli

- **Scenarios** (`sim/scenarios.js`): `hotObject`, `loudSound`, `brightLight`, `kneeJerk`, `standUp`, `meal`, `stressor`, `infection`, `pleasure`. Each is plain data: scheduled events, continuous input profiles as pure functions of `tH`, clock keyframes, and checkpoints that `evaluate()` runs headless.
- **Interventions** (`sim/interventions.js`): `sci`, `nerveSection`, `dorsalRhizotomy`, `heartTransplant`, `atropine`, `truncalVagotomy`, `sympathectomy`, `pureAutonomicFailure`, `adrenalectomy`, `hypophysectomy`, `splenicDenervation`, `vns`. The catalogue only composes presets that each network module exports; the content belongs to the owning module.
- **Stimuli** (`sim/stimuli.js`): ten senses with their modes, sites and physical intensities, recorded in the A.6 format. `predictArrivals()` gives the analytic arrival-time overlay from any built graph.

### 6.7. The pleasure scenario and the legacy models

The pleasure scenario keeps the dopamine model of the first build:
- `response.js` integrates the sexual response cycle;
- `dopamine.js` integrates seven dopaminergic cell groups and nine terminal fields, with Michaelis–Menten uptake, D1/D2 binding, autoreceptors and a reward-prediction-error signal.

`sim/pleasure-adapter.js` wraps both models so that they run inside the Brain System frame loop. It acts as the clock delegate and passes the response model's commands to the kernel. `test/pleasure-regression.test.mjs` guards it two ways: against golden traces, and by checking that the adapter path equals the legacy path at every human substep.

## 7. Display layer

### 7.1. Procedural generation

- **Brain** (`anatomy.js`, `brain.js`): every structure is an analytic volume (ellipsoid, tube or implicit surface) at its MNI centroid. The cortex is an implicit cerebrum with procedural gyri, and dopamine pathways are spline bundles. Records are 12 floats per star. Budgets follow visual area rather than raw neuron counts.
- **Body** (`body/frame.js`, `geometry.js`, `generate.js`): the body frame *is* the MNI frame, so no transform exists between brain and body. Geometry uses a skin signed-distance field, organ volumes and Catmull–Rom nerve routes. The vascular tree, airway tree and heart form are shared by the generator and the shaders.
- **Body vertex record**: 16 floats (64 B) per point: position and flux; normal and seed; node, path, `u` and tissue class; network bits, LOD, side and segment.
- **Tissue classes**: skin, organ, muscle, bone, cord, nerve, ganglion, enteric, vessel.
- Each class range is shuffled, so any prefix is a uniform subsample. An adaptive tier downgrade draws prefixes and never rebuilds.
- The body is generated in time slices after the first brain frame (`generateBodyChunks`, one slice per frame). Close-up detail for the heart and other systems is built in the background on first approach.

### 7.2. State textures (`statetex.js`)

The ≈ 125 regions do not fit in vertex uniform vectors, so per-frame model state travels in float textures read with `texelFetch`:

| Texture | Format | Contents |
|---|---|---|
| `uState` | RGBA32F, W × 5 | Per sided region: activity, dopamine glow, modulator tints, firing, overlay factor, pathway firing history, cortical areas |
| `uBodyState` | RGBA16F, 512 × n | Per body graph node: activity, ghost, response, network |
| `uEdgeAct` | RGBA32F, 64 × n | Per drawn path: mean activation, efference-only flag, ghost, packet run |
| `uPackets` | RGBA32F, 256 × 2 | Visible packets: path, head position, spread, gain, fibre, direction, age |
| `uGut` | RGBA16F, 256 × n | Per gut segment (rendering deferred) |

### 7.3. Render pipeline (`renderer.js`, `shaders.js`)

Background → neuron stars and extra brain nuclei → body → dopamine system → lantern glows → dual-filter bloom → ACES tonemapping. Everything is additive. The renderer receives heart, breath and pulse uniforms from the DOM-free models in `heart.js`, `breath.js` and `pulse.js`, so organs move in screen time at the simulated rate.

### 7.4. Wiring and picking

- `wiring.js` maps kernel packets, which are named by graph path, onto the body buffer's geometry paths through a precomputed lookup. It also fades network ghosts, computes limb poses and lists overlay members.
- `view-pick.js` reads the depth under the cursor from the stars themselves, because there is no depth buffer: stars in a narrow cone are binned by distance and weighted by flux. A click through the chest therefore finds the heart.
- `body/picking.js` resolves a click to a stimulus site by sphere-tracing the skin field, or by hit volumes for organs and sense organs.

### 7.5. Quality tiers (`performance.js`)

| Tier | Neurons | Body points | Bloom levels | Max DPR | Packets | Kernel budget |
|---|---|---|---|---|---|---|
| Low | 60,000 | ≈ 130,000 | 4 | 1 | 128 | 2 ms |
| Medium | 130,000 | ≈ 253,000 | 5 | 1.25 | 192 | 1 ms |
| High | 240,000 | 417,000 | 6 | 1.5 | 256 | 1 ms |
| Ultra | 400,000 | ≈ 649,000 | 6 | 2 | 256 | 1 ms |

The starting tier is estimated from the GPU name. Points are generated one tier higher to leave headroom for upgrades. Measured frame times then adjust the render scale first and the tier second.

## 8. The frame

`main.js` drives one frame through `tick(now)`:

1. Timing (`dt`, clamped at 0.1 s).
2. `runtime.frame`: clock proposal → pleasure adapter → dopamine filter → kernel within the tier's CPU budget → clock commit → BrainNet filter.
3. Heart, breath and pulse in screen time; their uniforms go to the renderer.
4. A body generation slice, while the body is not yet built.
5. Network ghosts, limb pose and kernel packets mapped onto body paths.
6. Photosensitivity limiter over packets, the body pass and the lanterns.
7. Camera update.
8. Render: compose and upload state textures, then draw.
9. HUD update every 0.12 s, and the patient monitor in body views.

`window.__brain` exposes the runtime, models, kernel, clock, scenario player and limiter for console inspection.

## 9. User interface

- **Simple HUD** (default, `ui-simple.js`). The emotion choice (Calm, Stress, Pleasure) is kept separate from the view (Brain, Cutaway, Dopamine, Body, Heart, Lungs), the style (Detailed or Stars), quality and Pause. An emotion never moves the camera, and a view never changes the emotion. A short story and one meter are the only readouts; body views add a patient monitor.
- **Full HUD** (`?advanced=1`, `ui.js`, `ui-body.js`). Vitals, live event log, dopamine and modulators on the left. Body switches, interventions, stimulus, scenarios, time, brain systems, views, performance and settings on the right.
- HUD handlers are called only in response to a user action, never on their own. No UI module touches the DOM at import time.
- **Camera** (`camera.js`, `camera-controls.js`). Blender, Maya and Unreal conventions: orbit, pan, zoom to the cursor, focus on double-click, fly mode, numpad views. The pitch never flips. Under reduced motion, flights become cuts.

## 10. Safety and accessibility

- `safety.js` divides the canvas into 88-px tiles. Each 2 × 2 window may register at most 3 changes of ≥ 10 % of maximum luminance per second, and may change by at most 10 % per ⅓ s. Sources in a window that would break a limit are scaled, newest first.
- Lantern colour never drops below 2,200 K, so the saturated-red criterion is never met. Toggles fade over at least 0.8 s, and large-area brightness is low-passed (τ ≥ 0.3 s).
- Reduced motion stops limb motion, auto-rotation and travelling dopamine flow, halves the twinkle and turns camera flights into cross-fades.
- No audio is ever played, and a light stimulus is a local glow in the eye, never a screen flash.
- The HUD uses ARIA labels and roles throughout. Browser storage is wrapped so that the app works when storage is blocked. A missing WebGL2 context produces a readable message.

## 11. Build, run and deploy

There is nothing to build. The project is a static site.

```bash
# run locally (ES modules need HTTP, not file://)
python3 -m http.server 8768 --bind 127.0.0.1
# open http://127.0.0.1:8768/   (Windows: start.bat)

# tests and type check (Node 24 or later; tsc on PATH)
npm test            # node --test
npm run typecheck   # tsc -p .
```

URL parameters (see README for the full table): `body`, `nets`, `scenario`, `seed`, `time`, `view`, `quality`, `advanced`, `safetyMonitor`.

Deployment is any static host, for example GitHub Pages, Netlify or Cloudflare Pages. After an update, users should hard-reload, because the browser caches modules. A public deployment should open with `?scenario=none`.

## 12. Testing strategy

The suite is headless and runs on Node's built-in runner. It covers:

- **Physiology targets.** Each network module has a suite that checks published targets with tolerances: latencies, reflex timings, baroreflex, HPA kinetics, fever, gut transit.
- **Scenarios and switches.** Every scenario's checkpoints are tested, along with the switch-off outcome matrix and all 32 switch sets settling to bounded steady states.
- **Determinism.** Identical traces across frame rates and clock rates, and replay identity.
- **Integration.** `runtime.test.mjs` drives the app's frame loop headless. `pleasure-regression.test.mjs` compares against golden traces and checks the adapter path against the legacy path.
- **Display maths.** Camera, shaders (source checks), geometry, airway and vessel trees, heart and close-up forms, HUD static checks, safety limiter, budgets.

Conventions:
- A known gap is recorded as a test with `todo: '<module>: <reason and measured value>'`, never deleted or loosened silently. There are 28 such todos.
- Golden traces are re-recorded only after an intentional model change: `UPDATE_GOLDEN=1 node --test test/pleasure-regression.test.mjs`.
- The golden comparison is bit-for-bit. On Node 22 four golden runs fail on last-digit floating-point differences, so run the suite on Node 24 or later as the README requires.

## 13. Extending the project

**Add a network module or sub-model**
1. Write or extend the owning section in `research/ANALYSIS.md` first, with sources and evidence tags.
2. Create `src/sim/<name>.js` with `// @ts-check` and a plugin object that follows the contract in `graph.js`. Choose an `order` after every fragment it references.
3. Declare all state with `k.declare*`, and link to other modules in `init` with `k.ref`.
4. Give edges their network masks and conduction data. Never rescale velocities.
5. Add the plugin to `PLUGINS` in `sim/runtime.js`, and update `contracts.d.ts` if the contract grows.
6. Add `test/<name>.test.mjs` with targets, tolerances and owners. Run `npm test` and `npm run typecheck`.

**Add a scenario.** Add a data entry to `SCENARIOS` in `sim/scenarios.js`: events, input profiles, keyframes, checkpoints, `requires` and the brain-only form. Then add its checkpoints to `scenarios.test.mjs`.

**Add an intervention.** Export the preset from the owning module and compose it in `sim/interventions.js`. Add it to the HUD list in `ui-body.js` and test its outcome.

**Add a visual element.** Generate its points in `body/generate.js` within a tissue class budget. Feed its state through `statetex.js`, register every light source that can change with the safety limiter, and respect reduced motion.

## 14. Code conventions

- File header comment: purpose, the sections it implements, and the assumptions made where the specification is silent (tagged `[model]`).
- A `PARAMS` table at the top of each module, with units and the owning section on every line. Corrections land as data, not as code.
- Units: mm, m/s, human seconds, Hz; the unit in every name or comment. Coordinates are in the MNI frame (x right, y anterior, z superior); right-side values are listed and the left mirrors x.
- Ids are camelCase ASCII; sided ids are `id.R` and `id.L`.
- British spelling in prose and comments (colour, centre, oesophagus).
- DOM-free modules must stay importable in Node.

## 15. Known limitations and technical debt

- The body is generated one slice per frame, so the time until it appears grows on slow machines (≈ 51 s measured at ≈ 10 fps under software rendering). Body, Heart and Lungs views show nothing until then, with no progress indicator. A Web Worker or a wall-clock budget would decouple generation from frame rate.
- WebGL context loss is not handled (`webglcontextlost` / `webglcontextrestored`).
- Golden traces are bit-for-bit and therefore depend on the V8 version.
- 28 test todos record model gaps, for example the VPL → S1 foot path length, the tibial N22 arrival, the postprandial pressure fall with autonomic off, and somatic gating of salience.
- The mobile layout lets the view tab row overflow.
- The project has no version control yet, no licence file, and no `engines` field in `package.json`.
- `start.bat` is Windows-only.

## 16. Document map

| Document | Owns |
|---|---|
| `research/ANALYSIS.md` | Whole-body model: frames, brain systems, signal processing, senses, the five networks, integration and switches, scenarios and validation, rendering, HUD, performance and safety; Appendix A (contract) and B (implementation plan) |
| `research/DOPAMINE.md` | Dopamine system and its model (canonical for dopamine) |
| `research/RESPONSE.md` | Whole-body sexual response model |
| `research/HEART.md`, `LUNGS.md`, `PULSE.md` | Heart, breathing, arterial pulse and vascular tree |
| `research/BODY-FORM.md`, `CLOSEUP.md` | Body surface form and close-up detail |
| `README.md` | User guide: features, controls, URL parameters, switch semantics |
| `docs/DEVELOPER_PROMPT.md` | Working brief for developers and AI coding assistants |
| `docs/IMPLEMENTATION.md` | Build order with exit criteria, camera and picking specification, render formulas, hand-tuned values, adaptive quality, simple HUD, release procedure |
