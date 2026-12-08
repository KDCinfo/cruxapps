// The picture a shared link shows (PREVIEW_IMAGE, made by scripts/make-preview-image.ts): on disk, a PNG at the size
// the meta tags give, and small enough for the link previews that copy it.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PREVIEW_IMAGE } from '#shared/constants/site';

const PUBLIC = new URL('../../public/', import.meta.url);
// Bluesky stores a link card's picture as a blob, and turns down one over a million bytes.
const MAX_BYTES = 1_000_000;

describe('the picture a shared link shows', () => {
  const file = readFileSync(new URL(`.${PREVIEW_IMAGE.path.split('?')[0]}`, PUBLIC));

  it('is a PNG at the size the tags say', () => {
    expect(file.subarray(1, 4).toString()).toBe('PNG');
    // A PNG's width and height are the first thing in its first chunk.
    expect(file.readUInt32BE(16)).toBe(PREVIEW_IMAGE.width);
    expect(file.readUInt32BE(20)).toBe(PREVIEW_IMAGE.height);
  });

  it('is small enough for Bluesky to keep', () => {
    expect(file.length).toBeLessThan(MAX_BYTES);
  });
});
