/**
 * Subject → node icon sprites (one image per node; loops when nodes > icons).
 * Biology uses the existing Infinity cell topic art.
 */

const BIO_IMAGES = [
  '/themes/infinity/topic-1-cell.png',
  '/themes/infinity/topic-2-membrane.png',
  '/themes/infinity/topic-3-cytoplasm.png',
  '/themes/infinity/topic-4-golgi.png',
];

const MATHS_IMAGES = [
  '/themes/infinity/maths-topic-1.png',
  '/themes/infinity/maths-topic-2.png',
  '/themes/infinity/maths-topic-3.png',
  '/themes/infinity/maths-topic-4.png',
  '/themes/infinity/maths-topic-5.png',
  '/themes/infinity/maths-topic-6.png',
  '/themes/infinity/maths-topic-7.png',
  '/themes/infinity/maths-topic-8.png',
  '/themes/infinity/maths-topic-9.png',
];

const PHYSICS_IMAGES = [
  '/themes/infinity/physics-topic-1.png',
  '/themes/infinity/physics-topic-2.png',
  '/themes/infinity/physics-topic-3.png',
  '/themes/infinity/physics-topic-4.png',
  '/themes/infinity/physics-topic-5.png',
  '/themes/infinity/physics-topic-6.png',
  '/themes/infinity/physics-topic-7.png',
  '/themes/infinity/physics-topic-8.png',
  '/themes/infinity/physics-topic-9.png',
];

const CHEMISTRY_IMAGES = [
  '/themes/infinity/chemistry-topic-1.png',
  '/themes/infinity/chemistry-topic-2.png',
  '/themes/infinity/chemistry-topic-3.png',
  '/themes/infinity/chemistry-topic-4.png',
  '/themes/infinity/chemistry-topic-5.png',
  '/themes/infinity/chemistry-topic-6.png',
  '/themes/infinity/chemistry-topic-7.png',
  '/themes/infinity/chemistry-topic-8.png',
  '/themes/infinity/chemistry-topic-9.png',
];

function normalizeSubject(subject) {
  return String(subject || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

/** Resolve node image list for a subject path (loops via index % length in MissionNode). */
export function getSubjectNodeImages(subject) {
  const key = normalizeSubject(subject);

  if (key === 'maths' || key === 'math' || key === 'mathematics' || key.includes('math')) {
    return MATHS_IMAGES;
  }

  if (key === 'physics' || key.includes('physic')) {
    return PHYSICS_IMAGES;
  }

  if (key === 'chemistry' || key === 'chem' || key.includes('chem')) {
    return CHEMISTRY_IMAGES;
  }

  if (
    key === 'biology' ||
    key === 'bio' ||
    key === 'botany' ||
    key === 'zoology' ||
    key.includes('bio')
  ) {
    return BIO_IMAGES;
  }

  return BIO_IMAGES;
}
