// Content for "Inside a plant cell" (grade 7 life science).
// Checked against OpenStax Biology 2e, section 4.3 "Eukaryotic Cells"
// (https://openstax.org/books/biology-2e/pages/4-3-eukaryotic-cells),
// with the plant Golgi detail from Driouich et al. 2012, Frontiers in Plant
// Science (doi:10.3389/fpls.2012.00079) and vacuole size from BioNumbers.
//
// animal: 'yes' | 'no'. Parts marked 'no' fade out in the animal cell view.

export const PARTS = [
  {
    id: 'cell-wall',
    the: 'the cell wall',
    job: 'it supports and protects the cell',
    name: 'Cell wall',
    does: 'A stiff layer on the outside of the cell membrane. It’s made mostly of cellulose, and it supports the cell, protects it and gives it a boxy shape.',
    like: 'A wooden crate around a water balloon. It keeps the soft cell inside from bulging too far or bursting.',
    animal: 'no',
    animalText: 'No. Animal cells don’t have a cell wall, which is one reason many of them have rounder, more flexible shapes.',
    tour: 'We’ll start on the outside and work our way in.'
  },
  {
    id: 'cell-membrane',
    the: 'the cell membrane',
    job: 'it controls what goes in and out',
    name: 'Cell membrane',
    does: 'A thin, flexible layer just inside the cell wall. It controls what goes into and out of the cell, such as water, food and wastes.',
    like: 'A security guard at the door who checks what comes in and what goes out.',
    animal: 'yes',
    animalText: 'Yes. In an animal cell, the membrane is the outside edge of the cell.',
    tour: 'Tucked right inside the wall is a much thinner layer.'
  },
  {
    id: 'cytoplasm',
    the: 'the cytoplasm',
    job: 'it’s the jelly that fills the cell',
    name: 'Cytoplasm',
    does: 'The jelly-like fluid that fills the cell and surrounds the other parts. Many of the cell’s chemical reactions happen here. In many plant cells it flows in a slow loop, carrying chloroplasts along.',
    like: 'A slow river that carries boats (the chloroplasts) around and around the cell.',
    animal: 'yes',
    animalText: 'Yes. Every cell has cytoplasm.',
    tour: 'Now step inside. Everything else floats in this.'
  },
  {
    id: 'nucleus',
    the: 'the nucleus',
    job: 'it holds the cell’s DNA',
    name: 'Nucleus',
    does: 'The control center of the cell. It holds the DNA, the instructions for how the cell grows, works and divides. A double membrane with tiny pores wraps around it.',
    like: 'A library that keeps the master copy of the cell’s instruction book.',
    animal: 'yes',
    animalText: 'Yes. Animal cells have a nucleus too.',
    tour: 'Here’s the part in charge.'
  },
  {
    id: 'nucleolus',
    the: 'the nucleolus',
    job: 'it makes the pieces of ribosomes',
    name: 'Nucleolus',
    does: 'A dark, dense spot inside the nucleus. It makes the pieces of ribosomes, which then leave the nucleus to go build proteins.',
    like: 'A workshop inside the library that builds the cell’s protein makers.',
    animal: 'yes',
    animalText: 'Yes. Animal cells have a nucleolus inside their nucleus too.',
    tour: 'Look inside the nucleus, where we cut it open.'
  },
  {
    id: 'ribosomes',
    the: 'the ribosomes',
    job: 'they build proteins',
    name: 'Ribosomes',
    does: 'Tiny parts that build proteins by following instructions copied from the DNA. Some float free in the cytoplasm and some sit on the rough ER. Real ribosomes are far too small to see with a school microscope.',
    like: 'Cooks who follow a recipe, adding one ingredient at a time until the dish is done.',
    animal: 'yes',
    animalText: 'Yes. All living cells have ribosomes.',
    tour: 'Those ribosome pieces end up out here as these small dots.'
  },
  {
    id: 'rough-er',
    the: 'the rough ER',
    job: 'it helps make and move proteins',
    name: 'Rough endoplasmic reticulum (rough ER)',
    short: 'Rough ER',
    does: 'Folded, flat sacs connected to the nucleus and dotted with ribosomes, which make it look rough. It helps make proteins and moves them through the cell.',
    like: 'An assembly line, with ribosome workers lined up along it.',
    animal: 'yes',
    animalText: 'Yes. Animal cells have rough ER too.',
    tour: 'Many ribosomes line up on these folds next to the nucleus.'
  },
  {
    id: 'golgi',
    the: 'the Golgi apparatus',
    job: 'it packs and ships proteins',
    name: 'Golgi apparatus',
    does: 'A stack of flat sacs that sorts proteins and other materials, packs them into tiny bubbles called vesicles, and ships them where they’re needed. In plant cells it also makes some of the materials for the cell wall.',
    like: 'A post office that packs things into boxes, labels them and sends them out.',
    animal: 'yes',
    animalText: 'Yes. Animal cells have a Golgi apparatus too.',
    tour: 'Proteins from the rough ER travel here next.'
  },
  {
    id: 'smooth-er',
    the: 'the smooth ER',
    job: 'it makes fats and oils',
    name: 'Smooth endoplasmic reticulum (smooth ER)',
    short: 'Smooth ER',
    does: 'A network of tubes with no ribosomes on it. It makes fats and oils, called lipids, including the ones used to build membranes. It also helps break down harmful substances.',
    like: 'A factory that makes the oils and fats the cell needs.',
    animal: 'yes',
    animalText: 'Yes. Animal cells have smooth ER too.',
    tour: 'The ER has a smooth part as well, with no ribosomes.'
  },
  {
    id: 'chloroplasts',
    the: 'the chloroplasts',
    job: 'they use sunlight to make sugar',
    name: 'Chloroplasts',
    does: 'Green parts that use energy from sunlight to make sugar from carbon dioxide and water. This is called photosynthesis, and it gives off oxygen. A green pigment called chlorophyll captures the light.',
    like: 'Solar-powered kitchens that cook up food for the plant.',
    animal: 'no',
    animalText: 'No. Animal cells don’t have chloroplasts. Animals get their sugar by eating food.',
    tour: 'Now for energy. Watch these green parts drift with the cytoplasm.'
  },
  {
    id: 'mitochondria',
    the: 'the mitochondria',
    job: 'they release energy from sugar',
    name: 'Mitochondria',
    does: 'Parts that release the energy stored in sugar so the cell can use it. This is called cellular respiration, and it uses oxygen. One of them is called a mitochondrion.',
    like: 'A power station that turns fuel into energy the whole town can use.',
    animal: 'yes',
    animalText: 'Yes. Plant cells and animal cells both have mitochondria. Plants make their own sugar, but they still need mitochondria to release its energy.',
    tour: 'Chloroplasts make sugar. These parts get the energy back out of it.'
  },
  {
    id: 'vacuole',
    the: 'the large central vacuole',
    job: 'it stores water and keeps the cell firm',
    name: 'Large central vacuole',
    short: 'Central vacuole',
    does: 'A big sac filled with a watery liquid called cell sap. It stores water, nutrients and wastes, and it presses out against the cell wall to keep the plant firm. It often takes up most of the space in the cell.',
    like: 'A water balloon inside a box. When it’s full, the box stays firm. When a plant runs short of water, its vacuoles shrink and the plant wilts.',
    animal: 'no',
    animalText: 'Not like this one. Some animal cells have small vacuoles, but they don’t have one large central vacuole.',
    tour: 'Last stop: the biggest part of all.'
  }
];

export const BY_ID = Object.fromEntries(PARTS.map(p => [p.id, p]));
export const shortName = p => p.short || p.name;

// Tour order: outside in, then follow a protein from DNA to shipping, then energy, then storage.
export const TOUR = ['cell-wall', 'cell-membrane', 'cytoplasm', 'nucleus', 'nucleolus', 'ribosomes',
  'rough-er', 'golgi', 'smooth-er', 'chloroplasts', 'mitochondria', 'vacuole'];

// Find-it challenge: 6 are drawn at random from this pool each round.
export const CHALLENGE = [
  { q: 'Click the part that releases energy from sugar.', answer: 'mitochondria' },
  { q: 'Click the part that uses sunlight to make sugar.', answer: 'chloroplasts' },
  { q: 'Click the part that holds the cell’s DNA.', answer: 'nucleus' },
  { q: 'Click the part that stores water and keeps the plant cell firm.', answer: 'vacuole' },
  { q: 'Click the part that packs up proteins and ships them out.', answer: 'golgi' },
  { q: 'Click the stiff outer layer that animal cells don’t have.', answer: 'cell-wall' },
  { q: 'Click the tiny parts that build proteins.', answer: 'ribosomes' },
  { q: 'Click the layer that controls what goes in and out of the cell.', answer: 'cell-membrane' },
  { q: 'Click the folded sacs dotted with ribosomes.', answer: 'rough-er' },
  { q: 'Click the spot inside the nucleus that makes ribosome pieces.', answer: 'nucleolus' }
];
