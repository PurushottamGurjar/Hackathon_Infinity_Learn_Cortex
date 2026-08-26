
export const student = {
  name: 'Rahul Sharma',
  goal: 'JEE Advanced · Rank target 1000',
  streak: 18,
};

/**
 * Path missions. Each `lesson` mirrors a future API `related_topics[]` item.
 * Swap to fetch later without changing LessonSession UI.
 */
export const missions = [
  {
    id: 1,
    title: 'Introduction to Cells',
    status: 'active',
    stars: 0,
    minutes: 12,
    xp: 120,
    coins: 15,
    reason: 'Needed before Structural Components · cell theory basics',
    lesson: {
      topicId: 'bio_cell_001',
      topicName: 'Introduction to Cells',
      topicOrder: 1,
      learningObjective:
        'Understand cell as the basic structural and functional unit of life.',
      keywords: ['cell', 'robert hooke', 'cell theory', 'microbiology', 'structure'],
      prerequisites: [],
      video: {
        platform: 'YouTube',
        title: 'Cells - Introduction | Biology | Don\'t Memorise',
        channel: "Don't Memorise",
        url: 'https://www.youtube.com/watch?v=ckZP3QYFTvY',
      },
      mcqs: [
        {
          question: 'Who first discovered cells in a slice of cork in 1665?',
          options: [
            'Anton van Leeuwenhoek',
            'Robert Hooke',
            'Matthias Schleiden',
            'Theodor Schwann',
          ],
          correctAnswer: 'Robert Hooke',
          solution:
            'Robert Hooke observed cork honeycomb cells under a primitive microscope.',
        },
        {
          question:
            'The basic structural and functional unit of all living organisms is:',
          options: ['Tissue', 'Organ', 'Cell', 'Organelle'],
          correctAnswer: 'Cell',
          solution: 'The cell is the fundamental building block of life.',
        },
      ],
      chapterId: 'cell_structure_and_function',
      chapterName: 'Cell: Structure and Function',
    },
  },
  {
    id: 2,
    title: 'Structural Components - Part 1',
    status: 'locked',
    stars: 0,
    minutes: 15,
    xp: 200,
    coins: 25,
    reason: 'Unlock by completing Introduction to Cells',
    lesson: {
      topicId: 'bio_cell_002',
      topicName: 'Structural Components of Cells - Part 1',
      topicOrder: 2,
      learningObjective:
        'Analyze outer protective structures of cells including plasma membrane and cell wall.',
      keywords: [
        'plasma membrane',
        'cell wall',
        'lipid bilayer',
        'cell boundary',
        'fluid mosaic',
      ],
      prerequisites: ['bio_cell_001'],
      video: {
        platform: 'YouTube',
        title: 'Structural Components of Cells - Part 1 | Don\'t Memorise',
        channel: "Don't Memorise",
        url: 'https://www.youtube.com/watch?v=ckZP3QYFTvY&t=74s',
      },
      mcqs: [
        {
          question: 'Plasma membrane is termed selectively permeable because it:',
          options: [
            'Allows all substances freely',
            'Blocks all substances completely',
            'Allows specific molecules while restricting others',
            'Only permits liquid water',
          ],
          correctAnswer: 'Allows specific molecules while restricting others',
          solution:
            'It regulates molecule entry and exit based on size, charge, and solubility.',
        },
        {
          question: 'Cell wall is present in which of the following organisms?',
          options: [
            'Human liver cells',
            'Plant cells',
            'Red blood cells',
            'Amoeba',
          ],
          correctAnswer: 'Plant cells',
          solution:
            'Plant cells possess a rigid outer cellulose cell wall surrounding plasma membrane.',
        },
      ],
      chapterId: 'cell_structure_and_function',
      chapterName: 'Cell: Structure and Function',
    },
  },
  {
    id: 3,
    title: 'Structural Components - Part 2',
    status: 'locked',
    stars: 0,
    minutes: 14,
    xp: 220,
    coins: 30,
    reason: 'Unlock with Structural Components Part 1',
    lesson: {
      topicId: 'bio_cell_003',
      topicName: 'Structural Components of Cells - Part 2',
      topicOrder: 3,
      learningObjective:
        'Explore internal cellular contents such as cytoplasm and organelles.',
      keywords: [
        'cytoplasm',
        'cytosol',
        'organelles',
        'protoplasm',
        'cell structure',
      ],
      prerequisites: ['bio_cell_002'],
      video: {
        platform: 'YouTube',
        title: 'Structural components of Cells - Part 2 | Don\'t Memorise',
        channel: "Don't Memorise",
        url: 'https://www.youtube.com/watch?v=URUJD5NEXC8',
      },
      mcqs: [
        {
          question:
            'Jelly-like fluid filling the region between membrane and nucleus is called:',
          options: ['Nucleoplasm', 'Cytoplasm', 'Vacuole', 'Matrix'],
          correctAnswer: 'Cytoplasm',
          solution:
            'Cytoplasm contains cytosol and suspended membrane-bound organelles.',
        },
        {
          question:
            'Living contents of the cell comprising nucleus and cytoplasm are termed:',
          options: ['Ectoplasm', 'Protoplasm', 'Endoplasm', 'Hyaloplasm'],
          correctAnswer: 'Protoplasm',
          solution:
            'Protoplasm denotes the entire living substance within cell envelope.',
        },
      ],
      chapterId: 'cell_structure_and_function',
      chapterName: 'Cell: Structure and Function',
    },
  },
  {
    id: 4,
    title: 'ER & Golgi Apparatus',
    status: 'locked',
    stars: 0,
    minutes: 18,
    xp: 250,
    coins: 35,
    reason: 'Study packaging and transport after cytoplasm basics',
    lesson: {
      topicId: 'bio_cell_008',
      topicName: 'Endomembrane System (ER & Golgi Apparatus)',
      topicOrder: 8,
      learningObjective:
        'Study synthesis, processing, and transport of lipids and proteins in cell.',
      keywords: [
        'endoplasmic reticulum',
        'RER',
        'SER',
        'golgi apparatus',
        'ribosomes',
      ],
      prerequisites: ['bio_cell_003'],
      video: {
        platform: 'YouTube',
        title: 'Endoplasmic Reticulum and Golgi Body | Cell | Infinity Learn',
        channel: 'Infinity Learn',
        url: 'https://www.youtube.com/watch?v=iA8hFSHS6Ho',
      },
      mcqs: [
        {
          question: 'Rough Endoplasmic Reticulum appears rough under microscope due to:',
          options: [
            'Attached Lysosomes',
            'Attached Ribosomes',
            'Cellulose deposits',
            'Pores on membrane',
          ],
          correctAnswer: 'Attached Ribosomes',
          solution:
            'Ribosomes attached to RER surface perform active protein synthesis.',
        },
        {
          question:
            'Organelle responsible for packaging and modifying cellular products is:',
          options: ['Mitochondria', 'Golgi Apparatus', 'Vacuole', 'Centrosome'],
          correctAnswer: 'Golgi Apparatus',
          solution:
            'Golgi complex modifies, packages, and routes proteins and lipids.',
        },
      ],
      chapterId: 'cell_structure_and_function',
      chapterName: 'Cell: Structure and Function',
    },
  },
];

/** Stars = number of correct answers (capped at 3). 0 correct → 0 stars. */
export function starsFromQuiz(correct, _total) {
  const n = Math.max(0, Number(correct) || 0);
  return Math.max(0, Math.min(3, n));
}
