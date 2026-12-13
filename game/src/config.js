// Dawnwater: every tuning number, colour and species table in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, waterY: 430, bankY: 640 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One game day in real seconds: dawn 06:00 to dusk 18:00. */
export const DAY_LENGTH = 360;
export const DAY_START_HOUR = 6;
export const DAY_END_HOUR = 18;

export const ANGLER = {
  x: 640,
  minX: 90,
  maxX: 1190,
  speed: 340,
  /** How far the rod tip sits from the angler's feet, in pixels. */
  rodLength: 92,
};

/** The three fishable stretches of the lake, by x range on the water. */
export const SPOTS = [
  { id: 'reeds', name: 'Reed Bed', minX: 90, maxX: 420, depth: 0.55, bite: 1.0 },
  { id: 'deep', name: 'Deep Water', minX: 500, maxX: 790, depth: 1.0, bite: 1.15 },
  { id: 'lilies', name: 'Lily Pads', minX: 870, maxX: 1200, depth: 0.8, bite: 1.1 },
];

/**
 * The fish of Misty Lake. `weight` is pounds, `value` is what the day's buyer
 * pays per pound, `rarity` is the relative chance a bite is this species
 * (before spot and bait adjustments), `hours` is when it feeds.
 */
export const SPECIES = [
  {
    id: 'bluegill', name: 'Bluegill', body: '#5d8a6a', belly: '#e8a34c',
    stripe: null, minWeight: 0.2, maxWeight: 0.8, valuePerLb: 6,
    rarity: 34, hours: [6, 18], size: 0.7,
  },
  {
    id: 'carp', name: 'Mirror Carp', body: '#b98a3e', belly: '#e8cf9a',
    stripe: null, minWeight: 2, maxWeight: 8, valuePerLb: 4,
    rarity: 24, hours: [6, 18], size: 1.25,
  },
  {
    id: 'bass', name: 'Largemouth Bass', body: '#4e7a3a', belly: '#d8e0b8',
    stripe: '#2c4a22', minWeight: 1.5, maxWeight: 6, valuePerLb: 9,
    rarity: 20, hours: [6, 11, 15, 18], size: 1.1,
  },
  {
    id: 'catfish', name: 'Channel Catfish', body: '#6b6f75', belly: '#c9ccd2',
    stripe: null, minWeight: 3, maxWeight: 12, valuePerLb: 7,
    rarity: 15, hours: [15, 18], size: 1.45,
  },
  {
    id: 'koi', name: 'Golden Koi', body: '#e8a020', belly: '#fff2cf',
    stripe: '#ffffff', minWeight: 1, maxWeight: 3, valuePerLb: 45,
    rarity: 7, hours: [6, 8, 16, 18], size: 0.95,
  },
];

/** Seconds a hooked fish gives you to strike after the bobber dips. */
export const BITE_WINDOW = 1.4;
/** How long, in seconds, a fish circles before it gives up on the bait. */
export const BITE_PATIENCE = 26;

/** The fight: tension 0..100, the safe band in the middle. */
export const FIGHT = {
  safeLow: 34,
  safeHigh: 72,
  snapAt: 100,
  slackAt: 0,
  reelGain: 26,
  reelPull: 36,
  escapeDistance: 340,
  catchDistance: 0,
};

/** The shop: one purchase per track, each with its own effect. */
export const SHOP = [
  {
    id: 'rod', name: 'Carbon Rod', desc: 'Stiffer blank: reeling builds 30% less tension.',
    price: 40, effect: 'tensionGain 0.7',
  },
  {
    id: 'line', name: 'Braided Line', desc: 'Wider safe band: +12 on both sides of the tension gauge.',
    price: 30, effect: 'safeBand +12',
  },
  {
    id: 'bait', name: 'Golden Corn', desc: 'Rare fish bite twice as often for the rest of the day.',
    price: 35, effect: 'rare x2',
  },
];

export const PALETTE = {
  panel: 'rgba(16, 24, 30, 0.82)',
  panelEdge: 'rgba(255, 255, 255, 0.16)',
  text: '#f2ede2',
  muted: '#b9c2b4',
  gold: '#f2c94c',
  green: '#8fd07a',
  red: '#e5534b',
  waterDeep: '#16384a',
  waterShallow: '#2e6b7a',
  bank: '#4a5a34',
  bankDirt: '#6b5136',
  wood: '#7a5a38',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the day's best catch is kept between visits (this browser only). */
export const BEST_KEY = 'dawnwater.best-catch';
