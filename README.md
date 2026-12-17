# Inside a plant cell

An explorable 3D plant cell for grade 7 life science, by Tideline Learning Studio.

**Live sample build:** https://jettonmeador.github.io/plant-cell-3d/

![The cut-open 3D plant cell, with the parts list and info card beside it](docs/screenshot.png)

Learners can:
- turn and zoom a cut-open cell, and pick any part to see what it does;
- have each card read aloud;
- take the parts tour or the Follow a protein tour;
- try a 6-question find-it challenge and copy their results into the class LMS;
- compare with a rounder animal cell.

Teachers get a [one-page teacher guide](https://jettonmeador.github.io/plant-cell-3d/teacher.html) and a [printable worksheet](https://jettonmeador.github.io/plant-cell-3d/worksheet.html) with a hidden answer key.

Nothing is stored or sent, and there are no logins. The pages carry `noindex` while this is a sample build.

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `app.css` | The app page and its styles (tokens only) |
| `src/content.js` | All learner text: parts, tours, challenge, worksheet, results card |
| `src/scene3d.js` | The 3D cell, built from simple three.js shapes |
| `src/diagram2d.js` | The 2D diagram, used when WebGL isn't available and on the worksheet |
| `src/main.js` | Parts list, cards, Listen, tours, challenge, results card, phone sheet |
| `worksheet.html`, `worksheet.css`, `src/worksheet.js` | Printable worksheet |
| `teacher.html`, `teacher.css` | One-page teacher guide |
| `dist/` | Built bundles, committed so no build is needed. `scene3d.js` holds three.js and loads only on devices that can show 3D |
| `fonts/` | Self-hosted Fraunces and Inter, with their licenses |
| `assets/share.svg`, `assets/share.png` | Share preview image (1200 × 630) |
| `tokens.css`, `components.css`, `CLAUDE.md`, `scripts/check.cjs` | From the Tideline brand kit. Project tokens are at the end of `tokens.css` |
| `scripts/test.cjs`, `TEST-PLAN.md` | Behaviour tests, and what still needs real devices |

## Change and check

```bash
npm install
npm run build      # after any change in src/
npm run check      # brand check: contrast, phone width, tokens
npm test           # behaviour tests; add --shots shots/ for screenshots
```

Add `?view=2d` to the address to see the flat diagram. Opened straight from a file, some browsers block web fonts, so serve it over http(s) for the real look.

## Science sources

- OpenStax, *Biology 2e*, sections 4.3 Eukaryotic Cells and 4.4 The Endomembrane System: https://openstax.org/books/biology-2e/pages/4-3-eukaryotic-cells
- Plant Golgi making cell wall materials: Driouich et al. (2012), *Frontiers in Plant Science* 3:79
- Central vacuole size: BioNumbers (Harvard), entry 108542
