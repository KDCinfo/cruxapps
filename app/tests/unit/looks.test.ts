// public/look.js, which sets the site's look before a page paints: run as written, in a sandbox standing in for the
// browser (the page's <html>, its storage, and the date). It agrees with shared/constants/looks.ts on the looks and
// the storage key, gives a kept look first, and otherwise turns to the next look each day at the visitor's midnight,
// starting on a Monday.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { LOOK_IDS, LOOK_STORAGE_KEY } from '#shared/constants/looks';

const SCRIPT = readFileSync(new URL('../../public/look.js', import.meta.url), 'utf8');

/** What the script set on <html>, run on a given local date with a given stored value (or blocked storage). */
function runLook(options: { at: Date; stored?: string | null; storageBlocked?: boolean }): Record<string, string> {
  const attributes: Record<string, string> = {};
  const localStorage = {
    getItem(key: string): string | null {
      if (options.storageBlocked) {
        throw new Error('SecurityError: storage is blocked');
      }
      return key === LOOK_STORAGE_KEY ? (options.stored ?? null) : null;
    },
  };
  // The visitor's clock: `new Date()` is the given moment; everything else is the real Date.
  const FixedDate = class extends Date {
    constructor() {
      super(options.at.getTime());
    }
  };
  runInNewContext(SCRIPT, {
    Date: FixedDate,
    document: { documentElement: { setAttribute: (name: string, value: string) => (attributes[name] = value) } },
    Math,
    window: { localStorage },
  });
  return attributes;
}

// A local date at a given hour (the script reads the visitor's own calendar date).
const on = (year: number, month: number, day: number, hour = 12) => new Date(year, month - 1, day, hour);

describe('public/look.js', () => {
  it('lists the same looks, in the same order, and the same storage key as shared/constants/looks.ts', () => {
    const looks = /const LOOKS = \[([^\]]*)\]/.exec(SCRIPT)?.[1]?.match(/'[^']+'/g)?.map((id) => id.slice(1, -1));
    expect(looks).toEqual([...LOOK_IDS]);
    expect(/const KEY = '([^']+)'/.exec(SCRIPT)?.[1]).toBe(LOOK_STORAGE_KEY);
  });

  it('wears the first look on a Monday and the next one each day after', () => {
    // 2026-11-30 is a Monday.
    for (let offset = 0; offset < 14; offset++) {
      const attributes = runLook({ at: on(2026, 11, 30 + offset) });
      const expected = LOOK_IDS[offset % LOOK_IDS.length];
      expect(attributes['data-layout'], `day ${offset}`).toBe(expected);
      expect(attributes['data-look-today'], `day ${offset}`).toBe(expected);
    }
  });

  it('gives each of the seven looks its own day of the week, Monday to Sunday', () => {
    expect(LOOK_IDS).toHaveLength(7);
    // 2026-11-30 is a Monday; 2026-12-06 the Sunday after it, and 2026-12-07 the next Monday.
    expect(runLook({ at: on(2026, 11, 30) })['data-layout']).toBe(LOOK_IDS[0]);
    expect(runLook({ at: on(2026, 12, 6) })['data-layout']).toBe(LOOK_IDS[6]);
    expect(runLook({ at: on(2026, 12, 7) })['data-layout']).toBe(LOOK_IDS[0]);
  });

  it('keeps one look all day, changing at the visitor\'s midnight', () => {
    expect(runLook({ at: on(2026, 11, 30, 0) })['data-layout']).toBe(runLook({ at: on(2026, 11, 30, 23) })['data-layout']);
    expect(runLook({ at: on(2026, 12, 1, 0) })['data-layout']).not.toBe(runLook({ at: on(2026, 11, 30, 23) })['data-layout']);
  });

  it('wears a kept look instead, and still says what today\'s would be', () => {
    const kept = LOOK_IDS.at(-1)!;
    const attributes = runLook({ at: on(2026, 11, 30), stored: kept });
    expect(attributes['data-layout']).toBe(kept);
    expect(attributes['data-look-today']).toBe(LOOK_IDS[0]);
  });

  it('ignores a stored value that isn\'t a look, and works when storage is blocked', () => {
    expect(runLook({ at: on(2026, 11, 30), stored: 'neon' })['data-layout']).toBe(LOOK_IDS[0]);
    expect(runLook({ at: on(2026, 11, 30), storageBlocked: true })['data-layout']).toBe(LOOK_IDS[0]);
  });
});
