# Borrowed Blade · 借剑

**Their blade. Your move.**

[Play in your browser](https://yorkiemakoto.github.io/borrowed-blade/) · [中文说明](README.zh-CN.md) · [Builds and deployments](https://github.com/yorkiemakoto/borrowed-blade/actions/workflows/pages.yml)

[![Two swordsmen face off on a stone platform above the water at sunset](docs/images/cover.webp)](https://yorkiemakoto.github.io/borrowed-blade/)

Borrowed Blade is a single-player 3D wuxia action game built with Three.js and MediaPipe. Catch a flying sword with an open palm, then swipe right to send it back. You can also play the entire game with a keyboard, mouse or touchscreen.

## Your first duel

The interface is in Chinese. Open the game in a WebGL 2 browser and **hold Space** to start. When the sword stops in front of your character on the left, **press →**. Watch for the red **危** warning from the second duel onward. Release your guard to duck under a sweeping strike.

| Action | Camera | Mouse or touch | Keyboard |
| --- | --- | --- | --- |
| Start and guard | Hold up an open palm | Press and hold | Hold Space |
| Catch a volley | Keep your palm open | Keep holding | Keep holding Space |
| Return a blade | Swipe to your right | Swipe right | → or D |
| Dodge a sweep | Close your hand | Release | Release Space |
| Continue or retry | Close and reopen your hand | Use the result screen | Enter |

Choose a stage with the arrows on the title screen. Catch a blade in the last quarter-second to deal double damage. Four points of sword energy trigger a burst. Endless mode carries your health from one opponent to the next.

| 听雨峡 · Rain Gorge | 寒月台 · Moonlit Terrace |
| --- | --- |
| ![The gorge in a rainstorm](docs/images/rain.webp) | ![Snow around the observatory](docs/images/moon.webp) |

Press **P** or **Esc** to pause, **R** to restart, **M** for sound and **F** for fullscreen. In battle, **T** opens photo mode. Drag to orbit, scroll to zoom, click to focus and press **S** to save a PNG. The capture excludes the interface and camera preview.

![A volley of swords over a snow-covered arena in photo mode](docs/images/blades.webp)

### Optional hand tracking

Choose **隔空手势** and then **开启摄像头**. Face your palm toward the camera with your entire hand visible. A teal hand outline means your guard is up. Leave space on your right for the return stroke.

The camera is off by default. The web build fetches the tracker from the same site after video permission is granted. Inference runs in the browser. The game never requests microphone access, records video or uploads frames. Close the preview or switch tabs to stop the camera. Settings and high scores stay in local storage.

## Development

Use Node.js 24 and npm. The game ships with its art, fonts and hand model.

```sh
git clone https://github.com/yorkiemakoto/borrowed-blade.git
cd borrowed-blade
npm ci
npm run dev
```

Open [the local game](http://127.0.0.1:4173/). Refresh to rebuild from source.

| Command | Result |
| --- | --- |
| `npm run build` | Writes a self-contained `index.html`. Copy it anywhere and open it offline in Chrome. |
| `npm run build:pages` | Builds `dist/` with content-hashed art and on-demand hand tracking. |
| `npm run preview` | Serves the Pages build at [the project subpath](http://127.0.0.1:4173/borrowed-blade/). |
| `npm run build:fast` | Writes `.cache/preview.html` without the tracker for quick art iterations. |
| `npm test` | Runs the gameplay, gesture, geometry, animation and rendering tests. |
| `npm run test:builds` | Compares the two builds and checks the HTTP paths, assets, WebAssembly and model. |
| `npm run test:pages` | Runs a Chrome smoke test against `dist/`. Append `-- https://example.org/your-game/` to check a deployment. |
| `npm run test:browser` | Exercises the standalone build, touch controls, photo mode, all chapters and endless mode offline. |
| `npm run format` | Formats the source, tests, build scripts and workflow with Prettier. |

Build the corresponding target before running a browser test. Both suites use installed Chrome through Playwright and synthetic video. Recording gameplay with `npm run record` also requires FFmpeg with libx264 and the standalone build.

### Where to make changes

| Path | Responsibility |
| --- | --- |
| [src/main.js](src/main.js) | Scene initialization and frame loop |
| [src/game](src/game) | Duel rules, combat timing, camera and synthesized sound effects |
| [src/input](src/input) | Keyboard, touch, webcam lifecycle and gesture recognition |
| [src/actors](src/actors) and [src/blades](src/blades) | Character rigs, cloth, costumes, swords and scabbards |
| [src/world](src/world) | Terrain, buildings, foliage, weather and water |
| [src/render](src/render) and [src/effects](src/effects) | Lighting, reflections, post-processing and combat effects |
| [src/core](src/core) and [src/ui](src/ui) | Mesh utilities and asset loading, HUD and photo mode |

## Deploy with GitHub Actions

For a fork, enable Actions and select **Settings → Pages → Build and deployment → Source → GitHub Actions**. Push to `main` or select **Actions → Test and deploy → Run workflow** on `main`.

The [workflow](.github/workflows/pages.yml) checks formatting, runs unit tests, builds both targets and checks every hosted asset against the standalone release. The two WebGL tests run separately on a machine with graphics acceleration. Pull requests run the same checks. Only successful builds on `main` can publish `dist/` to GitHub Pages. The deployment job uses GitHub's built-in token and needs no personal access token.

## Contributing and license

For a gameplay change, include a regression test. For a visual change, include a screenshot from the affected stage and mention the quality setting. Run `npm test` and `npm run format:check` before opening a pull request.

Original code is available under the [MIT License](LICENSE). Third-party libraries, model data, font subsets, textures, scans and terrain data retain their own terms. See [asset credits](licenses/credits.txt) and [third-party notices](licenses/). Both game builds include the notices.
