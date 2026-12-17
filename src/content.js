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
    where: 'The stiff outer layer of the whole cell, cut open at the front.',
    the: 'the cell wall',
    job: 'it supports and protects the cell',
    name: 'Cell wall',
    does: 'A stiff layer on the outside of the cell membrane. It’s made mostly of cellulose, tough fibers built from sugar. It supports the cell, protects it and gives it a firm shape.',
    like: 'A wooden crate around a water balloon. It keeps the soft cell inside from bulging too far or bursting.',
    animal: 'no',
    animalText: 'No. Animal cells don’t have a cell wall, which is one reason many of them have rounder, more flexible shapes.',
    tour: 'We’ll start on the outside and work our way in.'
  },
  {
    id: 'cell-membrane',
    where: 'A thin, see-through layer lining the inside of the outer layer.',
    the: 'the cell membrane',
    job: 'it controls what goes in and out',
    name: 'Cell membrane',
    does: 'A thin, flexible layer right inside the cell wall. It controls what goes into and out of the cell, such as water, nutrients and wastes.',
    like: 'A security guard at the door who checks what comes in and what goes out.',
    animal: 'yes',
    animalText: 'Yes. In an animal cell, the membrane is the outside edge of the cell.',
    tour: 'Tucked right inside the wall is a much thinner layer.'
  },
  {
    id: 'cytoplasm',
    where: 'The clear jelly that fills the space between all the other parts.',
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
    where: 'A large round ball near the left end, cut open so you can see inside.',
    the: 'the nucleus',
    job: 'it holds the cell’s DNA',
    name: 'Nucleus',
    does: 'The control center of the cell. It holds most of the cell’s DNA, the instructions for how the cell grows, works and divides. A double membrane with tiny pores wraps around it.',
    like: 'A library that keeps the master copy of the cell’s instruction book.',
    animal: 'yes',
    animalText: 'Yes. Animal cells have a nucleus too.',
    tour: 'Here’s the part in charge.'
  },
  {
    id: 'nucleolus',
    where: 'A small dark ball inside the large round ball.',
    the: 'the nucleolus',
    job: 'it makes the pieces of ribosomes',
    name: 'Nucleolus',
    does: 'A dark, tightly packed spot inside the nucleus. It makes the pieces of ribosomes, which then leave the nucleus to go build proteins.',
    like: 'A workshop inside the library that builds the cell’s protein makers.',
    animal: 'yes',
    animalText: 'Yes. Animal cells have a nucleolus inside their nucleus too.',
    tour: 'Look inside the nucleus, where we cut it open.'
  },
  {
    id: 'ribosomes',
    where: 'Many tiny dark dots scattered all through the cell.',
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
    where: 'Wavy, folded sheets wrapped around the large round ball, covered in tiny dots.',
    the: 'the rough ER',
    job: 'it helps make and move proteins',
    name: 'Rough endoplasmic reticulum (rough ER)',
    short: 'Rough ER',
    does: 'Folded, flat sacs connected to the nucleus and dotted with ribosomes, which make it look rough. It helps make proteins and moves them through the cell. It connects to the smooth ER, so the two are one network.',
    like: 'An assembly line, with ribosome workers lined up along it.',
    animal: 'yes',
    animalText: 'Yes. Animal cells have rough ER too.',
    tour: 'Many ribosomes line up on these folds next to the nucleus.'
  },
  {
    id: 'golgi',
    where: 'A curved stack of flat sacs near the front, with small bubbles at its edges.',
    the: 'the Golgi apparatus',
    job: 'it packs and ships proteins',
    name: 'Golgi apparatus',
    does: 'A stack of flat sacs that sorts proteins and other materials, packs them into tiny bubbles called vesicles, and ships them where they’re needed. In plant cells it also makes some of the materials for the cell wall. Real plant cells usually have many small Golgi stacks, not one big one.',
    like: 'A post office that packs things into boxes, labels them and sends them out.',
    animal: 'yes',
    animalText: 'Yes. Animal cells have a Golgi apparatus too.',
    tour: 'Proteins from the rough ER travel here next.'
  },
  {
    id: 'smooth-er',
    where: 'A tangle of smooth tubes on the floor near the left end, below the wavy sheets.',
    the: 'the smooth ER',
    job: 'it makes fats and oils',
    name: 'Smooth endoplasmic reticulum (smooth ER)',
    short: 'Smooth ER',
    does: 'A network of tubes with no ribosomes on it, joined to the rough ER. It makes fats and oils, called lipids, including the ones used to build membranes. It also helps break down harmful substances.',
    like: 'A factory that makes the oils and fats the cell needs.',
    animal: 'yes',
    animalText: 'Yes. Animal cells have smooth ER too.',
    tour: 'The ER has a smooth part as well, with no ribosomes.'
  },
  {
    id: 'chloroplasts',
    where: 'Green ovals along the back wall, above the large pale sac, slowly drifting.',
    the: 'the chloroplasts',
    job: 'they use sunlight to make sugar',
    name: 'Chloroplasts',
    does: 'Green parts that use energy from sunlight to make sugar from carbon dioxide and water. This is called photosynthesis, and it gives off oxygen. A green coloring called chlorophyll captures the light. Not every plant cell has them: root cells, underground in the dark, usually don’t.',
    like: 'Solar-powered kitchens that cook up food for the plant.',
    animal: 'no',
    animalText: 'No. Animal cells don’t have chloroplasts. Animals get their sugar by eating food.',
    tour: 'Now for energy. Watch these green parts drift with the cytoplasm.'
  },
  {
    id: 'mitochondria',
    where: 'Small orange bean shapes with folds inside.',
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
    where: 'The biggest part: a large, pale sac filling the middle of the cell.',
    the: 'the large central vacuole',
    job: 'it stores water and keeps the cell firm',
    name: 'Large central vacuole',
    short: 'Central vacuole',
    does: 'A big sac filled with a watery liquid called cell sap. It stores water, nutrients and wastes, and it presses out against the cell wall to keep the plant firm. It often takes up most of the space in the cell. In a real plant cell it can fill up to 90 percent of the cell, even more than in this model, pressing the other parts into a thin layer.',
    like: 'A water balloon inside a box. When it’s full, the box stays firm. When a plant runs short of water, its vacuoles shrink and the plant wilts.',
    animal: 'no',
    animalText: 'Not like this one. Some animal cells have small vacuoles, but they don’t have one large central vacuole.',
    tour: 'Last stop: the biggest part of all.'
  }
];

export const BY_ID = Object.fromEntries(PARTS.map(p => [p.id, p]));
export const shortName = p => p.short || p.name;

// Screen reader users hear each part's "where" clue in the find-it challenge,
// so they match a job to a place and a look instead of reading the answer.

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

// Shown in the animal cell view.
export const ANIMAL_SHAPE = 'Without a stiff cell wall to hold it, an animal cell relaxes into a rounder, softer shape.';
// Shown after it: animal cells aren't only plant cells minus 3 parts.
export const ANIMAL_EXTRA = 'Animal cells also have a few small parts that plant cells usually don’t, such as centrioles, which aren’t shown in this model.';

// "Follow a protein": a second tour. A gold dot travels the real route a
// protein takes, from the DNA's instructions to outside the cell.
export const PROTEIN_TOUR = [
  { part: 'nucleus', title: 'Copy the instructions',
    text: 'Many proteins stay inside the cell, but we’ll follow one the cell sends out. Inside the nucleus, the DNA instructions for it are copied. The copy, called messenger RNA, is the gold dot.' },
  { part: 'nucleus', title: 'Leave the nucleus',
    text: 'The copy slips out through one of the tiny pores in the nucleus’s double membrane.' },
  { part: 'rough-er', title: 'Build the protein',
    text: 'A ribosome on the rough ER reads the copy and links small building blocks, called amino acids, into a long chain. That chain is the protein, and it threads into the rough ER. From here on, the gold dot is the new protein. The copy stays behind with the ribosome.' },
  { part: 'rough-er', title: 'Fold and pack',
    text: 'Inside the rough ER the protein folds into its working shape. Then a bit of the ER pinches off into a tiny bubble, called a vesicle, to carry it.' },
  { part: 'golgi', title: 'Sort and ship',
    text: 'The vesicle joins the Golgi apparatus, which finishes the protein, sorts it and packs it into a new vesicle addressed to where it’s needed.' },
  { part: 'cell-membrane', title: 'Deliver',
    text: 'This vesicle joins with the cell membrane and releases the protein outside the cell. In plant cells, some of this cargo helps build the cell wall.' }
];

// Printable worksheet (worksheet.html). Answers come from PARTS above.
export const WORKSHEET = {
  title: 'Inside a plant cell: worksheet',
  intro: 'Use the 3D cell to help you. You can print this page or fill it in on paper.',
  part1: { title: 'Part 1. Label the cell', text: 'Write the name of each numbered part. Use the word bank.' },
  part2: { title: 'Part 2. Match the part to its job', text: 'Write the letter of the job next to each part.' },
  part3: { title: 'Part 3. Plant, animal or both?', text: 'Tick the cells each part is found in.' },
  part4: {
    title: 'Part 4. Think about it',
    questions: [
      'Plant cells have chloroplasts to make sugar. Why do they also need mitochondria?',
      'A plant that hasn’t been watered starts to droop. What is happening to the vacuoles in its cells?',
      'Name, in order, 3 parts a protein passes through on its way out of the cell. What does each part do to it?',
      'Suppose a cell’s membrane stopped working. What could go wrong for the whole cell? Give 2 examples.'
    ],
    answers: [
      'Chloroplasts make sugar, but the cell still has to release the energy stored in that sugar. Mitochondria do that, in plant cells as well as animal cells.',
      'The vacuoles lose water and shrink, so they stop pushing out against the cell wall. Without that push, the cells go soft and the plant droops.',
      'Ribosomes on the rough ER build it, the rough ER folds and packs it, and the Golgi apparatus sorts and ships it to the cell membrane.',
      'Accept any 2 that link the membrane to the whole cell, such as: water and nutrients couldn’t get in, so the vacuole and other parts would run short; wastes would build up inside; proteins shipped by the Golgi couldn’t leave the cell.'
    ]
  },
  // Part 2 jobs, all in the same form so the grammar doesn't give away which parts are plural.
  jobs: {
    'cell-wall': 'Supporting and protecting the cell',
    'cell-membrane': 'Controlling what goes in and out',
    'cytoplasm': 'Filling the cell like jelly around the other parts',
    'nucleus': 'Holding most of the cell’s DNA',
    'nucleolus': 'Making the pieces of ribosomes',
    'ribosomes': 'Building proteins',
    'rough-er': 'Helping make proteins and move them',
    'golgi': 'Packing and shipping proteins',
    'smooth-er': 'Making fats and oils',
    'chloroplasts': 'Using sunlight to make sugar',
    'mitochondria': 'Releasing energy from sugar',
    'vacuole': 'Storing water and keeping the cell firm'
  },
  showKey: 'Show the answer key (for teachers)',
  hideKey: 'Hide the answer key',
  keyTitle: 'Answer key',
  keyNote: 'For teachers. Accept answers in the learner’s own words.'
};

// Under each step of the protein tour, in the 3D view.
export const PROTEIN_KEY = {
  copy: 'Watch the gold dot: it’s the copy of the instructions.',
  protein: 'Watch the gold dot: it’s the new protein.'
};

// Read-aloud (Listen button) and the challenge results card.
export const LISTEN = {
  start: 'Listen',
  stop: 'Stop reading'
};
export const RESULTS = {
  title: 'Share your results',
  text: 'Type your name, then copy your results and paste them into your class page. Nothing is saved or sent from here.',
  nameLabel: 'Your name',
  copy: 'Copy my results',
  copied: 'Copied. Now paste your results into your class page.',
  needName: 'Type your name before you copy your results.',
  copyFailed: 'Your browser blocked copying. The results are selected: press Ctrl+C (or Cmd+C on a Mac) to copy them.',
  previewLabel: 'Your results, as they will be copied',
  heading: 'Inside a plant cell: find-it challenge',
  missedNone: 'none, every part found on the first try'
};
