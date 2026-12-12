// Contrast as it's drawn, in every look, on every page (and the not-found page): every word 4.5:1 against what's
// behind it (3:1 when it's large), and every control's focus ring 3:1 (WCAG 1.4.3 and 1.4.11). The colours themselves
// are checked in tests/unit/contrast.test.ts; this checks how each look puts them together, which a token pair can't
// (a look can set a control on a toy's own dark tile).
//
// What's behind a thing is its background colours, composited from the nearest opaque one up. Two blind spots: a
// picture under words isn't seen (none of the looks puts words on one), and a gradient with no colour of its own (the
// trading cards' striped next-toy card) can't be measured, so its words are left to the unit test's token pairs. A
// look's texture over an opaque colour (the notebook's dot grid) counts as that colour.
import { expect, test, type Page } from '@playwright/test';
import { LOOK_IDS, LOOK_STORAGE_KEY } from '#shared/constants/looks';
import { SITE_PAGES, waitForHydration } from './helpers';

const PAGES = [...SITE_PAGES, '/no-such-page'];

/** What a sweep found too faint: where, how faint, and the two colours. */
interface Faint {
  what: string;
  ratio: number;
  colour: string;
  behind: string;
}

/**
 * Measures the page as drawn. 'text' checks every visible word; 'rings' focuses each control in turn and checks its
 * ring (run it after a key press, so focusing by script shows the ring as a keyboard would).
 * @param page - The page, hydrated and ready.
 * @param mode - What to measure.
 * @returns What fell short; empty when everything passes.
 */
function sweep(page: Page, mode: 'rings' | 'text'): Promise<Faint[]> {
  return page.evaluate((mode) => {
    type Rgba = [number, number, number, number];
    const TEXT = 4.5;
    const LARGE_TEXT = 3;
    const RING = 3;
    const parse = (colour: string): Rgba => {
      const parts = (/rgba?\(([^)]+)\)/.exec(colour)?.[1] ?? '0 0 0 0').split(/[\s,/]+/).filter(Boolean).map(Number);
      return [parts[0]!, parts[1]!, parts[2]!, parts[3] ?? 1];
    };
    const over = ([r, g, b, a]: Rgba, under: Rgba): Rgba =>
      [r * a + under[0] * (1 - a), g * a + under[1] * (1 - a), b * a + under[2] * (1 - a), 1];
    const linear = (channel: number) => {
      const c = channel / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    const luminance = ([r, g, b]: Rgba) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    const ratioOf = (a: Rgba, b: Rgba) => {
      const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (light! + 0.05) / (dark! + 0.05);
    };
    const css = ([r, g, b]: Rgba) => `rgb(${[r, g, b].map(Math.round).join(', ')})`;
    // The colour behind an element, or null where a gradient with no colour of its own is in the way.
    const behind = (start: Element | null): Rgba | null => {
      const layers: Rgba[] = [];
      for (let node = start; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        const layer = parse(style.backgroundColor);
        if (style.backgroundImage !== 'none' && layer[3] < 1) {
          return null;
        }
        if (layer[3] > 0) {
          layers.push(layer);
          if (layer[3] === 1) {
            break;
          }
        }
      }
      return layers.reverse().reduce<Rgba>((under, layer) => over(layer, under), [255, 255, 255, 1]);
    };
    // An element's opacity, with its ancestors'.
    const opacity = (element: Element) => {
      let product = 1;
      for (let node: Element | null = element; node; node = node.parentElement) {
        product *= Number(getComputedStyle(node).opacity);
      }
      return product;
    };
    const describe = (element: Element) =>
      `${element.tagName.toLowerCase()} "${(element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 60)}"`;

    const faint: Faint[] = [];
    const root = document.querySelector('#__nuxt')!;
    if (mode === 'text') {
      const words = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const seen = new Set<Element>();
      for (let node = words.nextNode(); node; node = words.nextNode()) {
        const element = node.parentElement;
        if (!element || seen.has(element) || !node.textContent?.trim()) {
          continue;
        }
        seen.add(element);
        // Words read by screen readers only, words not drawn, and a control that's inactive (1.4.3 exempts it).
        if (element.closest('.visually-hidden, :disabled') || element.getClientRects().length === 0) {
          continue;
        }
        const alpha = opacity(element);
        const back = behind(element);
        if (alpha === 0 || back === null) {
          continue;
        }
        const style = getComputedStyle(element);
        const [r, g, b, a] = parse(style.color);
        const colour = over([r, g, b, a * alpha], back);
        const size = Number.parseFloat(style.fontSize);
        const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
        const ratio = ratioOf(colour, back);
        if (ratio < (large ? LARGE_TEXT : TEXT)) {
          faint.push({ behind: css(back), colour: css(colour), ratio: Math.round(ratio * 100) / 100, what: describe(element) });
        }
      }
      return faint;
    }
    for (const control of root.querySelectorAll<HTMLElement>('a[href], button, summary, input')) {
      // A look chooser's radio is hidden; the pill beside it shows the ring.
      const ringed = control instanceof HTMLInputElement && control.type === 'radio' ? control.nextElementSibling! : control;
      if (ringed.getClientRects().length === 0) {
        continue;
      }
      control.focus();
      // A control that can't take focus isn't one a keyboard reaches.
      if (document.activeElement !== control) {
        continue;
      }
      const style = getComputedStyle(ringed);
      // The ring is drawn 3 or 4px outside the control, on its container.
      const back = behind(ringed.parentElement);
      const ring = parse(style.outlineColor);
      const ratio = back ? ratioOf(ring, back) : 0;
      if (style.outlineStyle !== 'solid' || ratio < RING) {
        faint.push({
          behind: back ? css(back) : 'a gradient',
          colour: `${style.outlineStyle} ${style.outlineColor}`,
          ratio: Math.round(ratio * 100) / 100,
          what: describe(control),
        });
      }
    }
    return faint;
  }, mode);
}

/**
 * Opens a page in a look, ready to measure: hydrated, its waiting buttons enabled (so none is skipped), and with no
 * transitions, so nothing is caught halfway through a fade.
 */
async function openInLook(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await waitForHydration(page);
  await expect(page.locator('#__nuxt button:disabled')).toHaveCount(0);
  await page.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important; }' });
}

for (const look of LOOK_IDS) {
  test.describe(`the ${look} look`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(({ id, key }) => localStorage.setItem(key, id), { id: look, key: LOOK_STORAGE_KEY });
    });

    test('gives every word 4.5:1 against what\'s behind it, or 3:1 when it\'s large, on every page', async ({ page }) => {
      for (const path of PAGES) {
        await openInLook(page, path);
        expect(await sweep(page, 'text'), `${look} on ${path}`).toEqual([]);
      }
    });

    test('gives every control\'s focus ring 3:1 against what\'s behind it, on every page', async ({ page }) => {
      for (const path of PAGES) {
        await openInLook(page, path);
        await page.keyboard.press('Tab');
        expect(await sweep(page, 'rings'), `${look} on ${path}`).toEqual([]);
      }
    });
  });
}
