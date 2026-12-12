// What the dev-server specs share: the site's pages, a watch on the console, the wait for hydration, and a toy's card
// on the home page.
import { expect, type Locator, type Page } from '@playwright/test';
import { HOME_SECTION_IDS, PATHS } from '#shared/constants/site';
import type { Toy } from '~/constants/toys';

// Every page the site has, for the checks each one must pass.
export const SITE_PAGES = [PATHS.home, PATHS.updates, PATHS.updatesConfirm, PATHS.privacy, PATHS.terms];

/**
 * Starts collecting what a page reports as wrong: console errors and uncaught exceptions.
 * @param page - The page, before its first navigation.
 * @returns The messages so far (the list fills as the page runs).
 */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

// Waits for Vue to have taken over the page, so its buttons and links do what they say.
export async function waitForHydration(page: Page): Promise<void> {
  await expect.poll(() => page.evaluate(() => '__vue_app__' in (document.querySelector('#__nuxt') ?? {}))).toBe(true);
}

/** A toy's card in the collection: the card itself, and its small print's <details> and the summary that opens it. */
export function toyCard(page: Page, toy: Toy): { card: Locator; details: Locator; summary: Locator } {
  const card = page.locator(`#${HOME_SECTION_IDS.collection} #${toy.id}`);
  return {
    card,
    details: card.locator('details'),
    summary: card.locator('summary'),
  };
}
