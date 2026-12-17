# Test plan: Inside a plant cell

What was tested, how it was tested, and what still needs a person with a real Chromebook and a real phone.

## How to run the automated checks

```bash
npm install
npm run build
npm run check    # brand check: index.html, worksheet.html, teacher.html
npm test         # behaviour test; add --shots shots/ to save screenshots and PDFs
```

`npm test` serves the pages from a small local web server and drives them in Chromium with Playwright. WebGL runs on SwiftShader, a software renderer, so the 3D tests run without a graphics card.

## What the automated checks cover

### Brand check (`scripts/check.cjs`)
For all 3 pages, at 1280px and at 390px wide:
- WCAG 2.2 AA text contrast for every visible text element.
- 3:1 contrast for form control borders.
- No sideways scrolling.
- No undefined `--tl-*` tokens.
- No raw hex colors in any stylesheet.

### Behaviour test (`scripts/test.cjs`)

| Area | What is checked |
| --- | --- |
| Loading | The 3D model loads. The triangle count stays under 60,000. three.js comes from this project in its own file, never from a CDN. There are no Google Fonts requests, and the self-hosted fonts load. |
| Layout | The logo, title, intro and model share a left edge. There is no sideways scrolling at 390px. |
| Framing | The nucleus, vacuole, Golgi, mitochondria and ribosomes are each framed at 33–47% of the view (they measure 40%). Other parts fade below 50%. |
| Picking | No chloroplast on screen picks as the vacuole. At least 60% of chloroplasts pick as chloroplasts; the rest sit behind another part. A real mouse click on a chloroplast opens its card. |
| Keyboard and screen reader | Tab reaches the parts list, and Enter opens a card. The live region announces the part. Each list button carries its description. Arrow keys and + turn and zoom the model. |
| Motion and power | Idle motion runs, and Pause motion stops it. Low power draws fewer triangles. Reduced motion makes camera moves and the animal shape change instant. |
| Animal view | The note explains the change in one sentence. The shape morphs fully and back. The list marks the 3 parts animal cells don't have. |
| Tours | The parts tour's Next and Back buttons work, including with Enter. The Follow a protein tour runs from step 1 to step 3. |
| Challenge | The list shows numbers, not names. 12 markers match the list numbers. Each button has a where-to-look clue. A wrong answer gets "Not quite" and the right one gets "Correct". Names are revealed only after answering. 6 questions end in a score. |
| Listen | Nothing is read until Listen is pressed. The card is read without the button text. The button changes to Stop reading. Stop reading, Escape and changing the part all stop the speech. Speech is replaced by a recorder in the test. |
| Results card | Copying with no name shows an error starting with "Error:". The text has the name, score and missed parts in 5 plain lines. The clipboard holds exactly that text. Nothing is written to localStorage or sessionStorage. |
| Sharing | There is a `noindex` robots tag, Open Graph and Twitter card tags with the share image, and the studio footer with the logo and links. |
| Phone | The model shows at 390 × 844 with touch. A tap opens the card as a bottom sheet, with the model kept above it. Hide folds the sheet down. |
| 2D fallback | WebGL is turned off at 1366px and 390px. The diagram replaces the model and the page says why. The list and diagram clicks work. three.js isn't downloaded. Markers are at least 24px on a phone. |
| Worksheet | It has 4 parts, and every field has a label. The answer key is hidden until asked for. The diagram numbers differ from the app's. The print view drops the buttons and nav. |
| Teacher guide | It has goals, the lesson plan and 3 misconceptions. There is no sideways scrolling. It prints on 1 Letter page. |

### Checked by eye
I looked at screenshots at 1440 × 900 (desktop), 1366 × 768 (Chromebook) and 390 × 844 (phone), and at the printed PDFs of the worksheet and the teacher guide. For each screen I checked framing, fades, the animal shape, marker overlap, the bottom sheet, the 2D diagram and the print layout.

### Fresh-eyes review
A separate reviewer, with no context from the build, read the app as a grade 7 student, as a life science teacher and as a fact-checker. It checked every science claim in `src/content.js` against OpenStax Biology 2e (4.3, 4.4) and the README sources. Its network couldn't reach openstax.org, so it checked from its knowledge of those sections. A person should spot-check against the live pages (see below).

## What still needs a real Chromebook and a real phone

SwiftShader is a software renderer: it proves the code runs, but not how fast it runs or exactly how it looks on real hardware.

1. **Speed on a school Chromebook.** Open the 3D cell on a low-end Chromebook (for example, 4 GB of memory and an Intel Celeron or MediaTek processor) and check that:
   - turning the cell feels smooth;
   - the Low power suggestion appears if it's slow;
   - Low power actually helps;
   - nothing heats up after 20 minutes.
2. **Real speech voices.** Listen depends on the voices the device has. Check that:
   - ChromeOS reads the cards in a clear English voice;
   - Stop reading stops it at once;
   - on iPhone Safari, the first tap starts speech (iOS only allows speech after a tap);
   - reading continues past about 15 seconds without cutting off.
3. **Clipboard on managed devices.** Some school Chromebook policies block the clipboard. Check that Copy my results works. If it's blocked, check that the "press Ctrl+C" fallback message appears with the text selected. Then paste into the school's real LMS (Google Classroom, Canvas or Schoology) and check that the 5 lines stay on separate lines.
4. **Touch on real phones.** Check on an iPhone (Safari) and an Android phone (Chrome):
   - pinch to zoom, drag to turn and tap to pick;
   - the bottom sheet's Hide and Close buttons;
   - that the page doesn't jump when the address bar hides.
5. **Screen readers on real devices.** Check ChromeVox on a Chromebook, VoiceOver on an iPhone and NVDA on Windows. Check that each one:
   - announces parts, tour steps and challenge feedback once, not twice;
   - reads the challenge clues;
   - reads the results card fields.
6. **Printing from real browsers.** Print the worksheet and the teacher guide from Chrome on a Chromebook and from Safari. Check that:
   - the teacher guide stays on 1 page;
   - the worksheet's answer key prints only when shown;
   - the diagram's colors print clearly in grayscale.
7. **Share preview.** Paste the live link into the school's LMS, Slack or Teams, and a social post preview tool. Check that the image and title appear. Remove `noindex` when this leaves the sample stage.
8. **Science spot-check.** A teacher or the team should spot-check the claims against the live OpenStax pages (sections 4.3 and 4.4). Start with the ones the reviewer flagged as oversimplified: cytoplasm as the jelly only, "control center", and the secreted-protein route.
