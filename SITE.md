# Portfolio website

The live site at https://aadik1ng.github.io/ is published from the root of the main branch by GitHub Pages. No package installation or build step is needed to serve it.

## Active files

- `index.html`: the whole portfolio as one scroll-driven 3D scene (content, styles and scene code).
- `world.js`: the small Three.js scroll kit the page uses (renderer, camera path, scroll conductor).
- `assets/vendor/three-0.180.0/`: Three.js 0.180.0 and the few add-ons the kit imports, with its MIT license.
- `my_image.png` and `three.min.js`: used only by the older `portfolio.html`.

The libraries are served from this repository; Google Fonts (Fraunces, DM Sans, DM Mono) is optional and has system fallbacks. The site uses no API keys or backend. The `.nojekyll` file ensures GitHub Pages serves these static assets directly.

For local preview, run `python3 -m http.server 4173` from the repository root and open http://localhost:4173/.

Edit the active files above and push to main to publish. After changing `world.js`, bump its `?v=` query in `index.html` to avoid stale browser caches. `gmail-mcp/`, `daily-larper-uploader/`, the profile assets and workflows are separate and unaffected.
