// WCAG 2 contrast, for the test that checks the site's colours (text 4.5:1, marks 3:1).

// One sRGB channel (0 to 255) in linear light.
function linear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/**
 * A colour's relative luminance, from 0 (black) to 1 (white).
 * @param hex - A six-digit hex colour, such as #242c29.
 */
export function luminance(hex: string): number {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) {
    throw new Error(`Not a six-digit hex colour: ${hex}`);
  }
  const [r, g, b] = match.slice(1).map((part) => linear(parseInt(part, 16)));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/**
 * The contrast ratio between two colours, from 1 (the same) to 21 (black on white).
 * @param a - A six-digit hex colour.
 * @param b - Another.
 */
export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}
