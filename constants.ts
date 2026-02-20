import { Shape } from './types';

export const BOARD_SIZE = 8;

// Define themes with palettes and their HEX equivalents for Canvas
export const THEMES = [
  {
    name: "Classic",
    colors: [
      'bg-blue-500 shadow-[0_4px_0_#1d4ed8]',
      'bg-emerald-500 shadow-[0_4px_0_#047857]',
      'bg-orange-500 shadow-[0_4px_0_#c2410c]',
      'bg-red-500 shadow-[0_4px_0_#b91c1c]',
      'bg-amber-400 shadow-[0_4px_0_#b45309]',
      'bg-purple-500 shadow-[0_4px_0_#6d28d9]',
      'bg-cyan-400 shadow-[0_4px_0_#0e7490]',
      'bg-pink-500 shadow-[0_4px_0_#be185d]',
    ],
    hex: [
      '#3b82f6', // blue-500
      '#10b981', // emerald-500
      '#f97316', // orange-500
      '#ef4444', // red-500
      '#fbbf24', // amber-400
      '#a855f7', // purple-500
      '#22d3ee', // cyan-400
      '#ec4899', // pink-500
    ]
  },
  {
    name: "Neon Nights",
    colors: [
      'bg-cyan-300 shadow-[0_4px_0_#0891b2]',
      'bg-lime-400 shadow-[0_4px_0_#4d7c0f]',
      'bg-fuchsia-500 shadow-[0_4px_0_#a21caf]',
      'bg-rose-500 shadow-[0_4px_0_#be123c]',
      'bg-yellow-300 shadow-[0_4px_0_#a16207]',
      'bg-violet-500 shadow-[0_4px_0_#4c1d95]',
      'bg-teal-300 shadow-[0_4px_0_#0f766e]',
      'bg-indigo-400 shadow-[0_4px_0_#312e81]',
    ],
    hex: [
      '#67e8f9', // cyan-300
      '#a3e635', // lime-400
      '#d946ef', // fuchsia-500
      '#f43f5e', // rose-500
      '#fde047', // yellow-300
      '#8b5cf6', // violet-500
      '#5eead4', // teal-300
      '#818cf8', // indigo-400
    ]
  },
  {
    name: "Pastel Dream",
    colors: [
      'bg-blue-300 shadow-[0_4px_0_#60a5fa]',
      'bg-green-300 shadow-[0_4px_0_#4ade80]',
      'bg-orange-300 shadow-[0_4px_0_#fdba74]',
      'bg-red-300 shadow-[0_4px_0_#fca5a5]',
      'bg-yellow-200 shadow-[0_4px_0_#fde047]',
      'bg-purple-300 shadow-[0_4px_0_#d8b4fe]',
      'bg-cyan-200 shadow-[0_4px_0_#67e8f9]',
      'bg-pink-300 shadow-[0_4px_0_#f9a8d4]',
    ],
    hex: [
      '#93c5fd', // blue-300
      '#86efac', // green-300
      '#fdba74', // orange-300
      '#fca5a5', // red-300
      '#fef08a', // yellow-200
      '#d8b4fe', // purple-300
      '#a5f3fc', // cyan-200
      '#f9a8d4', // pink-300
    ]
  },
  {
    name: "Dark Matter",
    colors: [
      'bg-slate-400 shadow-[0_4px_0_#334155]',
      'bg-emerald-700 shadow-[0_4px_0_#022c22]',
      'bg-amber-700 shadow-[0_4px_0_#451a03]',
      'bg-red-800 shadow-[0_4px_0_#450a0a]',
      'bg-yellow-600 shadow-[0_4px_0_#713f12]',
      'bg-indigo-800 shadow-[0_4px_0_#312e81]',
      'bg-cyan-700 shadow-[0_4px_0_#0e7490]',
      'bg-fuchsia-800 shadow-[0_4px_0_#701a75]',
    ],
    hex: [
      '#94a3b8',
      '#047857',
      '#b45309',
      '#991b1b',
      '#ca8a04',
      '#3730a3',
      '#0e7490',
      '#86198f',
    ]
  }
];

// Raw matrices with preferred color index
const SHAPE_DEFS = [
  { matrix: [[1]], colorIdx: 0 },
  { matrix: [[1, 1]], colorIdx: 1 },
  { matrix: [[1, 1, 1]], colorIdx: 2 },
  { matrix: [[1, 1, 1, 1]], colorIdx: 3 },
  { matrix: [[1, 1, 1, 1, 1]], colorIdx: 4 },
  { matrix: [[1], [1]], colorIdx: 1 },
  { matrix: [[1], [1], [1]], colorIdx: 2 },
  { matrix: [[1], [1], [1], [1]], colorIdx: 3 },
  { matrix: [[1], [1], [1], [1], [1]], colorIdx: 4 },
  { matrix: [[1, 1], [1, 1]], colorIdx: 5 },
  { matrix: [[1, 1, 1], [1, 1, 1], [1, 1, 1]], colorIdx: 7 },
  { matrix: [[1, 0], [1, 1]], colorIdx: 6 },
  { matrix: [[1, 0, 0], [1, 0, 0], [1, 1, 1]], colorIdx: 0 },
  { matrix: [[0, 1], [1, 1]], colorIdx: 6 },
  { matrix: [[0, 0, 1], [0, 0, 1], [1, 1, 1]], colorIdx: 0 },
  { matrix: [[1, 1, 1], [0, 1, 0]], colorIdx: 5 },
  { matrix: [[1, 1, 0], [0, 1, 1]], colorIdx: 3 },
  { matrix: [[0, 1, 1], [1, 1, 0]], colorIdx: 1 },
];

export const getRandomShapes = (count: number, level: number = 1): Shape[] => {
  const shapes: Shape[] = [];
  const themeIndex = (level - 1) % THEMES.length;
  const theme = THEMES[themeIndex];

  for (let i = 0; i < count; i++) {
    const def = SHAPE_DEFS[Math.floor(Math.random() * SHAPE_DEFS.length)];
    const color = theme.colors[def.colorIdx % theme.colors.length];
    
    shapes.push({
      id: Math.random().toString(36).substr(2, 9),
      matrix: def.matrix,
      color: color,
    });
  }
  return shapes;
};
