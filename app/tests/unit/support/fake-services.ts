// Stand-ins for the email updates' outside services, behind a stubbed global fetch: Resend's API (the
// calls server/utils/resend.ts makes, in the shapes Resend documents: resend.com/docs/api-reference) and
// Turnstile's Siteverify. Each records what it was asked, so tests can check the calls as well as the
// answers. Nothing leaves the machine. (From the Singing Orrery's.)
//
// The fake Resend account is shared, as the real one is: it has this site's topic and the Singing Orrery's, both
// opt-out by default, and a contact's topics are only those it has been opted into or out of.
import { vi } from 'vitest';
import type { UpdatesConfig } from '#server/utils/updates-settings';
import { RESEND, TURNSTILE } from '#shared/constants/updates';

// A full set of email updates settings: made-up values in the real shapes.
export const GOOD_UPDATES_CONFIG: UpdatesConfig = {
  resendApiKey: 're_AbCd1234_EfGh5678IjKl9012MnOp',
  resendSegmentId: '78261eea-8f8b-4381-83c6-79fa7120f1cf',
  resendTopicId: 'b6d24b8e-af0b-4c3c-be0c-359bbd97381e',
  turnstileSecretKey: '0x4AAAAAAAB1c2d3E4f5G6h7i8j9k0l1m2n',
  updatesTokenSecret: 'Zq3mL9vR2xT7bN4cW8yK1pF6hJ0sD5gA+/=QeUiO',
};

// The Singing Orrery's topic in the shared account.
export const ORRERY_TOPIC_ID = 'c3a1f0d2-5e4b-4c6a-9d8e-7f1a2b3c4d5e';

/** A topic as Resend lists it (GET /topics). */
export interface FakeTopic {
  id: string;
  name: string;
  description: string | null;
  default_subscription: 'opt_in' | 'opt_out';
  visibility: 'public' | 'private';
  created_at: string;
}

/** A contact's subscription to one topic. */
export type FakeSubscription = 'opt_in' | 'opt_out';

// A topic in the shape Resend lists it, opt-out by default and public, as both sites' topics are.
export function fakeTopic(id: string, name: string): FakeTopic {
  return { created_at: '2026-10-28 12:00:00.000000+00', default_subscription: 'opt_out', description: null, id, name, visibility: 'public' };
}

/** One request a stand-in received. */
export interface ReceivedCall {
  method: string;
  /** The path (Resend) or 'siteverify'. */
  path: string;
  /** The query string, '' if none. */
  search: string;
  body: unknown;
  headers: Record<string, string>;
}

/** A contact as the fake Resend keeps it. */
export interface FakeContact {
  id: string;
  unsubscribed: boolean;
  segments: Set<string>;
  /** The topics it has been opted into or out of; any other is its topic's default. */
  topics: Map<string, FakeSubscription>;
  /** Its topics at the moment its `unsubscribed` flag last changed, or null if it never has. */
  topicsWhenFlagChanged: Map<string, FakeSubscription> | null;
}

/** What the stand-ins hold and how they behave; tests change these between calls. */
export interface FakeServices {
  calls: ReceivedCall[];
  contacts: Map<string, FakeContact>;
  sent: { from: string; html: string; subject: string; text: string; to: string[] }[];
  /** Makes every Resend call answer with this status (an outage), or null for normal service. */
  resendFailure: number | null;
  /** Makes Resend fail only this method and path pattern, with this status: every time, or only `times` times. */
  failOnly: { method: string; path: RegExp; status: number; times?: number } | null;
  /** The account's topics, every site's, in the order Resend lists them. */
  topics: FakeTopic[];
  /** Siteverify's verdict. */
  siteverify: { 'action'?: string; 'error-codes'?: string[]; 'hostname'?: string; 'success': boolean };
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' }, status });
const notFound = () => json(404, { message: 'Contact not found', name: 'not_found', statusCode: 404 });

/**
 * Stubs fetch with the stand-ins.
 * @param hostname - The hostname Siteverify reports a pass for.
 * @returns Their state, to inspect and change.
 */
export function fakeServices(hostname = 'cruxially.com'): FakeServices {
  const services: FakeServices = {
    calls: [],
    contacts: new Map(),
    failOnly: null,
    resendFailure: null,
    sent: [],
    siteverify: { 'action': TURNSTILE.action, 'error-codes': [], hostname, 'success': true },
    topics: [fakeTopic(GOOD_UPDATES_CONFIG.resendTopicId, 'Cruxially'), fakeTopic(ORRERY_TOPIC_ID, 'Singing Orrery')],
  };
  let nextId = 1;

  function resend(method: string, path: string, search: URLSearchParams, body: unknown): Response {
    if (services.resendFailure !== null) {
      return json(services.resendFailure, { message: 'Down.', name: 'application_error', statusCode: services.resendFailure });
    }
    const failure = services.failOnly;
    if (failure && failure.method === method && failure.path.test(path) && (failure.times === undefined || failure.times > 0)) {
      if (failure.times !== undefined) {
        failure.times--;
      }
      return json(failure.status, { message: 'Refused.', name: 'validation_error', statusCode: failure.status });
    }
    if (method === 'POST' && path === '/emails') {
      services.sent.push(body as FakeServices['sent'][number]);
      return json(200, { id: `email-${nextId++}` });
    }
    if (method === 'GET' && path === '/topics') {
      // A page of at most `limit` (20 unless given, 100 at most), starting after the topic named by `after`.
      const limit = Math.min(Number(search.get('limit') ?? 20), 100);
      const after = search.get('after');
      const start = after === null ? 0 : services.topics.findIndex((topic) => topic.id === after) + 1;
      const page = services.topics.slice(start, start + limit);
      return json(200, { data: page, has_more: start + limit < services.topics.length, object: 'list' });
    }
    if (method === 'POST' && path === '/contacts') {
      const request = body as { email: string; segments?: { id: string }[]; topics?: { id: string; subscription: FakeSubscription }[]; unsubscribed?: boolean };
      if (services.contacts.has(request.email)) {
        return json(409, { message: 'Contact already exists.', name: 'validation_error', statusCode: 409 });
      }
      const contact: FakeContact = {
        id: `contact-${nextId++}`,
        segments: new Set((request.segments ?? []).map((segment) => segment.id)),
        topics: new Map((request.topics ?? []).map((topic) => [topic.id, topic.subscription])),
        topicsWhenFlagChanged: null,
        unsubscribed: request.unsubscribed ?? false,
      };
      services.contacts.set(request.email, contact);
      return json(201, { id: contact.id, object: 'contact' });
    }
    const topicsMatch = /^\/contacts\/([^/]+)\/topics$/.exec(path);
    if (topicsMatch && method === 'PATCH') {
      const known = services.contacts.get(decodeURIComponent(topicsMatch[1] ?? ''));
      if (!known) {
        return notFound();
      }
      // The body is the bare array of subscriptions; topics it doesn't name are left as they are.
      for (const topic of body as { id: string; subscription: FakeSubscription }[]) {
        known.topics.set(topic.id, topic.subscription);
      }
      return json(200, { id: known.id, object: 'contact_topics' });
    }
    const contactMatch = /^\/contacts\/([^/]+)(?:\/segments\/([^/]+))?$/.exec(path);
    const email = contactMatch ? decodeURIComponent(contactMatch[1] ?? '') : '';
    const contact = services.contacts.get(email);
    if (contactMatch && !contactMatch[2] && method === 'GET') {
      return contact
        ? json(200, { created_at: '2026-10-08 12:00:00+00', email, first_name: null, id: contact.id, last_name: null, object: 'contact', unsubscribed: contact.unsubscribed })
        : notFound();
    }
    if (contactMatch && !contactMatch[2] && method === 'PATCH') {
      if (!contact) {
        return notFound();
      }
      const { unsubscribed } = body as { unsubscribed: boolean };
      if (unsubscribed !== contact.unsubscribed) {
        contact.topicsWhenFlagChanged = new Map(contact.topics);
      }
      contact.unsubscribed = unsubscribed;
      return json(200, { id: contact.id, object: 'contact' });
    }
    if (contactMatch?.[2] && method === 'POST') {
      if (!contact) {
        return notFound();
      }
      contact.segments.add(decodeURIComponent(contactMatch[2]));
      return json(200, { id: decodeURIComponent(contactMatch[2]) });
    }
    return json(404, { message: 'No such route.', name: 'not_found', statusCode: 404 });
  }

  vi.stubGlobal('fetch', vi.fn(async (input: string | URL, init: RequestInit = {}) => {
    const url = new URL(String(input));
    const method = init.method ?? 'GET';
    const headers = Object.fromEntries(new Headers(init.headers).entries());
    if (url.href === TURNSTILE.siteverifyUrl) {
      const body = Object.fromEntries(init.body as URLSearchParams);
      services.calls.push({ body, headers, method, path: 'siteverify', search: '' });
      return json(200, services.siteverify);
    }
    if (url.origin !== RESEND.apiOrigin) {
      throw new TypeError(`Nothing stands in for ${url.origin}.`);
    }
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    services.calls.push({ body, headers, method, path: url.pathname, search: url.search });
    return resend(method, url.pathname, url.searchParams, body);
  }));
  return services;
}

/**
 * Adds a contact the fake Resend already knows (an earlier sign-up).
 * @param services - The stand-ins.
 * @param email - The address.
 * @param options.unsubscribed - Whether it has since unsubscribed (from everything).
 * @param options.segments - The segments it's in.
 * @param options.topics - The topics it has been opted into or out of.
 */
export function knownContact(
  services: FakeServices,
  email: string,
  options: { segments?: string[]; topics?: Record<string, FakeSubscription>; unsubscribed?: boolean } = {},
): void {
  services.contacts.set(email, {
    id: `known-${services.contacts.size + 1}`,
    segments: new Set(options.segments ?? []),
    topics: new Map(Object.entries(options.topics ?? {})),
    topicsWhenFlagChanged: null,
    unsubscribed: options.unsubscribed ?? false,
  });
}
