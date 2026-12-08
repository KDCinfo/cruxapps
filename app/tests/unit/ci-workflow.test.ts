// CI's Playwright jobs run in Playwright's own image, whose browser matches one Playwright version. Bumping
// @playwright/test without the image (or the other way round) fails here, not in CI after a long wait with
// "Executable doesn't exist". (From Clock of Ages'.)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const WORKFLOW = read('../../../.github/workflows/ci.yml');
const PACKAGE = JSON.parse(read('../../package.json')) as { devDependencies: Record<string, string> };

describe('the CI workflow', () => {
  it('runs Playwright in the image for the installed Playwright version', () => {
    const version = PACKAGE.devDependencies['@playwright/test'];
    // An exact version, as the image tag needs.
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
    const images = [...WORKFLOW.matchAll(/image:\s*mcr\.microsoft\.com\/playwright:v([\d.]+)-\w+/g)].map((match) => match[1]);
    // Both Playwright jobs.
    expect(images).toHaveLength(2);
    expect(new Set(images)).toEqual(new Set([version]));
  });
});
