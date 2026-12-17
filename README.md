# Inside a plant cell

An explorable 3D plant cell for grade 7 life science, by Tideline Learning Studio.
Learners turn and zoom a cut-open plant cell, pick parts to learn what they do,
take the parts tour or the "Follow a protein" tour, try a 6-question find-it challenge,
compare with an animal cell, and print a worksheet with an answer key.

**Open `index.html` in a browser.** It runs from any static host, an LMS or a shared drive.
Opened straight from a file, everything works, but some browsers block web fonts from
files, so headings fall back to a system serif until it's served over http(s).

## What's here

| Path | What it is |
| --- | --- |
| `index.html`, `app.css` | The page and its styles (tokens only) |
| `src/content.js` | All learner-facing text: 12 parts, tour order, challenge questions |
| `src/scene3d.js` | The 3D cell, built from simple three.js shapes |
| `src/diagram2d.js` | The labeled 2D diagram shown when WebGL isn't available |
| `src/main.js` | Parts list, info card, tours, challenge markers, phone bottom sheet, toggles |
| `worksheet.html`, `worksheet.css`, `src/worksheet.js` | Printable worksheet built from the same content, with an answer key on its own page |
| `fonts/` | Fraunces and Inter (Latin subset, woff2), self-hosted, with their SIL Open Font License files |
| `dist/main.js`, `dist/scene3d.js`, `dist/worksheet.js` | The built bundles. `scene3d.js` holds three.js and loads only when the device can show WebGL. Committed, so no build is needed to run |
| `tokens.css`, `components.css`, `CLAUDE.md`, `scripts/check.cjs` | Copied from the Tideline brand kit. Project tokens are at the end of `tokens.css` |
| `scripts/test.cjs` | Behaviour test: framing, fading, picking, keyboard, screen reader text, tours, challenge, animal shape, phone sheet, reduced motion, 2D fallback, worksheet. Serves the pages over a local http server |

## Change and check

```bash
npm install
npm run build      # after any change in src/
npm run check      # Tideline brand check on index.html and worksheet.html
npm test           # behaviour test; add --shots shots/ for screenshots
```

three.js comes from npm and is bundled into `dist/scene3d.js`, so it's served from this
project, never a CDN. Add `?view=2d` to the address to see the flat diagram.

## Science sources

- OpenStax, *Biology 2e*, section 4.3 Eukaryotic Cells: https://openstax.org/books/biology-2e/pages/4-3-eukaryotic-cells
- Plant Golgi making cell wall materials: Driouich et al. (2012), *Frontiers in Plant Science* 3:79
- Central vacuole size: BioNumbers (Harvard), entry 108542
