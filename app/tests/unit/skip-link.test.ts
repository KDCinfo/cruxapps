// Which pages keep a token in their address's fragment, where the skip link (components/SkipLink.vue) waits for the
// page to run rather than replace the token with "#main".
import { describe, expect, it } from 'vitest';
import { keepsFragmentToken, PATHS } from '../../shared/constants/site';

describe('keepsFragmentToken', () => {
  it('is true for the confirm page, with or without a trailing slash', () => {
    expect(keepsFragmentToken(PATHS.updatesConfirm)).toBe(true);
    expect(keepsFragmentToken(`${PATHS.updatesConfirm}/`)).toBe(true);
  });

  it('is false for every other page', () => {
    for (const path of [PATHS.home, PATHS.updates, `${PATHS.updates}/`, PATHS.privacy, PATHS.terms, '/no-such-page']) {
      expect(keepsFragmentToken(path), path).toBe(false);
    }
  });
});
