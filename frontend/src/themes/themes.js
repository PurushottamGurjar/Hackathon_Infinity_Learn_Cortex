/**
 * Theme Engine — swap assets & behaviors; interaction logic stays shared.
 * Each theme supplies: palette, path, node art, traveler, particles, copy.
 */

export const THEMES = {
  infinity: {
    id: 'infinity',
    name: 'Infinity Learn',
    tagline: 'Your personalized learning path',
    emoji: '∞',
    fonts: {
      display: "'Poppins', 'Nunito', system-ui, sans-serif",
      ui: "'Poppins', 'Nunito', system-ui, sans-serif",
    },
    colors: {
      skyTop: '#e8f1fb',
      skyMid: '#f3f7fc',
      skyBottom: '#ffffff',
      accent: '#2f6bff',
      accentSoft: '#5b8cff',
      path: 'rgba(47, 107, 255, 0.35)',
      nodeDone: '#22a06b',
      nodeActive: '#2f6bff',
      nodeLocked: '#d7e0ef',
      text: '#1a1f36',
      muted: '#6b7280',
      dock: 'rgba(255, 255, 255, 0.96)',
      cta: '#2f6bff',
      glow: 'rgba(47, 107, 255, 0.28)',
    },
    pathStyle: 'learn',
    traveler: {
      kind: 'horse',
      label: 'Horse King',
      sprite: '/themes/army/king.png?v=2',
    },
    particles: ['clouds'],
    weather: 'day',
    nodeArt: 'chapter',
    nodeImages: [
      '/themes/infinity/topic-1-cell.png',
      '/themes/infinity/topic-2-membrane.png',
      '/themes/infinity/topic-3-cytoplasm.png',
      '/themes/infinity/topic-4-golgi.png',
    ],
    realmNames: ['Cell Biology', 'Membranes', 'Cytoplasm', 'Endomembrane'],
    completeVerb: 'Completed',
    startVerb: 'Start Learning',
    nextLabel: 'Your next chapter',
    lockedHint: 'Complete the previous chapter to unlock',
    ambientLabel: 'Study mode',
    brandName: 'Infinity Learn',
    shell: 'infinity',
  },
  warriors: {
    id: 'warriors',
    name: 'Warrior Kingdom',
    tagline: 'Conquer every fort on your path',
    emoji: '🏰',
    fonts: {
      display: "'Cinzel', serif",
      ui: "'Nunito', system-ui, sans-serif",
    },
    colors: {
      skyTop: '#0a0402',
      skyMid: '#2a1008',
      skyBottom: '#5c1e0a',
      accent: '#ff8a3d',
      accentSoft: '#ffc14d',
      path: 'rgba(255, 210, 120, 0.9)',
      nodeDone: '#2d8a4e',
      nodeActive: '#ff6b1a',
      nodeLocked: '#3a2418',
      text: '#fff6e8',
      muted: '#ffd9a0',
      dock: 'rgba(8, 3, 1, 0.92)',
      cta: '#ff6b1a',
      glow: 'rgba(255, 160, 60, 0.9)',
    },
    pathStyle: 'footprints',
    traveler: {
      kind: 'horse',
      label: 'Horse King',
      sprite: '/themes/army/king.png?v=2',
    },
    particles: ['embers'],
    weather: 'battle',
    nodeArt: 'fort',
    backgroundImage: '/themes/warriors-bg.png',
    nodeImages: [
      '/themes/fort-1.png',
      '/themes/fort-2.png',
      '/themes/fort-3.png',
      '/themes/fort-4.png',
    ],
    realmNames: ['Iron Keep', 'Storm Bastion', 'Eagle Citadel', 'Crown Empire'],
    completeVerb: 'Conquered',
    startVerb: 'Storm the Gates',
    lockedHint: 'Guards hold this fort',
    ambientLabel: 'Kingdom winds',
  },
  space: {
    id: 'space',
    name: 'Space Mission',
    tagline: 'Chart a course through the cosmos',
    emoji: '🚀',
    fonts: {
      display: "'Orbitron', sans-serif",
      ui: "'Nunito', system-ui, sans-serif",
    },
    colors: {
      skyTop: '#02010a',
      skyMid: '#0a0620',
      skyBottom: '#1a0a3e',
      accent: '#7c5cff',
      accentSoft: '#b8a0ff',
      path: 'rgba(124, 92, 255, 0.5)',
      nodeDone: '#22d3ee',
      nodeActive: '#a78bfa',
      nodeLocked: '#2e2a4a',
      text: '#e8e4ff',
      muted: '#9b93c9',
      dock: 'rgba(5, 2, 18, 0.94)',
      cta: '#7c5cff',
      glow: 'rgba(167, 139, 250, 0.75)',
    },
    pathStyle: 'beam',
    traveler: {
      kind: 'rocket',
      label: 'Rocket',
      sprite: '/themes/space/rocket.png',
      orient: 'path',
    },
    particles: ['stars', 'nebula', 'meteors', 'dust'],
    weather: 'void',
    nodeArt: 'planet',
    nodeImages: [
      '/themes/space/earth.png?v=final',
      '/themes/space/mars.png?v=final',
      '/themes/space/jupiter.png?v=final',
      '/themes/space/saturn.png?v=final',
    ],
    realmNames: ['Earth', 'Mars', 'Jupiter', 'Saturn'],
    completeVerb: 'Colonized',
    startVerb: 'Launch Mission',
    lockedHint: 'Warp gate sealed',
    ambientLabel: 'Cosmic silence',
  },
  animals: {
    id: 'animals',
    name: 'Animal Kingdom',
    tagline: 'Roam wild territories of knowledge',
    emoji: '🦁',
    fonts: {
      display: "'Fredoka', sans-serif",
      ui: "'Nunito', system-ui, sans-serif",
    },
    colors: {
      skyTop: '#0c1f14',
      skyMid: '#1a3d28',
      skyBottom: '#2d5a3d',
      accent: '#f4a261',
      accentSoft: '#e9c46a',
      path: 'rgba(120, 180, 90, 0.55)',
      nodeDone: '#2a9d8f',
      nodeActive: '#e76f51',
      nodeLocked: '#3d5a45',
      text: '#f1faee',
      muted: '#a8c5b0',
      dock: 'rgba(8, 20, 12, 0.92)',
      cta: '#e76f51',
      glow: 'rgba(244, 162, 97, 0.7)',
    },
    pathStyle: 'vines',
    traveler: { kind: 'lion', label: 'Lion' },
    particles: ['leaves', 'butterflies', 'sunrays', 'birds'],
    weather: 'jungle',
    nodeArt: 'territory',
    realmNames: ['Lion Kingdom', 'Elephant Valley', 'Monkey Forest', 'Eagle Peak'],
    completeVerb: 'Claimed',
    startVerb: 'Enter Territory',
    lockedHint: 'Wild beasts guard this land',
    ambientLabel: 'Jungle chorus',
  },
};

/** Picker order: Infinity Learn first, then adventure worlds. */
export const THEME_LIST = [
  THEMES.infinity,
  THEMES.warriors,
  THEMES.space,
  THEMES.animals,
];

export function getTheme(id) {
  return THEMES[id] ?? THEMES.infinity;
}

export function applyThemeVars(theme) {
  const root = document.documentElement;
  const c = theme.colors;
  root.style.setProperty('--sky-top', c.skyTop);
  root.style.setProperty('--sky-mid', c.skyMid);
  root.style.setProperty('--sky-bottom', c.skyBottom);
  root.style.setProperty('--path', c.path);
  root.style.setProperty('--node-done', c.nodeDone);
  root.style.setProperty('--node-active', c.nodeActive);
  root.style.setProperty('--node-locked', c.nodeLocked);
  root.style.setProperty('--star', c.accentSoft);
  root.style.setProperty('--text', c.text);
  root.style.setProperty('--muted', c.muted);
  root.style.setProperty('--dock', c.dock);
  root.style.setProperty('--cta', c.cta);
  root.style.setProperty('--accent', c.accent);
  root.style.setProperty('--accent-soft', c.accentSoft);
  root.style.setProperty('--glow', c.glow);
  root.style.setProperty('--font-display', theme.fonts.display);
  root.style.setProperty('--font-ui', theme.fonts.ui);
  root.dataset.theme = theme.id;
}
