// The calls to Resend, against a stand-in in the shapes Resend documents (resend.com/docs/api-reference):
// sending an email, and putting a confirmed address on the list (the segment this site shares with the
// Singing Orrery, and this site's topic) whatever its state: new, already there (perhaps for the Orrery),
// unsubscribed from everything since, or created a moment ago by another confirmation. Consent is kept
// across sites: confirming here never brings back another site's updates. Failures are reported as
// failures, never thrown, a failure partway is finished by the next try, and nothing logs an address.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addContactToList, sendResendEmail, type ResendList } from '#server/utils/resend';
import { RESEND } from '#shared/constants/updates';
import { fakeServices, fakeTopic, GOOD_UPDATES_CONFIG, knownContact, ORRERY_TOPIC_ID, type FakeServices } from './support/fake-services';

const LIST: ResendList = { apiKey: 're_test_0123456789abcdef', segmentId: GOOD_UPDATES_CONFIG.resendSegmentId, topicId: GOOD_UPDATES_CONFIG.resendTopicId };
const OTHER_SEGMENT = 'a1b2c3d4-0000-4000-8000-000000000000';
// A third site's topic in the same account.
const OTHER_TOPIC = 'd4e5f6a7-0000-4000-8000-000000000000';
const EMAIL = 'ada+clock@example.com';
const CONTACT = `/contacts/${encodeURIComponent(EMAIL)}`;

let services: FakeServices;
let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  services = fakeServices();
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  consoleError.mockRestore();
  vi.unstubAllGlobals();
});

const route = () => services.calls.map((call) => `${call.method} ${call.path}`);
const loggedText = () => JSON.stringify(consoleError.mock.calls);

describe('sending an email', () => {
  it('posts it to /emails with the API key, in Resend\'s field names', async () => {
    const email = { from: 'Cruxially <updates@cruxially.com>', html: '<p>Hi</p>', replyTo: 'hello@cruxially.com', subject: 'Hi', text: 'Hi', to: EMAIL };
    expect(await sendResendEmail(LIST.apiKey, email)).toBe(true);
    expect(route()).toEqual(['POST /emails']);
    const [call] = services.calls;
    expect(call?.headers.authorization).toBe(`Bearer ${LIST.apiKey}`);
    expect(call?.headers['content-type']).toBe('application/json');
    expect(call?.body).toEqual({ from: email.from, html: email.html, reply_to: email.replyTo, subject: email.subject, text: email.text, to: [EMAIL] });
  });

  it('leaves out a reply-to address when there isn\'t one', async () => {
    await sendResendEmail(LIST.apiKey, { from: 'a <a@b.co>', html: '', subject: 's', text: '', to: EMAIL });
    expect(services.calls[0]?.body).not.toHaveProperty('reply_to');
  });

  it('reports a refusal or an outage as a failure, logged without the address', async () => {
    services.resendFailure = 403;
    expect(await sendResendEmail(LIST.apiKey, { from: 'a <a@b.co>', html: '', subject: 's', text: '', to: EMAIL })).toBe(false);
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('fetch failed'))));
    expect(await sendResendEmail(LIST.apiKey, { from: 'a <a@b.co>', html: '', subject: 's', text: '', to: EMAIL })).toBe(false);
    expect(consoleError).toHaveBeenCalledTimes(2);
    expect(loggedText()).toContain('403 application_error');
    expect(loggedText()).not.toContain(EMAIL);
  });
});

describe('putting a new address on the list', () => {
  it('creates the contact subscribed, in the segment and opted into this site\'s topic only', async () => {
    expect(await addContactToList(LIST, EMAIL)).toBe(true);
    // The address goes into the path encoded, "+" and "@" included.
    expect(route()).toEqual([`GET ${CONTACT}`, 'POST /contacts']);
    expect(services.calls[1]?.body).toEqual({
      email: EMAIL,
      segments: [{ id: LIST.segmentId }],
      topics: [{ id: LIST.topicId, subscription: 'opt_in' }],
      unsubscribed: false,
    });
    const contact = services.contacts.get(EMAIL);
    expect(contact?.unsubscribed).toBe(false);
    expect([...(contact?.segments ?? [])]).toEqual([LIST.segmentId]);
    // Every other topic stays at its default, opt-out, so the Orrery's broadcasts don't reach it.
    expect(Object.fromEntries(contact?.topics ?? [])).toEqual({ [LIST.topicId]: 'opt_in' });
  });

  it('changes nothing when done twice', async () => {
    expect(await addContactToList(LIST, EMAIL)).toBe(true);
    expect(await addContactToList(LIST, EMAIL)).toBe(true);
    expect(services.contacts.size).toBe(1);
    const contact = services.contacts.get(EMAIL);
    expect(contact?.unsubscribed).toBe(false);
    expect([...(contact?.segments ?? [])]).toEqual([LIST.segmentId]);
    expect(Object.fromEntries(contact?.topics ?? [])).toEqual({ [LIST.topicId]: 'opt_in' });
  });

  it('copes with another confirmation creating the contact a moment before, by looking again', async () => {
    // The first lookup says there's no contact; by the time of the create, there is: subscribed, for the Orrery.
    services.failOnly = { method: 'GET', path: /^\/contacts\/[^/]+$/, status: 404, times: 1 };
    knownContact(services, EMAIL, { segments: [LIST.segmentId], topics: { [ORRERY_TOPIC_ID]: 'opt_in' } });
    expect(await addContactToList(LIST, EMAIL)).toBe(true);
    expect(route()).toEqual([`GET ${CONTACT}`, 'POST /contacts', `GET ${CONTACT}`, `POST ${CONTACT}/segments/${LIST.segmentId}`, `PATCH ${CONTACT}/topics`]);
    // Treated as what it is, a subscribed contact: its Orrery subscription is untouched.
    expect(Object.fromEntries(services.contacts.get(EMAIL)?.topics ?? [])).toEqual({ [LIST.topicId]: 'opt_in', [ORRERY_TOPIC_ID]: 'opt_in' });
  });

  it('treats one created a moment before that had unsubscribed from everything as unsubscribed', async () => {
    services.failOnly = { method: 'GET', path: /^\/contacts\/[^/]+$/, status: 404, times: 1 };
    knownContact(services, EMAIL, { topics: { [ORRERY_TOPIC_ID]: 'opt_in' }, unsubscribed: true });
    expect(await addContactToList(LIST, EMAIL)).toBe(true);
    expect(route()).toEqual([`GET ${CONTACT}`, 'POST /contacts', `GET ${CONTACT}`, 'GET /topics', `PATCH ${CONTACT}/topics`, `PATCH ${CONTACT}`, `POST ${CONTACT}/segments/${LIST.segmentId}`]);
    expect(services.contacts.get(EMAIL)?.topics.get(ORRERY_TOPIC_ID)).toBe('opt_out');
  });

  it('reports a create refused for another reason, or a contact that\'s still missing after a conflict, as a failure', async () => {
    services.failOnly = { method: 'POST', path: /^\/contacts$/, status: 500 };
    expect(await addContactToList(LIST, EMAIL)).toBe(false);
    expect(route()).toEqual([`GET ${CONTACT}`, 'POST /contacts']);
    services = fakeServices();
    services.failOnly = { method: 'POST', path: /^\/contacts$/, status: 422 };
    expect(await addContactToList(LIST, EMAIL)).toBe(false);
    expect(route()).toEqual([`GET ${CONTACT}`, 'POST /contacts', `GET ${CONTACT}`]);
    expect(consoleError).toHaveBeenCalledTimes(2);
    expect(loggedText()).toContain('422 validation_error');
    expect(loggedText()).not.toContain('ada');
  });
});

describe('putting a known, subscribed address on the list', () => {
  it('adds it to the segment and opts it into this site\'s topic, leaving its other topics alone', async () => {
    knownContact(services, EMAIL, { segments: [OTHER_SEGMENT], topics: { [ORRERY_TOPIC_ID]: 'opt_in', [OTHER_TOPIC]: 'opt_out' } });
    expect(await addContactToList(LIST, EMAIL)).toBe(true);
    expect(route()).toEqual([`GET ${CONTACT}`, `POST ${CONTACT}/segments/${LIST.segmentId}`, `PATCH ${CONTACT}/topics`]);
    // The topics call names this site's topic only (its body is the bare array, as Resend documents it).
    expect(services.calls[2]?.body).toEqual([{ id: LIST.topicId, subscription: 'opt_in' }]);
    expect(services.calls[2]?.headers['content-type']).toBe('application/json');
    const contact = services.contacts.get(EMAIL);
    expect([...(contact?.segments ?? [])].sort()).toEqual([LIST.segmentId, OTHER_SEGMENT].sort());
    expect(Object.fromEntries(contact?.topics ?? [])).toEqual({ [LIST.topicId]: 'opt_in', [ORRERY_TOPIC_ID]: 'opt_in', [OTHER_TOPIC]: 'opt_out' });
    expect(contact?.unsubscribed).toBe(false);
  });

  it('opts it back into this site\'s topic if it had left only this site', async () => {
    knownContact(services, EMAIL, { segments: [LIST.segmentId], topics: { [LIST.topicId]: 'opt_out', [ORRERY_TOPIC_ID]: 'opt_out' } });
    expect(await addContactToList(LIST, EMAIL)).toBe(true);
    expect(Object.fromEntries(services.contacts.get(EMAIL)?.topics ?? [])).toEqual({ [LIST.topicId]: 'opt_in', [ORRERY_TOPIC_ID]: 'opt_out' });
  });

  it('reports the segment or the topic refusing it as a failure, and a retry finishes the job', async () => {
    for (const step of [{ method: 'POST', path: /\/segments\// }, { method: 'PATCH', path: /\/topics$/ }]) {
      services = fakeServices();
      knownContact(services, EMAIL, { topics: { [ORRERY_TOPIC_ID]: 'opt_in' } });
      services.failOnly = { ...step, status: 500, times: 1 };
      expect(await addContactToList(LIST, EMAIL), `${step.method} ${step.path}`).toBe(false);
      expect(await addContactToList(LIST, EMAIL), `${step.method} ${step.path}`).toBe(true);
      const contact = services.contacts.get(EMAIL);
      expect(contact?.segments.has(LIST.segmentId)).toBe(true);
      expect(Object.fromEntries(contact?.topics ?? [])).toEqual({ [LIST.topicId]: 'opt_in', [ORRERY_TOPIC_ID]: 'opt_in' });
    }
    expect(loggedText()).not.toContain('ada');
  });
});

describe('putting an address that unsubscribed from everything back on the list', () => {
  beforeEach(() => {
    services.topics.push(fakeTopic(OTHER_TOPIC, 'Another site'));
    // It had once opted into the Orrery and a third site, then unsubscribed from everything.
    knownContact(services, EMAIL, { segments: [LIST.segmentId], topics: { [ORRERY_TOPIC_ID]: 'opt_in', [OTHER_TOPIC]: 'opt_in' }, unsubscribed: true });
  });

  it('opts it out of every other site\'s topic and into this one\'s, in one call, before subscribing it again', async () => {
    expect(await addContactToList(LIST, EMAIL)).toBe(true);
    expect(route()).toEqual([
      `GET ${CONTACT}`,
      'GET /topics',
      `PATCH ${CONTACT}/topics`,
      `PATCH ${CONTACT}`,
      `POST ${CONTACT}/segments/${LIST.segmentId}`,
    ]);
    expect(services.calls[1]?.search).toBe(`?limit=${RESEND.topicsPageSize}`);
    // Every topic in the account is named: the others opt-out, this site's opt-in.
    expect(services.calls[2]?.body).toEqual([
      { id: ORRERY_TOPIC_ID, subscription: 'opt_out' },
      { id: OTHER_TOPIC, subscription: 'opt_out' },
      { id: LIST.topicId, subscription: 'opt_in' },
    ]);
    expect(services.calls[3]?.body).toEqual({ unsubscribed: false });
    const contact = services.contacts.get(EMAIL);
    expect(contact?.unsubscribed).toBe(false);
    // By the time its global flag turned back on, only this site's topic was opted in.
    expect(Object.fromEntries(contact?.topicsWhenFlagChanged ?? [])).toEqual({ [LIST.topicId]: 'opt_in', [ORRERY_TOPIC_ID]: 'opt_out', [OTHER_TOPIC]: 'opt_out' });
    expect(Object.fromEntries(contact?.topics ?? [])).toEqual({ [LIST.topicId]: 'opt_in', [ORRERY_TOPIC_ID]: 'opt_out', [OTHER_TOPIC]: 'opt_out' });
  });

  it('reads every page of topics, so none is missed', async () => {
    const many = Array.from({ length: RESEND.topicsPageSize + 20 }, (_, index) => `e0000000-0000-4000-8000-${String(index).padStart(12, '0')}`);
    services.topics.push(...many.map((id) => fakeTopic(id, id)));
    expect(await addContactToList(LIST, EMAIL)).toBe(true);
    const pages = services.calls.filter((call) => call.path === '/topics');
    expect(pages.map((call) => new URLSearchParams(call.search).get('after'))).toEqual([null, services.topics[RESEND.topicsPageSize - 1]?.id]);
    const topics = services.contacts.get(EMAIL)?.topics;
    expect(topics?.size).toBe(services.topics.length);
    expect([...(topics?.entries() ?? [])].filter(([, subscription]) => subscription === 'opt_in')).toEqual([[LIST.topicId, 'opt_in']]);
  });

  it('changes nothing when the topics can\'t all be read', async () => {
    // Too many pages to be real.
    services.topics.push(...Array.from({ length: RESEND.topicsMaxPages * RESEND.topicsPageSize }, (_, index) => fakeTopic(`f-${index}`, `${index}`)));
    expect(await addContactToList(LIST, EMAIL)).toBe(false);
    expect(services.calls.filter((call) => call.path === '/topics')).toHaveLength(RESEND.topicsMaxPages);
    expect(route().filter((call) => call.startsWith('PATCH'))).toEqual([]);
    expect(services.contacts.get(EMAIL)?.unsubscribed).toBe(true);
    // An answer that isn't a list of topics.
    vi.stubGlobal('fetch', vi.fn((input: string) => Promise.resolve(String(input).includes('/topics')
      ? new Response('{"data": "none"}', { status: 200 })
      : new Response(JSON.stringify({ id: 'known-1', unsubscribed: true }), { status: 200 }))));
    expect(await addContactToList(LIST, EMAIL)).toBe(false);
    expect(consoleError).toHaveBeenCalledTimes(2);
    expect(loggedText()).not.toContain('ada');
  });

  it('never turns its flag back on when any step before fails, and a retry finishes the job', async () => {
    const steps = [
      { method: 'GET', path: /^\/topics$/ },
      { method: 'PATCH', path: /\/topics$/ },
      { method: 'PATCH', path: /^\/contacts\/[^/]+$/ },
    ];
    for (const step of steps) {
      services = fakeServices();
      services.topics.push(fakeTopic(OTHER_TOPIC, 'Another site'));
      knownContact(services, EMAIL, { topics: { [ORRERY_TOPIC_ID]: 'opt_in', [OTHER_TOPIC]: 'opt_in' }, unsubscribed: true });
      services.failOnly = { ...step, status: 500, times: 1 };
      expect(await addContactToList(LIST, EMAIL), `${step.method} ${step.path}`).toBe(false);
      expect(services.contacts.get(EMAIL)?.unsubscribed, `${step.method} ${step.path}`).toBe(true);
      expect(services.contacts.get(EMAIL)?.segments.size).toBe(0);
      expect(await addContactToList(LIST, EMAIL), `${step.method} ${step.path}`).toBe(true);
      const contact = services.contacts.get(EMAIL);
      expect(contact?.unsubscribed).toBe(false);
      expect(contact?.segments.has(LIST.segmentId)).toBe(true);
      expect(Object.fromEntries(contact?.topicsWhenFlagChanged ?? [])).toEqual({ [LIST.topicId]: 'opt_in', [ORRERY_TOPIC_ID]: 'opt_out', [OTHER_TOPIC]: 'opt_out' });
    }
    expect(consoleError).toHaveBeenCalledTimes(steps.length);
    expect(loggedText()).not.toContain('ada');
  });

  it('finishes the job on a retry when the segment failed after the flag was turned back on', async () => {
    services.failOnly = { method: 'POST', path: /\/segments\//, status: 500, times: 1 };
    expect(await addContactToList(LIST, EMAIL)).toBe(false);
    services.calls = [];
    expect(await addContactToList(LIST, EMAIL)).toBe(true);
    // Now subscribed, it's handled as any subscribed contact: the segment and this site's topic again.
    expect(route()).toEqual([`GET ${CONTACT}`, `POST ${CONTACT}/segments/${LIST.segmentId}`, `PATCH ${CONTACT}/topics`]);
    expect(Object.fromEntries(services.contacts.get(EMAIL)?.topics ?? [])).toEqual({ [LIST.topicId]: 'opt_in', [ORRERY_TOPIC_ID]: 'opt_out', [OTHER_TOPIC]: 'opt_out' });
  });
});

describe('a lookup that fails', () => {
  it('reports any failure, or an answer it can\'t read, or none at all, as a failure, changing nothing', async () => {
    services.failOnly = { method: 'GET', path: /^\/contacts\/[^/]+$/, status: 500 };
    expect(await addContactToList(LIST, EMAIL)).toBe(false);
    expect(route()).toEqual([`GET ${CONTACT}`]);
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"id": 5}', { status: 200 }))));
    expect(await addContactToList(LIST, EMAIL)).toBe(false);
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('fetch failed'))));
    expect(await addContactToList(LIST, EMAIL)).toBe(false);
    expect(consoleError).toHaveBeenCalledTimes(3);
    expect(loggedText()).not.toContain('ada');
  });
});
