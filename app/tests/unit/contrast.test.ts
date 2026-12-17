// The site's colours (assets/css/tokens.css), checked for WCAG AA on every surface they're drawn on: the page, a card,
// the notebook's sticky note, the sign-up form's white field, and each toy's own tile in the toy box look. Text 4.5:1;
// a control's edge or a focus ring 3:1. A new text colour or surface joins the lists here. (The e2e suite measures
// every control's ring in every look, as drawn: tests/e2e/accessibility.spec.ts.)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrast } from './support/contrast';

const TEXT = 4.5;
const MARK = 3;

const TOKENS = readFileSync(new URL('../../app/assets/css/tokens.css', import.meta.url), 'utf8');
const WHITE = '#ffffff';

// A token's six-digit hex value from tokens.css, following a token that names another (`var(--accent)`).
function token(name: string): string {
  const value = new RegExp(`--${name}:\\s*(#[0-9a-f]{6}|var\\(--[a-z-]+\\))\\s*;`, 'i').exec(TOKENS)?.[1];
  if (!value) {
    throw new Error(`No six-digit hex token --${name} in tokens.css.`);
  }
  const alias = /^var\(--([a-z-]+)\)$/i.exec(value)?.[1];
  return alias ? token(alias) : value;
}

// The surfaces words sit on: the page, a card, and the sticky note.
const SURFACES = ['page', 'surface', 'tip'];

describe('the site\'s colours', () => {
  it('give every kind of text 4.5:1 on the page, a card and the sticky note', () => {
    for (const surface of SURFACES) {
      // The fill is text too: the word pages' smaller headings.
      for (const text of ['ink', 'muted', 'accent', 'fill', 'error']) {
        expect(contrast(token(text), token(surface)), `--${text} on --${surface}`).toBeGreaterThanOrEqual(TEXT);
      }
    }
  });

  it('give the buttons\' words 4.5:1 on their fill, on its hover, and the other way round', () => {
    for (const fill of ['fill', 'fill-hover']) {
      expect(contrast(token('on-fill'), token(fill)), `--on-fill on --${fill}`).toBeGreaterThanOrEqual(TEXT);
    }
  });

  it('give the focus ring and the chosen look\'s pill 3:1 against the page and a card', () => {
    for (const mark of ['focus-ring', 'fill']) {
      for (const surface of ['page', 'surface']) {
        expect(contrast(token(mark), token(surface)), `--${mark} against --${surface}`).toBeGreaterThanOrEqual(MARK);
      }
    }
  });

  it('give the email field\'s words, edge and focus ring what they need on the white field and the card around it', () => {
    expect(contrast(token('ink'), WHITE)).toBeGreaterThanOrEqual(TEXT);
    for (const edge of ['muted', 'error', 'focus-ring']) {
      for (const surface of ['page', 'surface', null]) {
        const behind = surface ? token(surface) : WHITE;
        expect(contrast(token(edge), behind), `--${edge} against ${surface ?? 'the field'}`).toBeGreaterThanOrEqual(MARK);
      }
    }
  });

  it('give the focus ring 3:1 on the toy box\'s dark tiles, in the light ink each one sets it to (looks/toybox.css)', () => {
    for (const [ring, tile] of [['orrery-ink', 'orrery-bg'], ['drift-ink', 'drift-bg'], ['on-fill', 'fill']]) {
      expect(contrast(token(ring!), token(tile!)), `--${ring} against --${tile}`).toBeGreaterThanOrEqual(MARK);
    }
  });

  it('give each toy\'s own tile 4.5:1 for its words, its label and its button', () => {
    const pairs = [
      ['orrery-ink', 'orrery-bg'],
      ['orrery-muted', 'orrery-bg'],
      ['orrery-bg', 'orrery-tag'],
      ['clock-ink', 'clock-bg'],
      ['on-fill', 'clock-tag'],
      ['drift-ink', 'drift-bg'],
      ['drift-muted', 'drift-bg'],
      ['drift-bg', 'drift-tag'],
      ['guess-ink', 'guess-bg'],
      ['muted', 'guess-bg'],
      ['on-fill', 'guess-tag'],
    ];
    for (const [text, behind] of pairs) {
      expect(contrast(token(text!), token(behind!)), `--${text} on --${behind}`).toBeGreaterThanOrEqual(TEXT);
    }
  });
});
