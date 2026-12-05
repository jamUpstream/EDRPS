# Epic Duel

**Rock Paper Scissors on a floating stone arena.** Pick a move against the CPU and watch two pixel-rendered stone hands summon competing weather, clash in midair, and finish the round as the arena comes apart beneath them.

![Blue and orange stone fists facing off above a fractured floating arena](docs/media/epic-duel-cover.webp)

*AI-generated cover illustration.*

## Gameplay screenshots

<p align="center">
  <img src="docs/media/desktop-showcase.png" width="590" alt="Desktop gameplay showing the CPU's Cross Blades showcase over the arena">
  <img src="docs/media/portrait-finale.png" width="180" alt="Portrait gameplay showing the winner above the collapsing arena during the final celebration">
</p>

*Desktop showcase and portrait finale, captured in the game.*

## Play

Choose **Easy**, **Normal**, or **Hard**, pick your hand, and set the match length to **best of 3, 5, or 7**. The CPU varies its move strategy with difficulty and randomly picks a hand model and handedness for each duel. The floor keeps its scars from round to round, collapses at match end, and rebuilds when you select Play Again or Main Menu.

Finish duels to earn coins. Wins have better odds of a large payout. Visit the **Hand Shop** from Match Setup to unlock Voxel, Crystal, Spirit, or Titan and switch between your owned models. The shop, wallet, and equipped hand are saved in this browser.

| Action | Controls |
| --- | --- |
| Pick Rock, Paper, or Scissors | Click or tap a move. Use **R**, **P**, or **S** on desktop. |
| Watch the round at 2× speed | Hold **Space** or press and hold the playfield. Release to return to normal speed. |
| Rotate the arena in Match Setup | Drag or swipe horizontally. Use **←** and **→** when the arena has keyboard focus. |
| Mute or unmute | Select **Sound** to control effects and quiet background music. The game saves this setting. Music starts when the page opens if the browser allows autoplay, or on the first interaction. |

The game supports portrait and landscape play, with adaptive rendering that targets 30 fps. It respects the system reduced-motion setting by softening shakes and flashes.

## Run locally

You’ll need Node.js 22.12 or later and a browser with WebGL 2.

```sh
git clone https://github.com/jamUpstream/EDRPS.git
cd EDRPS
npm ci
npm run dev
```

Open the local URL printed by Vite. To play on a phone on the same network, run `npm run dev -- --host` and open the network URL printed by Vite.

## Test and build

```sh
npm test
npm run build
npm run preview
```

Publish the contents of `dist/` on any static HTTP host. Asset paths are relative, so the build works at a site root or in a subfolder. The browser build bundles its assets locally and synthesizes sound with Web Audio. It runs without an internet connection when served from your machine.

## Install and play offline

Open the production build on HTTPS or localhost. Use your browser’s install option or **Add to Home Screen** where supported. Open the game online once to cache the arena, shop, and effects for offline play. `npm run preview` serves the production build locally so you can test installation and caching. [Browser installation requirements](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)

## Project layout

| Files | Responsibility |
| --- | --- |
| `src/game.ts` | Match rules, scoring, and CPU move strategy |
| `src/round.ts`, `src/fight.ts` | Round timing, 2× simulation, and fight choreography |
| `src/scene.ts`, `src/arena.ts` | Three.js scene, camera, hands, and destructible floor |
| `src/pixel-stage.ts`, `src/render-budget.ts` | Pixel rendering and automatic effect scaling |
| `src/audio.ts`, `src/ui.ts` | Procedural sound and game interface |

## Credits

Weather and impact sprite atlases use the MIT-licensed Pixel VFX Codex renderer and effect definitions. This repository includes the vendored sources and upstream license. [Pixel VFX Codex source commit](https://github.com/888wing/pixel-vfx-codex/tree/7636ee640563ecdb018e3afb6e8a92f260e4f4bc) · [Upstream license](public/third-party/pixel-vfx-codex-LICENSE.txt)

Run `npm run vfx:bake` to regenerate the effect atlases or `python tools/bake-ui.py` to regenerate the pixel lettering and icons.
