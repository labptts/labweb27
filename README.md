# LAB site

Home page of the LAB studio: a curved wall of projects in a 3D location, with the caterpillar crawling along as the wall is scrolled sideways.

```
npm install
npm run dev      # local site with live reload
npm run build    # production build in dist/
npm run preview  # serve dist/ locally
```

- `index.html`, `src/styles.css`: page shell.
- `src/projects.js`: the showreel and the films on the wall: name, poster, video file and type.
- `public/posters/`: tile pictures, WebP 1024 x 576. The videos are not in this repository: they are in the public Selectel bucket `labportfolio`.
- `src/i18n.js`: all site texts in English and Russian. The language comes from `?lang=ru`, the last choice or the browser.
- `src/contact.js`: the contact page at `#contact`; its texts and awards are in `src/i18n.js`. `public/caterpillar.webp` is a Blender render of the mascot.
- `src/filter.js`: the type slider (All, Full AI, Hybrid VFX, Hybrid AI).
- `src/main.js`: layout, scroll, camera, input, draw loop. With `#shot` in the URL the loop is off and `window.lab.frame(now, dt)` draws one frame, for screenshots.
- `src/scene/caterpillar.js`: body, fur, face and crawl cycle of the mascot.
- `src/scene/scenery.js`: the location in four planes (meadow and pool; hills with trees; village; mountains and waterfall), modelled in code.
- `src/scene/light.js`: four lights (`day`, `sunset`, `blue`, `night`) with their sky, shadows, windows and fireflies. Every visit gets the next one; `?light=night` asks for a certain one.
- `src/scene/lens.js`: depth of field; blur sizes are set in `main.js`. On a weak graphics card only the scenery gets coarser (`pace` in `main.js`, current value in `data-quality` on the canvas); the project cards always keep the resolution of the screen.
- `src/scene/tricks.js`: click animations, one entry per trick; clicks cycle through them.

Three.js is pinned to 0.128.0: later versions change colour and light handling, and with them the approved look.

`.github/workflows/pages.yml` builds every pull request and publishes `main` to GitHub Pages as the test address. The page is marked `noindex` until launch.
