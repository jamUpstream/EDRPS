# Rock Paper Scissors: Epic Duel

Build an offline-capable browser game in `G:/Pixel vfx` with strict TypeScript, Vite, Three.js as the sole runtime dependency, and Vitest for pure logic. Use relative build paths (`base: './'`) and verify the production build under a nested static URL. Keep hosting portable. Generate all geometry and audio procedurally. Bundle everything the browser needs locally.

## Visual direction

Stage the duel on a fractured stone diorama against a dark sky. Apply the Pixel VFX Codex's 2.5D rendering approach across the playfield: a low-resolution pixel grid, a 30° orthographic angle, 4×4 Bayer dithering, stepped colour, and hard cast shadows. Keep the Stone hands compact so their poses read and effects have room around them. Use saturated blue on the player's left and ember orange on the CPU's right. Match the pixel treatment in the menu lettering, move icons, score pips, and panels. Frame both hands clearly in portrait and landscape, and reserve the strongest colour and camera movement for event reveals and hits. Keep score and utility controls at the top and moves at the bottom. Measure the HUD height to position the temporary attack title beneath it. The menu opens over the idling hands and scrolls on short viewports.

## Pixel VFX integration

Use the actual Pixel VFX Codex effect definitions and software renderer from commit `7636ee6`. Start with `shockwave` and `fire-explosion` for impacts, `thunder-strike` and `wind-vortex` for showcase weather, and `spatial-sweep` and `ice-shatter` for the finisher and blizzard. Confirm at the relevant milestone that the effect reads clearly on the arena and that its transparent frames omit the Codex diorama. Preserve the upstream MIT license and third-party notices. [Upstream source and license](https://github.com/888wing/pixel-vfx-codex/tree/7636ee640563ecdb018e3afb6e8a92f260e4f4bc)

Generate compact transparent sprite atlases from the vendored definitions and render them with nearest-neighbour filtering in Three.js. Place them at world-space event and impact anchors. Use procedural 3D geometry for depth, floor rings, debris and the hands. Sample the atlases from the same simulation clock as the action so held speed-up and hit-stop agree with the pixel animation. Aim for 30 fps on low-end phones by scaling render resolution and secondary particles as frame times rise. Keep phase timing, hit cues and player controls consistent across quality levels.

## Architecture

- `main.ts` owns input, settings and app lifecycle. `game.ts` owns pure rules, CPU history and match state. Difficulty changes CPU picks only. Easy is mostly random and Hard counters patterns.
- `scene.ts` owns the renderer, camera and resource disposal. `hands.ts`, `arena.ts`, `forms.ts`, `weather.ts`, `particles.ts`, `powers.ts` and `aura.ts` implement the procedural scene and effects.
- `round.ts` directs a cancellable timeline. `fight.ts` produces bounded clash paths and tracks recent styles. `tween.ts` supplies interpolation for camera and hand poses. A simulation clock handles hit-stop and hold-to-2× without changing the order of cues.
- `ui.ts`, `menu.ts` and `settings.ts` handle responsive DOM controls, HUD and local persistence. `audio.ts` synthesizes cues through WebAudio. Keep decorative overlay layers pointer-transparent and bind hold controls at the window level.

## Milestones

### (a) Scene, arena and idle hands

Set up the Vite project, render the arena and two procedural low-poly hand rigs in idle poses, and establish camera framing for desktop and portrait. Verify that both hands and the arena read clearly at each size.

### (b) Rules, tests, menu and HUD

Implement match rules, difficulty-based CPU picks, persisted difficulty, handedness and best-of settings, and the initial menu, score HUD and match-end overlay. Add Rock, Paper and Scissors buttons and R/P/S shortcuts. Accept a move immediately without a countdown. Keep score changes tied to the round result banner. Test move outcomes, draws, match progression and CPU picks with deterministic randomness.

### (c) Showcases, world events and charge forms

Build the round director with an intro, at least four seconds each for the player and CPU showcases at normal speed, then about three seconds of joint charge. Choose one event per side, with distinct choices in the pair and no event reused from the previous round. Build Meteor Rain, Thunderstorm, Void Eclipse, Tornado, Blizzard, Earthquake and Volcano. Give each its own particles, lighting and sky blend, with audio cue hooks for milestone (f). Add the orbiting rock core, translucent paper blade and crossed scissors blades. Show the player form and event in a large blue pixel title, then reveal the CPU form and event in orange with a short camera shake.

### (d) Brawl, shockwaves, finisher and ragdoll

Launch both hands into a 9–12-hit brawl. Build Clash Rally, Orbit Duel, Sky Dive, Pendulum, Spiral Rush and Hit and Run, and exclude the two most recent styles when picking the next one. Use quick recoils, short hangs and accelerating dashes, with the loser pushed toward their side. Layer the Codex impacts with blast spheres, camera-facing and floor rings, bolts, sparks and debris. Add streaks, shake, flash, hit-stop and FOV kicks. Finish with a punch, chop or cut and a procedural ragdoll throw. Throw both hands on a draw. Test every planner style for hit count, finite coordinates, floor clearance, arena bounds and recent-style exclusion.

### (e) Arena destruction, show-off, respawn and hold-to-speed-up

Keep cracks and chunk damage between rounds, limit early shattering and complete destruction at match end. Show the winner facing the camera, with a longer match-end celebration, confetti and fireworks. Reset and fly both hands home for the next round or match. Implement pointer and Space hold for 2× with a visible badge and release handling. Preserve clicks on interactive controls. Verify that Menu and Play again cancel an active timeline and clear its effects.

### (f) Audio, mobile polish and README

Synthesize risers, whooshes, hit booms, event cues, crumble and fanfare. Persist mute and reflect it on load. Verify touch and keyboard flows, reduced-motion behaviour, adaptive effects, HUD and showcase title alignment, portrait and landscape, and 480 px and 640 px tall menus. Run the production build and verify it works from a nested static path. Document how to run, test and build the project, and credit Pixel VFX Codex.

## Approval and verification

Wait for plan approval before milestone (a). At each milestone, verify the available flows and inspect screenshots at desktop and portrait phone sizes. Summarize the changes and how to run the workspace. Stop and wait for approval before starting the next milestone.
