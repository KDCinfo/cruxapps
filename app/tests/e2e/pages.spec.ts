// The site's pages, against the dev server: each loads with its one <h1>, the header and footer link to one another
// (Updates loading as a new page, for its own security policy), the directories link to each toy's own pages, and
// /updates, with no email settings here, says updates aren't available yet. The confirm page reads its link's token
// and confirms only when its button is pressed.
import { expect, test } from '@playwright/test';
import { CONTACT_EMAIL, OPERATOR_SITE, PATHS, PREVIEW_IMAGE, UPDATES_FORM_ID } from '#shared/constants/site';
import { UPDATES_API_PATHS, UPDATES_STATUS } from '#shared/utils/updates-api';
import { COPY } from '~/constants/copy';
import { LIVE_TOYS } from '~/constants/toys';
import { waitForHydration, watchErrors } from './helpers';

const PAGES = [
  { heading: `${COPY.home.headingLead} ${COPY.home.headingEmphasis}`, path: PATHS.home },
  { heading: COPY.updates.heading, path: PATHS.updates },
  { heading: COPY.privacy.heading, path: PATHS.privacy },
  { heading: COPY.terms.heading, path: PATHS.terms },
];

for (const { heading, path } of PAGES) {
  test(`${path} has one <h1>, and its header and footer link to the site's pages`, async ({ page }) => {
    const errors = watchErrors(page);
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    const header = page.getByRole('banner');
    await expect(header.getByRole('link', { name: COPY.nav.brandLabel })).toHaveAttribute('href', PATHS.home);
    await expect(header.getByRole('link', { exact: true, name: COPY.nav.updates })).toHaveAttribute('href', PATHS.updates);
    const footer = page.getByRole('contentinfo');
    for (const [name, href] of [[COPY.nav.terms, PATHS.terms], [COPY.nav.privacy, PATHS.privacy], [COPY.nav.updates, PATHS.updates]]) {
      await expect(footer.getByRole('link', { exact: true, name })).toHaveAttribute('href', href!);
    }
    await waitForHydration(page);
    expect(errors).toEqual([]);
  });
}

test('the footer walks from page to page, and Updates loads as a page of its own', async ({ page }) => {
  await page.goto(PATHS.home);
  await waitForHydration(page);
  const footer = page.getByRole('contentinfo');
  const h1 = page.getByRole('heading', { level: 1 });

  await footer.getByRole('link', { exact: true, name: COPY.nav.privacy }).click();
  await expect(page).toHaveURL(PATHS.privacy);
  await expect(h1).toHaveText(COPY.privacy.heading);
  await footer.getByRole('link', { exact: true, name: COPY.nav.terms }).click();
  await expect(page).toHaveURL(PATHS.terms);
  await expect(h1).toHaveText(COPY.terms.heading);

  // A marker that survives the app's own route changes but not a page load.
  await page.evaluate(() => {
    (window as unknown as { sameDocument: boolean }).sameDocument = true;
  });
  await footer.getByRole('link', { exact: true, name: COPY.nav.updates }).click();
  await expect(page).toHaveURL(PATHS.updates);
  await expect(h1).toHaveText(COPY.updates.heading);
  expect(await page.evaluate(() => (window as unknown as { sameDocument?: boolean }).sameDocument)).toBeUndefined();
  await expect(footer.getByRole('link', { exact: true, name: COPY.nav.updates })).toHaveAttribute('aria-current', 'page');
});

test('the home page\'s link to the sign-up form lands on it', async ({ page }) => {
  await page.goto(PATHS.home);
  await waitForHydration(page);
  await page.getByRole('main').getByRole('link', { name: COPY.home.nextSignup }).click();
  await expect(page).toHaveURL(`${PATHS.updates}#${UPDATES_FORM_ID}`);
  await expect(page.getByRole('heading', { level: 2, name: COPY.updates.formHeading })).toBeInViewport();
  await expect(page.getByRole('textbox', { name: COPY.updatesForm.emailLabel })).toBeVisible();
});

test('the header\'s links lead to the home page\'s sections', async ({ page }) => {
  await page.goto(PATHS.terms);
  await waitForHydration(page);
  await page.getByRole('banner').getByRole('link', { name: COPY.nav.about }).click();
  await expect(page.getByRole('heading', { level: 2, name: COPY.home.whyHeading })).toBeInViewport();
});

test('the home page\'s Why section says its developer is open to clients, and links to their site', async ({ page }) => {
  await page.goto(PATHS.home);
  const why = page.getByRole('region', { name: COPY.home.whyHeading });
  await expect(why.getByText(COPY.home.makerBody)).toBeVisible();
  await expect(why.getByRole('link', { name: COPY.home.makerLink })).toHaveAttribute('href', OPERATOR_SITE.url);
});

for (const [path, page_] of [[PATHS.updates, 'updates'], [PATHS.privacy, 'privacy'], [PATHS.terms, 'terms']] as const) {
  test(`${path} links to each live toy's own ${page_} page`, async ({ page }) => {
    await page.goto(path);
    const main = page.getByRole('main');
    for (const toy of LIVE_TOYS) {
      await expect(main.getByRole('link', { name: new RegExp(`^${toy.title}`) })).toHaveAttribute('href', `${toy.url}/${page_}`);
    }
  });
}

test('/privacy names the contact address', async ({ page }) => {
  await page.goto(PATHS.privacy);
  await expect(page.getByRole('main').getByRole('link', { name: CONTACT_EMAIL })).toHaveAttribute('href', `mailto:${CONTACT_EMAIL}`);
});

test('/updates, with no email settings here, says updates aren\'t available yet, and keeps the form', async ({ page }) => {
  await page.goto(PATHS.updates);
  const field = page.getByRole('textbox', { name: COPY.updatesForm.emailLabel });
  const submit = page.getByRole('button', { name: COPY.updatesForm.submit });
  // Disabled until the page has hydrated.
  await expect(submit).toBeEnabled();

  // An address that isn't one is caught at its field, without asking the server.
  await field.fill('ada@');
  await submit.click();
  await expect(field).toHaveAccessibleDescription(COPY.updatesForm.emailInvalid);
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field).toBeFocused();

  await field.fill('ada@example.com');
  const answered = page.waitForResponse(UPDATES_API_PATHS.subscribe);
  await submit.click();
  expect((await answered).status()).toBe(UPDATES_STATUS.unavailable);
  await expect(page.getByRole('main').getByRole('status')).toHaveText(COPY.updatesForm.unavailable);
  await expect(field).toHaveValue('ada@example.com');
  await expect(field).not.toHaveAttribute('aria-invalid');
});

test('/updates says what\'s wrong with the address under its field, ties it to the field, and moves focus there', async ({ page }) => {
  let posted = 0;
  page.on('request', (request) => {
    if (request.url().endsWith(UPDATES_API_PATHS.subscribe)) {
      posted += 1;
    }
  });
  await page.goto(PATHS.updates);
  const field = page.getByRole('textbox', { name: COPY.updatesForm.emailLabel });
  const submit = page.getByRole('button', { name: COPY.updatesForm.submit });
  await expect(submit).toBeEnabled();

  // Nothing typed, sent from the keyboard.
  await field.focus();
  await page.keyboard.press('Enter');
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveAccessibleDescription(COPY.updatesForm.emailMissing);
  await expect(field).toBeFocused();
  const error = page.getByText(COPY.updatesForm.emailMissing);
  const [fieldBox, errorBox] = [await field.boundingBox(), await error.boundingBox()];
  expect(errorBox!.y, 'the message sits under its field').toBeGreaterThanOrEqual(fieldBox!.y + fieldBox!.height);

  // Then something that isn't an address: the message changes, and stays tied to the field.
  await field.fill('ada');
  await page.keyboard.press('Enter');
  await expect(field).toHaveAccessibleDescription(COPY.updatesForm.emailInvalid);
  await expect(field).toBeFocused();
  // Neither was sent: the form checks the address itself.
  expect(posted).toBe(0);
});

test('the confirm page confirms only when its button is pressed, then leads back to the collection', async ({ page }) => {
  let posted = 0;
  // This environment has no email settings, so the route's answer is stood in for.
  await page.route(UPDATES_API_PATHS.confirm, (route) => {
    posted += 1;
    return route.fulfill({ status: UPDATES_STATUS.confirmed });
  });
  await page.goto(`${PATHS.updatesConfirm}#token=v1.abc.def`);
  const button = page.getByRole('button', { name: COPY.updatesConfirm.button });
  await expect(button).toBeEnabled();
  expect(posted).toBe(0);
  await button.click();
  await expect(page.getByRole('main').getByRole('status')).toHaveText(COPY.updatesConfirm.confirmed);
  expect(posted).toBe(1);
  await expect(button).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('link', { name: COPY.updatesConfirm.home })).toHaveAttribute('href', PATHS.home);
});

test('a confirm link without its token says so, and offers a fresh sign-up', async ({ page }) => {
  await page.goto(PATHS.updatesConfirm);
  await expect(page.getByRole('main').getByRole('status')).toHaveText(COPY.updatesConfirm.invalid);
  await expect(page.getByRole('main').getByRole('link', { name: COPY.updatesConfirm.startAgain })).toHaveAttribute('href', `${PATHS.updates}#${UPDATES_FORM_ID}`);
});

test('a page tells link previews its title, its own address and the site\'s picture', async ({ page }) => {
  await page.goto(PATHS.privacy);
  await expect(page).toHaveTitle(COPY.pages.privacyTitle);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', COPY.pages.privacyTitle);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/privacy$/);
  // An absolute address on the site's own origin (the canonical link's): link previews don't resolve a relative one.
  const imageUrl = new URL((await page.locator('meta[property="og:image"]').getAttribute('content'))!);
  expect(imageUrl.origin).toBe(new URL((await page.locator('link[rel="canonical"]').getAttribute('href'))!).origin);
  expect(`${imageUrl.pathname}${imageUrl.search}`).toBe(PREVIEW_IMAGE.path);
  await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute('content', COPY.pages.previewImageAlt);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
  const response = await page.request.get(PREVIEW_IMAGE.path);
  expect(response.headers()['content-type']).toBe('image/png');
  await page.goto(PATHS.updatesConfirm);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
});

test('an address that doesn\'t exist says so, and leads back to the collection', async ({ page }) => {
  const response = await page.goto('/no-such-page');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(COPY.notFound.heading);
  await waitForHydration(page);
  // A link, not a button: it goes somewhere (and works before the page has hydrated).
  await page.getByRole('link', { name: COPY.notFound.link }).click();
  await expect(page).toHaveURL(PATHS.home);
});
