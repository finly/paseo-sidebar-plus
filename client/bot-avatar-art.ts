/*
 * Bot avatar generator, copied from paseo-bots 0.3.1 by Ondrej Rehacek
 * (https://github.com/oliexe/paseo-bots, MIT): shared/pixel.ts, shared/avatar.ts,
 * shared/avatar-options.ts and shared/pixel-svg.ts, joined into one file. Only parts the
 * sidebar does not use were removed, so a bot's seed, style and palette draw the same face here as in
 * paseo-bots. Nothing is imported from paseo-bots: Sidebar+ works without it.
 *
 * MIT License
 *
 * Copyright (c) 2026 Ondrej Rehacek
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

// ================================================================== shared/pixel.ts

// The pieces bot avatars and team logos share: colour maths, the soft palettes,
// a seeded random source and run-length rows of pixels.

/** A horizontal run of same-coloured pixels; null colour is transparent. */
export interface PixelRun {
  x: number;
  width: number;
  color: string | null;
}

/** Run-length encodes rows of pixel colours, top to bottom. */
export function toRuns(colors: readonly (readonly (string | null)[])[]): PixelRun[][] {
  return colors.map((line) => {
    const runs: PixelRun[] = [];
    line.forEach((color, x) => {
      const last = runs[runs.length - 1];
      if (last && last.color === color) last.width++;
      else runs.push({ x, width: 1, color });
    });
    return runs;
  });
}

// ------------------------------------------------------------------ colour

export function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const light = Math.max(0, Math.min(100, l)) / 100;
  const k = (n: number) => (n + hue / 30) % 12;
  const a = sat * Math.min(light, 1 - light);
  const f = (n: number) => light - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const hex = (x: number) => Math.round(x * 255).toString(16).padStart(2, "0");
  return `#${hex(f(0))}${hex(f(8))}${hex(f(4))}`;
}

/** Moves a hue toward a target by `amount` degrees the short way round. */
export function shiftHue(h: number, target: number, amount: number): number {
  const delta = ((target - h + 540) % 360) - 180;
  return h + Math.sign(delta) * Math.min(Math.abs(delta), amount);
}

export interface PaletteDef {
  h: number;
  s: number;
  l: number;
  /** A dark "night" backdrop instead of a pastel one. */
  night?: boolean;
}

// Soft, cute bodies. Shadows lean toward blue-violet and highlights toward yellow.
const PALETTE_DEFS: readonly PaletteDef[] = [
  { h: 150, s: 55, l: 70 }, // mint
  { h: 22, s: 90, l: 76 }, // peach
  { h: 258, s: 70, l: 80 }, // lavender
  { h: 205, s: 80, l: 74 }, // sky
  { h: 46, s: 90, l: 70 }, // butter
  { h: 335, s: 80, l: 80 }, // pink
  { h: 28, s: 50, l: 62 }, // caramel
  { h: 220, s: 14, l: 82 }, // cloud
  { h: 6, s: 85, l: 74 }, // coral
  { h: 176, s: 50, l: 60 }, // teal
  { h: 285, s: 55, l: 76, night: true }, // lilac on night
  { h: 215, s: 70, l: 72, night: true }, // blue on night
];

export interface Palette {
  outline: string;
  deep: string;
  shade: string;
  body: string;
  light: string;
  highlight: string;
  belly: string;
  background: string;
}

export function buildPalette({ h, s, l, night }: PaletteDef): Palette {
  return {
    outline: hslToHex(shiftHue(h, 260, 25), Math.min(s, 45), 24),
    deep: hslToHex(shiftHue(h, 250, 18), s * 0.8, l - 19),
    shade: hslToHex(shiftHue(h, 250, 10), s * 0.9, l - 9),
    body: hslToHex(h, s, l),
    light: hslToHex(shiftHue(h, 55, 8), s, Math.min(l + 8, 92)),
    highlight: hslToHex(shiftHue(h, 55, 10), Math.max(s - 25, 10), Math.min(l + 20, 97)),
    belly: hslToHex(shiftHue(h, 55, 10), Math.max(s - 20, 10), Math.min(l + 13, 94)),
    background: night ? hslToHex(232, 35, 16) : hslToHex(shiftHue(h, 55, 25), 70, 93),
  };
}

export const PALETTES: readonly Palette[] = PALETTE_DEFS.map(buildPalette);

// ------------------------------------------------------------------ randomness

function hash(seed: string): number {
  // FNV-1a
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function rng(seed: string): () => number {
  // mulberry32
  let a = hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(next: () => number, items: readonly T[]): T {
  return items[Math.floor(next() * items.length)]!;
}


// ------------------------------------------------------------------ themes

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function luminance(hex: string): number {
  const [r, g, b] = hexRgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/** `weight` of `a` blended with `b`, as #rrggbb. */
function blend(a: string, b: string, weight: number): string {
  const x = hexRgb(a);
  const y = hexRgb(b);
  return "#" + x.map((channel, i) => Math.round(channel * weight + y[i]! * (1 - weight)).toString(16).padStart(2, "0")).join("");
}

/** Dark-theme background: a quiet tint of the body over near-black. Night palettes are already dark. */
const DARK_BASE = "#121416";
export function darkBackground(palette: { body: string; background: string }): string {
  return luminance(palette.background) < 0.5 ? palette.background : blend(palette.body, DARK_BASE, 0.24);
}

// ================================================================== shared/avatar.ts

// Deterministic pixel-art avatars. The seed is the only thing stored on a bot;
// the creature, colours, face and accessory are derived from it here so every
// client draws the same bot.
//
// Each creature is a hand-drawn silhouette on a 24×24 grid (left half, mirrored).
// The generator then does what a pixel artist would: a coloured outline, light
// from the top-left (rim light, specular highlight, two shadow tones), a belly or
// muzzle patch, and a face and optional accessory layered on top.

export const SPRITE_SIZE = 24;
const CENTER = SPRITE_SIZE / 2;

// ------------------------------------------------------------------ silhouettes

/** Mask legend: "." empty, "#" body, "a" accent (inner ears, feet, antenna). */
interface BodyDef {
  /** Left halves (12 columns) keyed by row; mirrored to 24 columns. */
  rows: Record<number, string>;
  /** Left eye's left column; the right eye mirrors it. */
  eyeX: number;
  eyeY: number;
  mouthY: number;
  blushY: number;
  /** Row where accessories sit. */
  top: number;
  accessories: AccessoryName[];
  /** Lighter belly or muzzle: centre row and radii. */
  patch?: { y: number; rx: number; ry: number };
  accent: "pink" | "orange" | "seeded";
  mouths?: MouthName[];
  eyes?: EyeName[];
}

const BODIES = {
  slime: {
    rows: {
      5: "........####",
      6: "......######",
      7: ".....#######",
      8: "....########",
      9: "...#########",
      10: "...#########",
      11: "..##########",
      12: "..##########",
      13: "..##########",
      14: ".###########",
      15: ".###########",
      16: ".###########",
      17: ".###########",
      18: ".###########",
      19: ".###########",
      20: "..##########",
    },
    eyeX: 7,
    eyeY: 11,
    mouthY: 15,
    blushY: 14,
    top: 5,
    accessories: ["sprout", "bow", "flower", "crown"],
    accent: "pink",
  },
  cat: {
    rows: {
      2: "...#........",
      3: "...##.......",
      4: "...#a#......",
      5: "...#aa#.....",
      6: "...#aaa#####",
      7: "...#########",
      8: "..##########",
      9: "..##########",
      10: ".###########",
      11: ".###########",
      12: ".###########",
      13: ".###########",
      14: ".###########",
      15: ".###########",
      16: "..##########",
      17: "..##########",
      18: "...#########",
      19: "....########",
      20: "......######",
    },
    eyeX: 6,
    eyeY: 11,
    mouthY: 15,
    blushY: 14,
    top: 6,
    accessories: ["bow", "flower"],
    patch: { y: 16, rx: 3.5, ry: 1.8 },
    accent: "pink",
    mouths: ["cat", "cat", "smile", "open", "tiny"],
  },
  bunny: {
    rows: {
      1: "....##......",
      2: "...####.....",
      3: "...#aa#.....",
      4: "...#aa#.....",
      5: "...#aa#.....",
      6: "...#aa#.....",
      7: "...#aa#.....",
      8: "....##......",
      9: "....########",
      10: "..##########",
      11: ".###########",
      12: ".###########",
      13: ".###########",
      14: ".###########",
      15: ".###########",
      16: ".###########",
      17: ".###########",
      18: "..##########",
      19: "..##########",
      20: "...#########",
      21: ".....#######",
    },
    eyeX: 6,
    eyeY: 13,
    mouthY: 17,
    blushY: 16,
    top: 9,
    accessories: ["bow", "flower"],
    patch: { y: 18, rx: 3.5, ry: 1.8 },
    accent: "pink",
  },
  bear: {
    rows: {
      2: "..####......",
      3: ".#aaaa#.....",
      4: ".#aa########",
      5: ".###########",
      6: ".###########",
      7: ".###########",
      8: ".###########",
      9: ".###########",
      10: ".###########",
      11: ".###########",
      12: ".###########",
      13: ".###########",
      14: ".###########",
      15: "..##########",
      16: "..##########",
      17: "...#########",
      18: "....########",
      19: "......######",
    },
    eyeX: 5,
    eyeY: 9,
    mouthY: 14,
    blushY: 12,
    top: 4,
    accessories: ["bow", "flower", "crown"],
    patch: { y: 14.5, rx: 4.2, ry: 2.6 },
    accent: "pink",
    mouths: ["smile", "tiny", "open", "cat"],
  },
  frog: {
    rows: {
      5: "...###......",
      6: "..#####.....",
      7: "..#####.....",
      8: "..##########",
      9: ".###########",
      10: ".###########",
      11: ".###########",
      12: ".###########",
      13: ".###########",
      14: ".###########",
      15: "..##########",
      16: "..##########",
      17: "...#########",
      18: ".....#######",
    },
    eyeX: 3,
    eyeY: 6,
    mouthY: 11,
    blushY: 10,
    top: 8,
    accessories: ["crown", "flower"],
    patch: { y: 15.5, rx: 5.5, ry: 2 },
    accent: "pink",
    mouths: ["wide", "wide", "smile", "open"],
    eyes: ["round", "big", "dot", "happy"],
  },
  chick: {
    rows: {
      1: "..........#.",
      2: "...........#",
      3: "........####",
      4: "......######",
      5: ".....#######",
      6: "....########",
      7: "...#########",
      8: "...#########",
      9: "..##########",
      10: "..##########",
      11: "..##########",
      12: ".###########",
      13: ".###########",
      14: ".###########",
      15: ".###########",
      16: ".###########",
      17: "..##########",
      18: "..##########",
      19: "...#########",
      20: ".....#######",
      21: ".......aa...",
    },
    eyeX: 7,
    eyeY: 10,
    mouthY: 13,
    blushY: 13,
    top: 3,
    accessories: ["flower", "bow"],
    patch: { y: 17, rx: 4.5, ry: 2.2 },
    accent: "orange",
    mouths: ["beak"],
  },
  ghost: {
    rows: {
      3: "........####",
      4: "......######",
      5: ".....#######",
      6: "....########",
      7: "...#########",
      8: "...#########",
      9: "..##########",
      10: "..##########",
      11: "..##########",
      12: ".###########",
      13: ".###########",
      14: "..##########",
      15: "..##########",
      16: "..##########",
      17: "..##########",
      18: "..##########",
      19: "..##########",
      20: "..####...###",
      21: "...##.....##",
    },
    eyeX: 7,
    eyeY: 9,
    mouthY: 13,
    blushY: 12,
    top: 3,
    accessories: ["bow", "crown", "flower"],
    accent: "pink",
    mouths: ["ooh", "smile", "open", "tiny"],
  },
  robot: {
    rows: {
      1: "...........a",
      2: "...........a",
      3: "...........#",
      4: "...#########",
      5: "..##########",
      6: "..##########",
      7: "..##########",
      8: "..##########",
      9: ".a##########",
      10: ".a##########",
      11: ".a##########",
      12: "..##########",
      13: "..##########",
      14: "..##########",
      15: "..##########",
      16: "...#########",
      17: ".......#####",
      18: ".....#######",
      19: "....######aa",
      20: "....########",
      21: "....########",
    },
    eyeX: 6,
    eyeY: 8,
    mouthY: 12,
    blushY: 11,
    top: 4,
    accessories: [],
    accent: "seeded",
    mouths: ["smile", "tiny", "open", "wide"],
    eyes: ["big", "round", "tall", "happy", "wink"],
  },
} satisfies Record<string, BodyDef>;

type SpriteName = keyof typeof BODIES;
const SPRITE_NAMES = Object.keys(BODIES) as SpriteName[];

// ------------------------------------------------------------------ faces

/** Legend: e eye, w shine, W soft glint. Both eyes use the same drawing so the shine sits top-left on each. */
const EYES = {
  round: ["we", "ee", "ee"],
  big: ["wee", "eee", "eeW"],
  tall: ["we", "ee", "ee", "eW"],
  happy: [".e.", "e.e"],
  dot: ["we", "ee"],
  wink: ["we", "ee", "ee"],
} as const;
type EyeName = keyof typeof EYES;
const DEFAULT_EYES: EyeName[] = ["round", "round", "big", "big", "tall", "happy", "happy", "dot", "wink"];

/** Legend: m mouth, t tongue, k beak, K beak shade. */
const MOUTHS = {
  smile: ["m..m", ".mm."],
  cat: ["m.mm.m", ".m..m."],
  open: ["mmmm", "mttm", ".mm."],
  tiny: ["mm"],
  ooh: [".mm.", "m..m", ".mm."],
  wide: ["m......m", ".mmmmmm."],
  beak: ["kkkk", ".KK."],
} as const;
type MouthName = keyof typeof MOUTHS;
const DEFAULT_MOUTHS: MouthName[] = ["smile", "smile", "cat", "open", "tiny", "ooh"];

// ------------------------------------------------------------------ accessories

/** Legend: G leaf, g leaf shade, r ribbon, R ribbon shade, p petal, y gold, Y gold shade. */
const ACCESSORIES = {
  sprout: { art: ["GG.GG", ".GgG.", "..g.."], place: "top" },
  bow: { art: ["rr.rr", "rRRRr", "rr.rr"], place: "side" },
  flower: { art: [".p.", "pyp", ".p."], place: "side" },
  crown: { art: ["y.y.y", "yyyyy", "YYYYY"], place: "top" },
} as const;
type AccessoryName = keyof typeof ACCESSORIES;

// ------------------------------------------------------------------ colour

const ACCENT_HUES = [345, 20, 48, 140, 190, 230, 285];
const FIXED = {
  eye: "#2B2438",
  shine: "#FFFFFF",
  glint: "#CFC8E8",
  mouth: "#4A2A3C",
  tongue: "#FF7F9C",
  blush: "#FF8FAB",
  pink: "#FFB3C7",
  pinkShade: "#F08BA6",
  orange: "#FFB347",
  orangeShade: "#E8892B",
  leaf: "#7CD67C",
  leafShade: "#3E9A4E",
  ribbon: "#FF6FA0",
  ribbonShade: "#D94A7C",
  petal: "#FFFFFF",
  gold: "#FFD54A",
  goldShade: "#E0A82E",
};

// ------------------------------------------------------------------ output

/** A horizontal run of same-coloured pixels; null colour is transparent. */
export interface PixelAvatar {
  sprite: SpriteName;
  background: string;
  body: string;
  /** Runs per row, top to bottom. */
  rows: PixelRun[][];
}

interface Traits {
  sprite: SpriteName;
  palette: Palette;
  accent: string;
  accentShade: string;
  eyes: EyeName;
  mouth: MouthName;
  blush: boolean;
  accessory: AccessoryName | null;
}

type Cell = { kind: "empty" } | { kind: "body" } | { kind: "accent" } | { kind: "paint"; color: string };

function draw(traits: Traits): PixelAvatar {
  const body: BodyDef = BODIES[traits.sprite];
  const grid: Cell[][] = Array.from({ length: SPRITE_SIZE }, () => Array.from({ length: SPRITE_SIZE }, (): Cell => ({ kind: "empty" })));
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < SPRITE_SIZE && y < SPRITE_SIZE;
  const kindAt = (x: number, y: number) => (inside(x, y) ? grid[y]![x]!.kind : "empty");
  const solid = (x: number, y: number) => kindAt(x, y) !== "empty";

  // Silhouette, mirrored.
  for (const [rowKey, half] of Object.entries(body.rows)) {
    const y = Number(rowKey);
    const full = half + half.split("").reverse().join("");
    for (let x = 0; x < SPRITE_SIZE; x++) {
      if (full[x] === "#") grid[y]![x] = { kind: "body" };
      else if (full[x] === "a") grid[y]![x] = { kind: "accent" };
    }
  }

  // Accessory, placed before outlining so it gets an outline too.
  if (traits.accessory) {
    const { art, place } = ACCESSORIES[traits.accessory];
    const width = art[0]!.length;
    const originX = place === "top" ? CENTER - Math.ceil(width / 2) : CENTER + 3;
    const originY = place === "top" ? body.top - art.length : body.top - 1;
    const paints: Record<string, string> = {
      G: FIXED.leaf,
      g: FIXED.leafShade,
      r: FIXED.ribbon,
      R: FIXED.ribbonShade,
      p: FIXED.petal,
      y: FIXED.gold,
      Y: FIXED.goldShade,
    };
    art.forEach((line, dy) =>
      line.split("").forEach((char, dx) => {
        const color = paints[char];
        if (color && inside(originX + dx, originY + dy)) grid[originY + dy]![originX + dx] = { kind: "paint", color };
      }),
    );
  }

  let minY = SPRITE_SIZE;
  let maxY = 0;
  grid.forEach((line, y) => {
    if (line.some((cell) => cell.kind === "body")) {
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  });
  const midY = (minY + maxY) / 2;

  // Shading, lit from the top-left.
  const { palette } = traits;
  const colors: (string | null)[][] = grid.map((line, y) =>
    line.map((cell, x) => {
      if (cell.kind === "empty") return null;
      if (cell.kind === "paint") return cell.color;
      if (cell.kind === "accent") return !solid(x, y + 1) || !solid(x + 1, y) ? traits.accentShade : traits.accent;
      const bottom = !solid(x, y + 1);
      if (bottom && y >= midY) return palette.deep;
      if (bottom || !solid(x + 1, y) || (y >= midY && !solid(x, y + 2))) return palette.shade;
      if (!solid(x, y - 1) || !solid(x - 1, y)) return palette.light;
      if (body.patch) {
        const dx = (x + 0.5 - CENTER) / body.patch.rx;
        const dy = (y - body.patch.y) / body.patch.ry;
        if (dx * dx + dy * dy <= 1) return palette.belly;
      }
      return palette.body;
    }),
  );

  // Specular highlight: a small cluster near the top-left of the head.
  for (let y = minY + 1; y < maxY; y++) {
    const line = grid[y]!;
    if (line.filter((cell) => cell.kind === "body").length < 10) continue;
    const hx = line.findIndex((cell) => cell.kind === "body") + 2;
    for (const [sx, sy] of [
      [hx, y + 1],
      [hx + 1, y + 1],
      [hx, y + 2],
    ] as const) {
      if (kindAt(sx, sy) === "body" && solid(sx, sy - 1) && solid(sx - 1, sy)) colors[sy]![sx] = palette.highlight;
    }
    break;
  }

  // Face, painted only onto the body.
  const paintFace = (art: readonly string[], originX: number, originY: number, map: Record<string, string>) =>
    art.forEach((line, dy) =>
      line.split("").forEach((char, dx) => {
        const color = map[char];
        const px = originX + dx;
        const py = originY + dy;
        if (color && inside(px, py) && grid[py]![px]!.kind === "body") colors[py]![px] = color;
      }),
    );
  const eyeMap = { e: FIXED.eye, w: FIXED.shine, W: FIXED.glint };
  const rightArt = EYES[traits.eyes];
  const leftArt = traits.eyes === "wink" ? EYES.happy : rightArt;
  const eyeWidth = rightArt[0]!.length;
  const leftX = body.eyeX;
  const rightX = SPRITE_SIZE - body.eyeX - eyeWidth;
  paintFace(leftArt, leftX + eyeWidth - leftArt[0]!.length, body.eyeY + rightArt.length - leftArt.length, eyeMap);
  paintFace(rightArt, rightX, body.eyeY, eyeMap);

  const mouth = MOUTHS[traits.mouth];
  paintFace(mouth, Math.floor(CENTER - mouth[0]!.length / 2), body.mouthY, { m: FIXED.mouth, t: FIXED.tongue, k: FIXED.orange, K: FIXED.orangeShade });

  if (traits.blush) {
    paintFace(["cc"], leftX - 1, body.blushY, { c: FIXED.blush });
    paintFace(["cc"], rightX + eyeWidth - 1, body.blushY, { c: FIXED.blush });
  }

  // Outline: every empty pixel touching the shape.
  grid.forEach((line, y) =>
    line.forEach((cell, x) => {
      if (cell.kind === "empty" && (solid(x + 1, y) || solid(x - 1, y) || solid(x, y + 1) || solid(x, y - 1))) colors[y]![x] = palette.outline;
    }),
  );

  return { sprite: traits.sprite, background: palette.background, body: palette.body, rows: toRuns(colors) };
}

function traitsFor(sprite: SpriteName, palette: Palette, accentHue: number, next: () => number): Traits {
  const body: BodyDef = BODIES[sprite];
  const accent =
    body.accent === "orange"
      ? { accent: FIXED.orange, accentShade: FIXED.orangeShade }
      : body.accent === "pink"
        ? { accent: FIXED.pink, accentShade: FIXED.pinkShade }
        : { accent: hslToHex(accentHue, 85, 72), accentShade: hslToHex(shiftHue(accentHue, 250, 14), 80, 58) };
  const eyes = pick(next, body.eyes ?? DEFAULT_EYES);
  const mouth = pick(next, body.mouths ?? DEFAULT_MOUTHS);
  const blush = next() < 0.75;
  const accessory = next() < 0.45 && body.accessories.length > 0 ? pick(next, body.accessories) : null;
  return { sprite, palette, ...accent, eyes, mouth, blush, accessory };
}

// ------------------------------------------------------------------ public API

export interface AvatarOptions {
  /** Drawn on a dark theme: pastel backgrounds become a deep tint of the body colour so they don't glare. */
  dark?: boolean;
}

function withTheme(avatar: PixelAvatar, palette: Palette, options: AvatarOptions): PixelAvatar {
  return options.dark ? { ...avatar, background: darkBackground(palette) } : avatar;
}

export function pixelAvatar(seed: string, palette: number | null = null, options: AvatarOptions = {}): PixelAvatar {
  const next = rng(seed);
  const sprite = pick(next, SPRITE_NAMES);
  const seeded = pick(next, PALETTES);
  const colors = palette === null ? seeded : PALETTES[palette % PALETTES.length]!;
  const accentHue = pick(next, ACCENT_HUES);
  return withTheme(draw(traitsFor(sprite, colors, accentHue, next)), colors, options);
}

// ================================================================== shared/avatar-options.ts

export const AVATAR_STYLES = ["pixel", "modern", "orbital"] as const;
export type AvatarStyle = typeof AVATAR_STYLES[number];

/** Keep legacy avatars pixel-based until their owner chooses another style. */
export function avatarStyle(value?: string): AvatarStyle {
  return value === "modern" || value === "orbital" ? value : "pixel";
}

export interface AvatarLayer {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  color: string;
  rotation?: number;
  opacity?: number;
}

/** A 100-unit drawing made of rounded shapes, shared by every client and size. */
export function smoothAvatar(seed: string, style: Exclude<AvatarStyle, "pixel">, paletteIndex: number | null = null, dark = false): { background: string; layers: AvatarLayer[] } {
  const next = rng(seed);
  const automatic = Math.floor(next() * PALETTES.length);
  const index = paletteIndex !== null && Number.isSafeInteger(paletteIndex) ? ((paletteIndex % PALETTES.length) + PALETTES.length) % PALETTES.length : automatic;
  const palette = PALETTES[index]!;
  const variant = Math.floor(next() * 3);
  const tilt = Math.floor(next() * 13) - 6;
  const eyeHeight = 7 + Math.floor(next() * 5);
  const layers: AvatarLayer[] = [];
  const add = (x: number, y: number, width: number, height: number, radius: number, color: string, rotation?: number, opacity?: number) => layers.push({ x, y, width, height, radius, color, rotation, opacity });
  const background = dark ? darkBackground(palette) : palette.background;

  if (style === "orbital") {
    const angle = next() * Math.PI * 2;
    add(16, 16, 68, 68, 34, palette.shade, tilt);
    add(24, 24, 52, 52, 26, background);
    add(32, 32, 36, 36, variant === 0 ? 18 : 12, palette.body, tilt + 25);
    add(37, 35, 17, 10, 7, palette.highlight, tilt - 25, 0.75);
    add(43 + Math.cos(angle) * 30, 43 + Math.sin(angle) * 30, 14, 14, 7, palette.highlight);
    add(46 - Math.cos(angle) * 34, 46 - Math.sin(angle) * 34, 8, 8, 4, palette.deep);
  } else {
    // A broad face stays legible at 16 px; details add character at larger sizes.
    const radius = variant === 0 ? 30 : variant === 1 ? 21 : 15;
    if (variant === 2) {
      add(23, 18, 16, 26, 8, palette.shade, -18);
      add(62, 18, 16, 26, 8, palette.body, 18);
    } else {
      add(47, 14, 6, 18, 3, palette.shade, tilt);
      add(43, 11, 14, 12, 7, palette.body, tilt);
    }
    add(21, 29, 61, 56, radius, palette.deep, tilt);
    add(18, 25, 64, 56, radius, palette.body, tilt);
    add(26, 30, 32, 9, 5, palette.light, tilt - 10, 0.8);
    add(27, 42, 46, 27, 14, palette.outline, tilt);
    add(36, 49, 7, eyeHeight, 4, palette.highlight, tilt);
    add(57, 49, 7, eyeHeight, 4, palette.highlight, tilt);
    add(45, 72, 11, 3, 2, palette.deep, tilt);
  }
  return { background, layers };
}

// ================================================================== shared/pixel-svg.ts

/** Only literal hex colours can become SVG attributes; no markup, URLs or CSS. */
function color(value: string): string | null {
  return /^#(?:[a-f\d]{3}|[a-f\d]{4}|[a-f\d]{6}|[a-f\d]{8})$/i.test(value) ? value : null;
}

/** The web renderer uses one image instead of hundreds of React Native views. */
export function pixelSpriteDataUri(sprite: { background: string; rows: PixelRun[][] }, size: number, radius: number, grid: number, inset: boolean): string {
  if (![size, radius, grid].every(Number.isFinite) || size <= 0 || grid <= 0) return "";
  const inner = !inset || size <= 24 ? size : size * 0.82;
  const pixel = inner / grid;
  const offset = (size - inner) / 2;
  const corners = Math.max(0, Math.min(radius, size / 2));
  const rects: string[] = [];
  for (let y = 0; y < Math.min(sprite.rows.length, grid); y++) {
    for (const run of sprite.rows[y]!) {
      const fill = run.color && color(run.color);
      if (!fill || !Number.isFinite(run.x) || !Number.isFinite(run.width) || run.width <= 0 || run.x < 0 || run.x >= grid) continue;
      const width = Math.min(run.width, grid - run.x) * pixel + 0.3;
      rects.push(`<rect x="${offset + run.x * pixel}" y="${offset + y * pixel}" width="${width}" height="${pixel + 0.3}" fill="${fill}"/>`);
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><defs><clipPath id="frame"><rect width="${size}" height="${size}" rx="${corners}"/></clipPath></defs><g clip-path="url(#frame)"><rect width="${size}" height="${size}" fill="${color(sprite.background) ?? "none"}"/>${rects.join("")}</g></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
