# Brain System: implementation guide

This guide says **what to build, in which order, and how to know each step is done**. It brings together three sources:

- the build plan of `research/ANALYSIS.md` Appendix B, written before the passes of 5–7 November 2026;
- the later passes recorded in `HEART.md`, `LUNGS.md`, `PULSE.md`, `BODY-FORM.md` and `CLOSEUP.md`;
- the parts that until now lived only in the code: camera navigation, depth picking, the render maths, visual tuning, adaptive quality, the simple HUD and the release procedure.

How it fits with the other documents:

| Need | Read |
|---|---|
| Physiology, every number and its source | `research/` (each section owns its numbers) |
| Contract and conventions | `research/ANALYSIS.md` Appendix A |
| Module interfaces, GPU layout, budgets, the original phases | `research/ANALYSIS.md` Appendix B |
| Software structure and principles | `docs/ARCHITECTURE.md` |
| Working rules for developers and AI assistants | `docs/DEVELOPER_PROMPT.md` |
| Build order, specs that had no owner, release | this file |

Values in this guide are restated from the code as of 9 November 2026, with the file that owns each. Where a value is a design choice, the code tags it `[model]`. If a value here and the code disagree, the code wins, and this file should be corrected.

## 1. Environment and repository setup

| Item | Requirement |
|---|---|
| Browser | Chrome, Edge or Firefox with WebGL2 and float colour buffers |
| Node | 24 or later (the golden traces are bit-exact and V8-version sensitive) |
| Type checker | `tsc` on PATH (not an npm dependency) |
| Static server | any; `python3 -m http.server 8768 --bind 127.0.0.1` |

One-time repository setup (not yet done in the current folder):

1. `git init`, then commit the tree as it stands.
2. Add a `.gitignore` with at least `.DS_Store` and `node_modules/`.
3. Add `"engines": { "node": ">=24" }` to `package.json`.
4. Choose a licence for the code and add `LICENSE`. Keep the CC BY-SA attribution for the captures in `raw/` (Wikipedia), for example in a `raw/README.md`.
5. Add a cross-platform launcher next to `start.bat`: a `start.sh`, or an npm script `"serve": "python3 -m http.server 8768 --bind 127.0.0.1"`.

## 2. Build order

Each phase lists the specification that owns it, the files it creates or changes, the tests that must pass, and its exit criteria. Phases 0–9 are the original plan; the full deliverables are in `ANALYSIS.md` B.15. Phases 10–16 record the passes built after that plan. Phase 17 is the release work that remains.

Every phase ends with `npm test` and `npm run typecheck` passing, apart from documented todos.

### 2.1. Original plan (ANALYSIS.md B.15, summarised)

| Phase | Owner | Main files | Exit tests |
|---|---|---|---|
| 0. Groundwork | B.13, B.15 | `package.json`, `clock.js`, `sim/pleasure-adapter.js`, seeded `response.js`, golden traces | `pleasure-regression` (state identity) |
| 0a. DOPAMINE.md port | DOPAMINE.md §9.8 | `response.js`, `dopamine.js`, `anatomy.js`, `brain.js` | `dopamine` |
| 1. Brain state and additions | §3, B.7 | `statetex.js`, shader migration, appended regions, `generateBrainExtra` | `geometry-brain` |
| 2. Kernel and brain graph | §4, §11 | `sim/kernel.js`, `sim/graph.js`, `sim/brainnet.js`, `sim/sensory.js`, `sim/stimuli.js`, `sim/scenarios.js` | `determinism`, `hud-static`, `brainnet` |
| 3. Body geometry and rendering | §2, §13 | `body/frame.js`, `body/geometry.js`, `body/generate.js`, `body/picking.js`, body pass | `geometry-body`, `safety` |
| 4. Somatic | §6 | `sim/somatic.js`, limb motion, `kneeJerk`, neural `hotObject` | `latency`, `somatic`, `switches` |
| 5. Autonomic and cardiorespiratory | §7 | `sim/autonomic.js`, `standUp` | `autonomic`, `pleasure-switched` |
| 6. Neuroendocrine | §9 | `sim/endocrine.js`, `stressor` | `endocrine` |
| 7. Enteric | §8 | `sim/enteric.js`, `meal` | `enteric` |
| 8. Neuroimmune | §10 | `sim/immune.js`, `infection` | `immune` |
| 9. Completion | §13, A.9 | interventions, safety audit, README and About | `interventions`, `scenarios`, full suite |

### 2.2. Passes after the plan

| Phase | Owner | Files | Tests | Exit criteria |
|---|---|---|---|---|
| 10. Simple HUD and styles | §8 of this file | `ui-simple.js`, `main.js`, `index.html`, `style.css` | `hud-simple` | Opens with the simple HUD; emotion and view independent; Detailed and Stars styles; choice remembered |
| 11. Body form, second pass | `BODY-FORM.md` | `body/geometry.js` (`FORM`, `bodySDF`) | `body-form` | Measures within the §7 table; skin field changes < 1.6 mm per mm near the skin |
| 12. Heart | `HEART.md` §2–§8 | `heart.js`, `body/heart-form.js`, `heart-ui.js`, `monitor.js`, heart parts of `generate.js` and `shaders.js` | `heart`, `heart-detail`, `monitor` | Beat in screen time at the model rate; ECG and monitor; close-up stars by tier; four-chamber section; structure names on hover |
| 13. Lungs and breathing | `LUNGS.md` §13–§14 | `Autonomic._resp` in `sim/autonomic.js`, `breath.js`, `body/airway-tree.js`, `lung-ui.js` | `lungs`, `breath`, `airway-tree`, `autonomic` | State table of LUNGS.md §13.1 met (Calm ≈ 10.5/min, Stress ≈ 18/min); one breath clock moves lungs, diaphragm, ribs and air particles; SpO₂ 97–99 % in every state |
| 14. Pulse and vascular tree | `PULSE.md` | `body/vessel-tree.js`, `pulse.js`, tree parts of `generate.js` and `shaders.js` | `pulse` | PULSE.md §12 state table (PTT ≈ 163 ms Calm); total light constant; < 1 % of tree stars outside the skin |
| 15. Close-up clarity | `CLOSEUP.md` | focus region and slab in `shaders.js`, close-up stars in `generate.js` | `closeup` | Close-up stars by tier (Medium +100k, High +200k, Ultra +300k); vessels, ganglia and nerves read as structures |
| 16. Camera navigation | §4–§5 of this file | `camera.js`, `camera-controls.js`, `view-pick.js` | `camera` | Every binding of §4.5 works; focus finds the surface under the cursor; reduced motion cuts |

### 2.3. Release work (to do)

| Phase | Work | Exit criteria |
|---|---|---|
| 17a. First impression | Show body-generation progress in the simple HUD. Move `generateBodyChunks` to a Web Worker, or give it a wall-clock budget instead of one 8-ms slice per frame | Body, Heart and Lungs views never show an empty screen without a message |
| 17b. Robustness | Handle `webglcontextlost` and `webglcontextrestored` by rebuilding GL resources from the CPU-side buffers | Sleep and wake of the computer keep the picture |
| 17c. Mobile | Make the view tab row scroll visibly or wrap below 760 px; check the monitor layout | No clipped control at 390 px width |
| 17d. Public default | Public links open with `?scenario=none` (Calm) | — |
| 17e. Tests | Pin Node (§1); consider a 1e-12 relative tolerance in the golden comparison | Suite green on the pinned Node |
| 17f. Release | §9 of this file | — |

## 3. Definition of done for every change

1. The owning research section is updated first when physiology changes, with source, species and confidence; design choices are tagged `[model]`.
2. New constants live in the module's `PARAMS` table with unit and owner.
3. DOM-free modules still import in Node.
4. No `Math.random`, wall-clock time or frame time inside the simulation (`sim/graph.js` header, rule 9).
5. Every new light source that can change is registered with the photosensitivity limiter, and reduced motion is handled.
6. Tests added or updated; known gaps recorded as `todo` with the measured value.
7. `npm test` and `npm run typecheck` pass.
8. Visual check matrix of §9.2 passed for visual changes.

## 4. Camera navigation specification

No research document owns the camera beyond `ANALYSIS.md` §13.11 (distances, near and far planes). This section is the specification. Code: `src/camera.js` (maths, no DOM), `src/camera-controls.js` (input), `src/main.js` (`VIEWS`, `CAMERA`).

### 4.1. Frame and state

- Render units: `MM = 0.01` units per millimetre (1 unit = 10 cm), in the MNI body frame with z up. The body faces +y and its right side is +x.
- State: the pivot `target`, turntable angles `yaw` and `pitch`, and `distance`. The eye is `target + distance · dir(yaw, pitch)` with `dir = (cos p · sin y, cos p · cos y, sin p)`, and it always looks at the pivot, so the pivot is the screen centre. `yaw = 0`, `pitch = 0` is the front view.
- The pitch is clamped to ±(π/2 − 0.002), so the turntable never flips over the poles.

### 4.2. Constants

| Constant | Value | Owner |
|---|---|---|
| Vertical field of view | 0.55 rad; widened on narrow screens (aspect < 1.2) up to 1.4 rad so the subject still fits across | `main.js` `CAMERA`, `camera.js` |
| Distance limits | 0.9 to 45 units (body mode); 0.9 to 7 (brain only) | `CAMERA` |
| Near / far plane | near = 0.01 · max(1, d / 4); far 150 | `CAMERA` (§13.11) |
| Orbit gain | yaw 0.0045, pitch 0.0035 rad per CSS px | `camera.js` `NAV` |
| Look gain (fly mode) | 0.0035 rad per px | `NAV` |
| Release inertia | cap 0.05 rad per 60-Hz frame; decays as e^(−5·dt) | `NAV`, `update()` |
| Wheel zoom smoothing | τ = 0.07 s; a mouse notch ≈ 12 % | `NAV`, `zoomSmooth` |
| Wheel gains | mouse 0.0011, pinch 0.01 per delta unit; line 33 px, page 400 px | `camera-controls.js` `WHEEL` |
| Fly speed | 0.3 × pivot distance per s; × 3 with Shift | `NAV` |
| Frame margin | 1.12 × the bounding sphere | `NAV` |
| Arrow step | 15° | `NAV.stepAngle` |
| Fly-to easing | k = 1 − e^(−3.5·dt) per frame; distance eased in log space; lands exactly within 1e-3 | `update()` |
| Auto-rotation | 0.03 rad/s after 2.5 s without interaction; ÷ 3 under reduced motion | `CAMERA.spin`, `update()` |
| View change rate | one per 0.8 s; later requests queue, the last wins | `CAMERA.viewGapS` |
| Double-click focus | flies the picked point to the centre at 0.45 × the current distance | `camera-controls.js` `FOCUS` |
| Click vs drag | a press moving < 6 px is a click; double-click within 350 ms; touch tap tolerance 24 px; long press 500 ms | `CLICK` |

### 4.3. Views

| Key | Target (units) | Distance | Yaw | Pitch | Notes |
|---|---|---|---|---|---|
| `whole` | brain centre | 3.6 | −0.87 | 0.30 | Whole brain |
| `cutaway` | (0, −0.12, 0) | 3.2 | −1.45 | 0.12 | Left hemisphere removed at the midline |
| `dopamine` | (0, −0.06, −0.04) | 3.0 | −0.95 | 0.28 | Cortex faded right down |
| `wholeBody` | (0, −0.2, −7.9) | 35 | −0.35 | 0.10 | |
| `upperBody` | (0, 0, −2.46) | 13.6 | −0.35 | 0.10 | Default body view |
| `headNeck` | (0, 0.1, −0.4) | 6.7 | −0.5 | 0.15 | |
| `thorax` | (−0.1, 0, −3.3) | 6.7 | −0.25 | 0.10 | |
| `heart` | (−0.25, 0.15, −3.45) | 3.0 | −0.45 | 0.12 | Everything else dims (HEART.md §5) |
| `lungs` | (0.62, −0.1, −3.3) | 6.0 | −0.3 | 0.08 | Everything else dims (LUNGS.md §7.6) |
| `abdomen` | (0, 0.1, −5.9) | 8.6 | −0.25 | 0.10 | |
| `torso` | (0, 0, −4.6) | 14.3 | −0.35 | 0.10 | |
| `spine` | (0, −0.6, −4.3) | 15.9 | π | 0.10 | From behind |
| `rightArm` | (2.2, −0.2, −5.5) | 17.5 | 0.6 | 0.10 | |
| `rightLeg` | (0.9, 0, −12.0) | 20.4 | 0.45 | 0.10 | |

### 4.4. Behaviours

- **Orbit follows the hand.** A drag right turns the model right (yaw grows); a drag down tilts its front down (pitch grows). This is the convention of Blender, Maya, 3ds Max and Sketchfab. The signs were reversed before 6 November 2026.
- **Zoom about a point.** Eye, pivot and distance scale about the world point under the cursor, so that point keeps its pixel. At the near limit the camera keeps moving forward along the ray (the pivot travels with it), so it can pass into the body. At the far limit zooming out stops. A point behind the eye falls back to zooming on the pivot.
- **Focus** (double-click, double tap) slides the view to the picked point without turning.
- **Turn round a point** (Alt + click, middle click) keeps the eye where it is and makes the picked point the pivot.
- **Fly mode** (Shift + F): drags turn the view about the eye; W A S D move, Q E down and up. A view button, a framing key or Esc ends it.
- **Reduced motion.** Flights, framing and view changes cut instead of easing, and the renderer cross-fades over 0.3 s. Wheel zoom applies at once.

### 4.5. Input bindings

| Action | Mouse | Trackpad | Touch | Keys |
|---|---|---|---|---|
| Orbit | left or middle drag | click and drag | one finger | arrows, numpad 4 6 8 2 (15° steps) |
| Pan | right drag; Shift or Ctrl + drag; Shift + middle drag | two-finger scroll | two fingers | Shift + arrows |
| Zoom | wheel; Ctrl + middle drag; Alt + right drag | pinch (Ctrl + wheel) | pinch | `+` `−` |
| Focus | double-click | double-click | double tap | — |
| Pivot | Alt + click, middle click | Alt + click | — | — |
| Views | — | — | — | numpad 1 3 7 front, right, top; Ctrl for the opposite; Alt + 1 3 7 without a numpad; numpad 9 the other side |
| Frame | — | — | — | Home: everything; `.` or F: the last focused part (the full HUD keeps F for full screen) |

Wheel source detection (`wheelKind`): Ctrl + wheel is a pinch. A non-pixel `deltaMode` is a mouse. Chrome and Safari report a trackpad with `wheelDeltaY = −3 · deltaY` exactly. A horizontal component means a trackpad. A stream keeps its kind while events follow within 300 ms.

Key ownership: camera keys never take the HUD keys (`P`, `1`–`3`, Space, `V`, `H`, `I`). Nothing is taken while a text field has focus, and arrows stay with sliders and lists.

## 5. Picking specification

### 5.1. Depth under the cursor (`src/view-pick.js`)

There is no depth buffer, so the depth is read from the stars:

1. Collect the drawn star sets: brain neurons, the dopamine system and the extra nuclei (all without the cutaway half), and the body points in body mode.
2. Keep the stars inside a cone of 7 px around the ray (`VIEW_PICK.conePx`), beyond the near plane.
3. Weight each star by its flux (at least 0.05) × (1 − 0.7 · r² / r²max), so centre stars count more.
4. Bin the stars by distance along the ray, with bin width = 0.012 × camera distance (at least (tMax − tMin) / 4095).
5. Smooth the histogram with a [0.5, 1, 0.5] kernel.
6. Take the first bin that reaches 35 % of the peak, then climb to the top of that layer.
7. The depth is the weighted mean distance of that bin and its two neighbours.
8. With fewer than 3 stars, retry with the cone 3 × wider. If that fails too, use the point on the plane through the pivot facing the camera.

This rule finds the heart wall through the chest and the cortex rather than the brain's centre.

### 5.2. Stimulus sites (`src/body/picking.js`)

| Sense | Rule |
|---|---|
| Touch, pain, temperature | Sphere-trace the skin field (≤ 64 steps, stop at 0.5 mm), then snap to the nearest valid site within 30 mm through a 10-mm hash grid |
| Proprioception | Tendon and joint pick spheres of radius 25 mm |
| Interoception | The ray ignores the skin and hits organ and receptor volumes |
| Special senses | Hit volumes of the eyes, ears, nose, tongue and labyrinth at 1.5 × drawn size |

Content rule (ANALYSIS.md §1.10): the S4–S5 perianal band, perineal sites and the pelvic-floor field are never pickable; `dermatome.S3` is pickable only from posterior views.

## 6. Render reference

`ANALYSIS.md` §13 and B.7 define the passes, budgets and texture layouts. The formulas below are the ones the shaders implement (`src/shaders.js`, `src/renderer.js`). They are needed to reproduce the look without copying the code.

### 6.1. Passes and targets

1. Background: near-black, slightly blue-grey, `(0.0016, 0.0019, 0.0028)` plus a soft central lift `(0.0018, 0.0021, 0.0032) · e^(−2.2·|q|²)`. Pure black makes the stars look pasted on.
2. Neuron stars and the extra brain nuclei.
3. Body points (nine tissue classes).
4. Dopamine system: cell bodies, axon bundles, release sites.
5. Lantern glows of the dopamine terminal fields.
6. Bloom: dual filter, 4 levels (Low), 5 (Medium), 6 (High, Ultra).
7. Composite: tonemapping and output.

All scene passes add light into an HDR float target. There is no depth test and nothing is opaque.

### 6.2. Star point-spread function

For a sprite coordinate `d = gl_PointCoord − 0.5` and `r² = |d|²`:

```
profile = (exp(−12.5 r²) + 0.06 exp(−3 r²)) · clamp(1 − 4 r², 0, 1)
size    = clamp(uPx · (2.3 + 1.2 · log2(1 + flux)), 2, uMaxPt)      // brain neurons
peak    = uGain · uZoom · 16 / size²                                 // energy-conserving
colour  = base · flux · peak · profile
```

The light of a star stays the same when its sprite grows. A larger sprite is dimmer per pixel. Brain neurons twinkle by ±10 % at 0.2–0.6 Hz, desynchronised per star, so the twinkle never reads as a flash.

### 6.3. Lantern profile

```
g = (0.85 exp(−28 r²) + 0.15 exp(−7 r²)) · clamp(1 − 4 r², 0, 1)
```

The soft core and the wide halo carry about 85 % and 15 % of the light.

### 6.4. Bloom

- **Downsample:** a 5-tap filter, `(4·centre + 4 diagonals) / 8`.
- **Upsample:** an 8-tap tent, `(4 edge taps · 1 + 4 diagonal taps · 2) / 12 · weight`.

### 6.5. Composite

```
c  = scene + bloom · uBloomStr
c  = mix(previous frame, c, uMix)                 // reduced-motion cross-fade
c *= uExposure
l  = luminance(c)                                  // Rec. 709 weights
c  = mix(vec3(l), c, 0.35 + 0.65 · smoothstep(0.004, 0.12, l))   // mesopic desaturation of dim light
c  = ACES(c) = clamp(c(2.51c + 0.03) / (c(2.43c + 0.59) + 0.14), 0, 1)
c *= 1 − 0.45 · |uv − 0.5|²                        // vignette
c  = c^(1/2.2) + dither of ±0.5/255
```

The mesopic step is why faint amber halos read as warm light rather than neon.

### 6.6. Body brightness laws (`renderer.js` `PARAMS`, `shaders.js` `PARAMS`)

| Law | Value | Owner |
|---|---|---|
| Flux per tissue class × mean neuron-star flux | skin 0.15, organ 0.38, muscle 0.10, bone 0.08, cord 0.5, nerve 0.30, ganglion 0.5, enteric 0.2, vessel 0.1 | §13.3 |
| Class gains | normalised to the High tier: gain = (reference count / drawn count)¹ | B.5 |
| Body zoom law | (3.6 / d)^1.0 | §13.3 |
| Brain flux in body views | × (1 + 0.4 · smoothstep(5, 8, d)) | §13.3 |
| Brain LOD | below 150 px brain span, draw 45 % of the shuffled buffer at flux × 1/0.45 | §13.4 |
| Network ghost | 8 % flux, desaturated | A.5, §13.10 |
| Display fade | 0.8 s; reduced-motion camera cut 0.3 s | A.5, §13.11 |
| Torso attenuation | e^(−path / 150 mm) inside an elliptic cylinder | §13.3 |
| Skin facing | mix(0.35, 1, smoothstep(−0.3, 0.4, n·v)) × (0.6 + 0.4·\|n·v\|^0.5) | §13.2 |
| Stream shimmer | flux × (1 + 0.6 · mean activation) | §13.8 |
| Packets | Gaussian along the path, cut at ±3σ | §11.8 |
| Network colours (CCT K, Duv) | afferent 13,000 / 0; somatic efferent 6,000 / 0; sympathetic 10,000 / −0.020; parasympathetic 6,000 / +0.0125; enteric 8,500 / +0.020; endocrine 5,500 / −0.0175; immune 13,000 / +0.015; structural 7,500 / 0 | §13.5 |

### 6.7. Detailed and Stars styles

The simple HUD offers two body styles (`renderer.js` `PARAMS.style`, user decision of 6 November 2026).

**Detailed** draws every generated star at 0.8 × point size and gives each class `boost` × its earlier light, spread over 1 / `keep` × more stars. Colours follow anatomy atlases:

| Element | Colour |
|---|---|
| Brain | pink-lavender (`DETAILED_NEURON` cool (0.9, 0.82, 1.0), warm (1.0, 0.84, 0.94)) |
| Cord and nerves | yellow |
| Enteric nerves | yellow-green |
| Muscle | red-brown |
| Bone | ivory |
| Vessels | arteries red, veins blue; capillaries from red to blue by saturation |
| Organs | heart red, lungs pink, liver red-brown, spleen purple, kidneys maroon, bladder pale yellow |
| Dopamine | always amber (2,300 K) |

**Stars** draws a random `keep` share of each class at full per-star flux, which reproduces the earlier look.

| Class | skin | organ | muscle | bone | cord | nerve | ganglion | enteric | vessel |
|---|---|---|---|---|---|---|---|---|---|
| `keep` | 1/3 | 17,600/56,400 | 2/3 | 2/3 | 2/5 | 1/3 | 1/2 | 1/2 | 2/3 |
| `boost` | 3.4 | 1.6 | 1.2 | 1.2 | 1.6 | 2.0 | 1.6 | 1.4 | 1.2 |

The heart keeps its own share (2,400/39,600) with 0.8 × the organ flux. The vascular tree is drawn in Detailed only.

### 6.8. Hand-tuned values

These values were chosen by eye in the browser (`[model]`, "browser check"). They are the ones to change for brightness; record any change with its reason.

| Value | Setting | Owner |
|---|---|---|
| Neuron gain | 0.05 | `main.js` `tune.neurons` |
| Dopamine bathing / somata / axons / release | 0.3 / 0.7 / 0.22 / 0.35 | `tune` |
| Lanterns | 0.03 | `tune.lanterns` |
| Exposure | 1.1 | `tune.exposure` |
| Bloom strength | 0.8 | `tune.bloom` |
| Brain tissue attenuation λ | 0.6 | `tune.lambda` |
| Body pass gain | 6 (at 1 the body stayed invisible at body-view distances) | `tune.body` |
| Limiter amplitudes | packets 0.25, body 0.12, lanterns 0.3 of maximum luminance; packet radius 5 px | `main.js` `LIMIT` |
| Dopamine climax wave | 55 mm/s, amplitude 1; contraction pulses 80 mm/s, amplitude 0.5; width 5 mm + 0.12 × radius; push 1.6 mm; rise 0.35 s; fades between 70 and 115 mm | `main.js` `WAVE` |

To tune live, change `window.__brain.tune` in the browser console. The next frame uses the new value. Copy the final value back into `main.js`.

## 7. Adaptive quality specification (`src/performance.js`)

**Starting tier from the GPU name** (`WEBGL_debug_renderer_info`):

| Tier | GPU names |
|---|---|
| 0 (Low) | software renderers (SwiftShader, llvmpipe) |
| 1 (Medium) | integrated GPUs (Intel, Mali, Adreno, PowerVR, Apple GPU) and unknown names |
| 2 (High) | GTX 960–1080, GTX 16xx, RX 470–590, Vega, Quadro, Apple M-series, Arc, and other GeForce and Radeon |
| 3 (Ultra) | RTX 20xx and later, RX 6000–7000, Radeon Pro W, Apple M Pro, Max and Ultra, Arc A7 |

The tier is then capped at Medium for ≤ 4 CPU threads, ≤ 4 GB memory or a mobile device, and lowered one step on screens above 4K. Points are generated one tier above the start, so upgrades need no rebuild.

**Adaptive control:**
- Measure frame times over 1.5-s windows and take the median. Estimate the refresh rate from the fastest 10 % of frames.
- Ignore hidden tabs, and ignore the first 2.5 s after load.
- **Slow** means below 50 fps, with the GPU busy (> 12 ms) when a GPU timer exists. Then lower the render scale by 0.15 (not below 0.6) while it is above 0.7, otherwise drop one tier. After a downgrade, block upgrades for 12 s.
- **Fast** means above 0.92 × refresh, with GPU time < 45 % of the frame budget. After 3 fast windows in a row, raise the scale by 0.1 up to the tier's scale, then the tier.
- Wait 2 s between steps. A tier chosen by the user locks the controller.

## 8. Simple HUD specification (`src/ui-simple.js`)

Decided by the user on 5–6 November 2026. The simple HUD is the default; `?advanced=1` opens the full HUD.

| Element | Behaviour |
|---|---|
| Emotion: **Calm** | Stops every scenario. Sets the kernel input `relax = 1` while nothing plays: slow, deep breathing (≈ 10.5/min × 0.62 L) |
| Emotion: **Stress** | Plays `stressor`. Switches to whole-body mode if needed, because adrenaline and cortisol need the body; the view stays. The stress circuit (amygdala, hypothalamus, brainstem alarm centres, insula, cingulate) turns blue and brightens with adrenaline, and the rest of the brain dims. Returns to Calm when the scenario ends |
| Emotion: **Pleasure** | Plays `pleasure` in demo mode, without its fly-to. A display-only wave leaves the midbrain dopamine system at the climax, with smaller waves at each contraction |
| View | Brain (`whole`), Cutaway, Dopamine, Body (`upperBody`), Heart, Lungs. A body view switches to whole-body mode. An emotion never moves the camera, and a view never changes the emotion |
| Style | Detailed (default) or Stars; remembered in `localStorage` under `brain-system.style` |
| Quality | Auto (§7) or a fixed tier |
| Pause | Button or `P`. Keys `1`, `2`, `3` choose Calm, Stress, Pleasure |
| Readouts | A short story in plain words and one meter with its percentage (stress hormones or dopamine). No other numbers, except the patient monitor |
| Patient monitor | In the Body, Heart and Lungs views: ECG and HR, arterial pressure, PLETH with SpO₂ and PTT, respiration, capnogram with EtCO₂, temperature, adrenaline and cortisol. Conventional bedside colours; values outside the alarm limits change colour and never flash (`monitor.js`) |

## 9. Release procedure

### 9.1. Automated checks

```bash
node --version          # 24 or later
npm test                # all pass apart from documented todos
npm run typecheck       # no errors
```

When a model change was intentional and the golden traces differ, re-record them with `UPDATE_GOLDEN=1 node --test test/pleasure-regression.test.mjs`. Name the change in the commit message.

### 9.2. Visual check matrix

Serve the folder and open it in Chrome and in one other browser.

| Check | Pass condition |
|---|---|
| Calm, Stress, Pleasure | Story and meter change; Stress turns the stress circuit blue; Pleasure shows the climax wave |
| Brain, Cutaway, Dopamine, Body, Heart, Lungs | Each view frames its subject; Heart and Lungs dim the rest |
| Detailed and Stars | Both styles render; the choice survives a reload |
| Low and High tiers (`?quality=low`, `?quality=high`) | No missing passes; body appears |
| Camera | Orbit, pan, zoom to cursor, double-click focus on the heart through the chest, fly mode, Home |
| Reduced motion (system setting) | Flights cut with a cross-fade; no auto-rotation or limb motion |
| Phone width (390 px) | Every control reachable |
| `?safetyMonitor=1` | No limiter violations reported during Stress and Pleasure |
| `?advanced=1` | Full HUD opens; switches, an intervention and one stimulus work |
| Console | No errors |

### 9.3. Publish

1. Update `README.md` for any user-visible change.
2. Commit, then tag the release with its date, for example `git tag 2026-11-09`.
3. Deploy the folder as static files (GitHub Pages, Netlify or Cloudflare Pages). There is no build output: publish `index.html`, `style.css` and `src/`. `research/`, `docs/`, `test/` and `raw/` are optional.
4. Use `?scenario=none` in public links.
5. Browsers cache ES modules, so tell users to hard-reload after an update. A cache-busting query on the module entry (`src/main.js?v=<tag>`) is an option, but every relative import would need it too, so a hosting header (`Cache-Control: no-cache` on `src/`) is simpler.

## 10. Open questions

From `ANALYSIS.md` B.16, still open:

- A "vary seed" option to show trial-to-trial variability.
- Whether Restart (habituation reset) and Repeat (habituation kept) are clear without subtitles.
- The full HUD on phones: whether some right-column dropdowns merge into tabs below 760 px.
- The region texture width once regions grow beyond 128.
- Packing half-float uploads to `Uint16Array` if profiling shows the upload matters.
- Dopamine outside the pleasure scenario: a second wake condition if other stimuli gain a phasic dopamine input.

New since the plan:

- Whether the camera specification of §4 should move into `ANALYSIS.md` §13.11 so that every number has a research owner.
- Whether the hand-tuned values of §6.8 should get a research owner, or stay `[model]` with this table as their record.

## 11. Corrections to the earlier plan

- `ANALYSIS.md` B.15 ended with "Every phase ends with `graphify update .` from `C:\Users\User\projects\galaxy`". That Windows path belongs to an earlier workspace, and the line named no test gate. On 9 November 2026 it was replaced: every phase ends with `npm test` and `npm run typecheck` passing, and where the project knowledge graph (`graphify`, used to locate the captures in `raw/`) is in use, `graphify update .` follows from the folder that holds `graphify-out/`. The same path was removed from the working instructions in §11 and A.10. Records of graph checks made during the research were left as they were.
- Several research sections cite model-check prototypes kept in a Windows temporary scratch folder (`C:\Users\User\AppData\Local\Temp\claude\…\scratchpad\…`, for example ANALYSIS.md §11 and §12, DOPAMINE.md §11). Those scripts are not in the repository, so the checks cannot be re-run from it. If they still exist, copy them into a `research/checks/` folder and update the references.
- The first analysis of this project (6 November 2026) counted 37 test files. There are 33.
