// The collection's list (app/constants/toys.ts): every toy complete, its picture on disk at the size it says, only a
// live toy with a real https site linking out, and no look keeping colors for a toy that isn't in it.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LIVE_TOYS, TOYS } from '~/constants/toys';

const PUBLIC = new URL('../../public/', import.meta.url);
const LOOKS = new URL('../../app/assets/css/looks/', import.meta.url);
// The card's own modifiers (components/ToyItem.vue, pages/index.vue), which aren't a toy's id.
const CARD_MODIFIERS = new Set(['next', 'tall', 'wide']);

// A JPEG's pixel size, from its start-of-frame marker (no image library needed).
function jpegSize(bytes: Uint8Array): { height: number; width: number } | null {
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      return null;
    }
    const marker = bytes[offset + 1]!;
    const length = (bytes[offset + 2]! << 8) + bytes[offset + 3]!;
    // SOF0 to SOF15, apart from DHT (C4), JPG (C8) and DAC (CC).
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: (bytes[offset + 5]! << 8) + bytes[offset + 6]!, width: (bytes[offset + 7]! << 8) + bytes[offset + 8]! };
    }
    offset += 2 + length;
  }
  return null;
}

describe('the collection', () => {
  it('has toys with unique ids and numbers, in order', () => {
    expect(TOYS.length).toBeGreaterThan(0);
    expect(new Set(TOYS.map((toy) => toy.id)).size).toBe(TOYS.length);
    expect(TOYS.map((toy) => toy.number)).toEqual(TOYS.map((_, i) => String(i + 1).padStart(2, '0')));
    for (const toy of TOYS) {
      expect(toy.id, toy.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    }
  });

  it('gives every toy its words', () => {
    for (const toy of TOYS) {
      for (const field of ['title', 'category', 'tag', 'subtitle', 'cta', 'alt', 'description', 'detail', 'note'] as const) {
        expect(toy[field].trim(), `${toy.id} ${field}`).not.toBe('');
      }
      // The notebook's notes are optional, but never blank when given.
      if (toy.notes) {
        expect(toy.notes.caption.trim(), `${toy.id} caption`).not.toBe('');
        expect(toy.notes.scribble.trim(), `${toy.id} scribble`).not.toBe('');
      }
    }
  });

  it('links out only from a live toy, and only to an https origin', () => {
    for (const toy of TOYS) {
      if (toy.status === 'live') {
        expect(toy.url, toy.id).toMatch(/^https:\/\/[a-z0-9.-]+$/);
      }
    }
    expect(LIVE_TOYS.map((toy) => toy.id)).toEqual(TOYS.filter((toy) => toy.status === 'live').map((toy) => toy.id));
  });

  it('names only toys in the collection in the looks\' toy-specific rules', () => {
    const ids = new Set(TOYS.map((toy) => toy.id));
    for (const file of readdirSync(LOOKS).filter((name) => name.endsWith('.css'))) {
      const css = readFileSync(new URL(file, LOOKS), 'utf8');
      for (const [, id] of css.matchAll(/\.toy--([a-z0-9-]+)/g)) {
        if (!CARD_MODIFIERS.has(id!)) {
          expect(ids.has(id!), `${file}: .toy--${id}`).toBe(true);
        }
      }
    }
  });

  it('has every toy\'s picture on disk, at the size the list gives', () => {
    for (const { image } of TOYS) {
      const file = new URL(`.${image.src}`, PUBLIC);
      expect(existsSync(file), image.src).toBe(true);
      expect(jpegSize(readFileSync(file)), image.src).toEqual({ height: image.height, width: image.width });
    }
  });
});
