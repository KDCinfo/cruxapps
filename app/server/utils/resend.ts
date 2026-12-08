// Resend, which sends the confirmation email and holds the list. The only module that talks to it; the browser only
// ever calls this site's own routes. Plain fetch against Resend's REST API (resend.com/docs/api-reference), no SDK:
// a handful of calls, each checked here. (From Clock of Ages', from the Singing Orrery's.)
//
// Since November 2025 Resend's contacts are global (one per address across the account, with one `unsubscribed`
// flag) and grouped into segments, which replaced audiences; broadcasts go to a segment, scoped to a topic. This site
// shares the toys' Resend account and their two segments (one per environment, NUXT_RESEND_SEGMENT_ID), so the
// sites' lists are kept apart by topics: one per site (NUXT_RESEND_TOPIC_ID is this site's, `Cruxially`), each
// opt-out by default, so a contact gets a site's broadcasts only once it has opted into that site's topic
// (app/DEPLOY.md, 6.1).
//
// Confirming honours consent across sites. A new contact is created subscribed, in the segment, opted into this
// site's topic and nothing else. An existing, subscribed contact is added to the segment and opted into this site's
// topic; its other topics are its own business. A contact that unsubscribed from everything is first opted out of
// every other topic, and only then subscribed again, so asking for this site's updates never brings back another
// site's. Every step is safe to repeat, so a confirmation that fails partway is finished by the next try.
//
// Every call is real I/O: no answer, a timeout or an unexpected status is logged and reported as a failure (the
// route answers 503). Nothing here logs an address.

import { z } from '../../shared/zod';
import { RESEND } from '../../shared/constants/updates';
import { logError } from '../../shared/utils/log';

/** The account and list to work with. */
export interface ResendList {
  apiKey: string;
  /** This environment's segment, shared with the toys' same environment. */
  segmentId: string;
  /** This site's topic, the same in every environment. */
  topicId: string;
}

/** One email to send. */
export interface ResendEmail {
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

// Resend's answer: its status and JSON body, or null when it didn't answer at all.
type ResendAnswer = { body: unknown; status: number } | null;

// A contact's subscription to one topic, as Resend's topics calls take it.
type TopicSubscription = { id: string; subscription: 'opt_in' | 'opt_out' };

// What a lookup found: the contact's global flag, 'missing' when Resend has no such contact, or null when the
// lookup failed (logged).
type ContactLookup = { unsubscribed: boolean } | 'missing' | null;

const contactSchema = z.object({ id: z.string(), unsubscribed: z.boolean() });
const topicsPageSchema = z.object({ data: z.array(z.object({ id: z.string() })), has_more: z.boolean() });

// Resend names a contact by its id or its address; an address goes into the path encoded ("+" and all).
const contactPath = (email: string) => `/contacts/${encodeURIComponent(email)}`;

async function readBody(response: Response): Promise<unknown> {
  // Resend always answers JSON; a body that isn't is treated as empty rather than thrown.
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * One call to Resend's API.
 * @param apiKey - The API key.
 * @param method - The HTTP method.
 * @param path - The path (and query) under the API's origin.
 * @param body - A JSON body (an object, or an array for a contact's topics), if any.
 * @returns Its status and body, or null if it didn't answer (logged).
 */
async function callResend(apiKey: string, method: 'GET' | 'PATCH' | 'POST', path: string, body?: object): Promise<ResendAnswer> {
  // Resend is a network service like any other; when it can't be reached, the route answers 503.
  try {
    const response = await fetch(`${RESEND.apiOrigin}${path}`, {
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: {
        authorization: `Bearer ${apiKey}`,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      method,
      signal: AbortSignal.timeout(RESEND.timeoutMs),
    });
    return { body: await readBody(response), status: response.status };
  } catch (error) {
    logError(`Resend didn't answer a ${method}.`, error);
    return null;
  }
}

const succeeded = (answer: ResendAnswer): boolean => answer !== null && answer.status >= 200 && answer.status < 300;

// Logs a call that answered with something other than success: Resend's error name, never the request.
function reportFailure(what: string, answer: ResendAnswer): void {
  if (answer) {
    const name = z.object({ name: z.string() }).safeParse(answer.body);
    logError(`Resend refused to ${what}: ${answer.status}${name.success ? ` ${name.data.name}` : ''}.`);
  }
}

/**
 * Sends one email (POST /emails).
 * @param apiKey - The API key.
 * @param email - The message.
 * @returns Whether Resend accepted it.
 */
export async function sendResendEmail(apiKey: string, email: ResendEmail): Promise<boolean> {
  const answer = await callResend(apiKey, 'POST', '/emails', {
    from: email.from,
    html: email.html,
    subject: email.subject,
    text: email.text,
    to: [email.to],
    ...(email.replyTo ? { reply_to: email.replyTo } : {}),
  });
  if (!succeeded(answer)) {
    reportFailure('send an email', answer);
    return false;
  }
  return true;
}

/**
 * Puts a confirmed address on the list, whatever it was before (see the rules at the top of this file): a new
 * contact is created subscribed, in the segment and opted into this site's topic; an existing one is added to the
 * segment and opted into the topic, and, if it had unsubscribed from everything, opted out of every other topic
 * before it's subscribed again. Doing it twice changes nothing.
 * @param list - The API key, the list's segment and this site's topic.
 * @param email - The address, already normalized.
 * @returns Whether the address is now on the list.
 */
export async function addContactToList(list: ResendList, email: string): Promise<boolean> {
  const found = await lookUpContact(list.apiKey, email);
  if (found !== 'missing') {
    return found !== null && addExistingContact(list, email, found.unsubscribed);
  }
  // Every other topic is opt-out by default, so the new contact gets this site's broadcasts and no one else's.
  const created = await callResend(list.apiKey, 'POST', '/contacts', {
    email,
    segments: [{ id: list.segmentId }],
    topics: [{ id: list.topicId, subscription: 'opt_in' }] satisfies TopicSubscription[],
    unsubscribed: false,
  });
  if (succeeded(created)) {
    return true;
  }
  // Another confirmation for the same address (this site's or a toy's) may have created it a moment ago (409
  // or 422): look again, and treat it as what it now is. Anything else is a real failure.
  const again = created?.status === 409 || created?.status === 422 ? await lookUpContact(list.apiKey, email) : 'missing';
  if (again === 'missing') {
    reportFailure('create a contact', created);
    return false;
  }
  return again !== null && addExistingContact(list, email, again.unsubscribed);
}

/**
 * Looks a contact up by its address (GET /contacts/{email}).
 * @param apiKey - The API key.
 * @param email - The address.
 * @returns Its global flag, 'missing' if there's no such contact, or null if the lookup failed (logged).
 */
async function lookUpContact(apiKey: string, email: string): Promise<ContactLookup> {
  const found = await callResend(apiKey, 'GET', contactPath(email));
  if (found?.status === 404) {
    return 'missing';
  }
  const contact = found && succeeded(found) ? contactSchema.safeParse(found.body) : null;
  if (!contact?.success) {
    reportFailure('look up a contact', found);
    return null;
  }
  return { unsubscribed: contact.data.unsubscribed };
}

/**
 * Puts an existing contact on the list. A subscribed one is added to the segment and opted into this site's topic,
 * its other topics untouched. One that unsubscribed from everything asked for nothing from any site, so it's opted
 * out of every other topic before its global flag is turned back on; otherwise turning it on would bring back every
 * topic it had once opted into.
 * @param list - The API key, the list's segment and this site's topic.
 * @param email - The address.
 * @param unsubscribed - The contact's global flag.
 * @returns Whether the contact is now subscribed, in the segment and opted into this site's topic.
 */
async function addExistingContact(list: ResendList, email: string, unsubscribed: boolean): Promise<boolean> {
  if (!unsubscribed) {
    return (await addToSegment(list, email))
      && setContactTopics(list.apiKey, email, [{ id: list.topicId, subscription: 'opt_in' }], 'opt a contact into this site\'s topic');
  }
  const topicIds = await listTopicIds(list.apiKey);
  if (topicIds === null) {
    return false;
  }
  const topics: TopicSubscription[] = [
    ...topicIds.filter((id) => id !== list.topicId).map((id): TopicSubscription => ({ id, subscription: 'opt_out' })),
    { id: list.topicId, subscription: 'opt_in' },
  ];
  // One call, so the contact is never opted into this site's topic without being out of the others.
  if (!(await setContactTopics(list.apiKey, email, topics, 'set an unsubscribed contact\'s topics'))) {
    return false;
  }
  const updated = await callResend(list.apiKey, 'PATCH', contactPath(email), { unsubscribed: false });
  if (!succeeded(updated)) {
    reportFailure('subscribe a contact again', updated);
    return false;
  }
  return addToSegment(list, email);
}

/**
 * Adds a contact to the list's segment (POST /contacts/{email}/segments/{segment}).
 * @param list - The API key and the list's segment.
 * @param email - The address.
 * @returns Whether the contact is now in the segment.
 */
async function addToSegment(list: ResendList, email: string): Promise<boolean> {
  const added = await callResend(list.apiKey, 'POST', `${contactPath(email)}/segments/${encodeURIComponent(list.segmentId)}`);
  // Resend doesn't document an answer for a contact that's already in the segment; a conflict means it is.
  if (succeeded(added) || added?.status === 409) {
    return true;
  }
  reportFailure('add a contact to the list', added);
  return false;
}

/**
 * Sets some of a contact's topic subscriptions (PATCH /contacts/{email}/topics, whose body is the bare array);
 * topics not named are left as they are.
 * @param apiKey - The API key.
 * @param email - The address.
 * @param topics - Each topic's subscription.
 * @param what - What the call does, for the log if Resend refuses it.
 * @returns Whether Resend accepted it.
 */
async function setContactTopics(apiKey: string, email: string, topics: TopicSubscription[], what: string): Promise<boolean> {
  const answer = await callResend(apiKey, 'PATCH', `${contactPath(email)}/topics`, topics);
  if (!succeeded(answer)) {
    reportFailure(what, answer);
    return false;
  }
  return true;
}

/**
 * Lists every topic in the account (GET /topics, a page at a time), every site's.
 * @param apiKey - The API key.
 * @returns Their IDs, or null if a page failed or couldn't be read, or the list didn't end within
 *   RESEND.topicsMaxPages pages (logged). Never a partial list: a topic left out could stay opted in.
 */
async function listTopicIds(apiKey: string): Promise<string[] | null> {
  const ids: string[] = [];
  for (let page = 0; page < RESEND.topicsMaxPages; page++) {
    // Each page after the first starts after the last topic so far.
    const last = ids.at(-1);
    const after = last === undefined ? '' : `&after=${encodeURIComponent(last)}`;
    const answer = await callResend(apiKey, 'GET', `/topics?limit=${RESEND.topicsPageSize}${after}`);
    const read = answer && succeeded(answer) ? topicsPageSchema.safeParse(answer.body) : null;
    if (!read?.success) {
      reportFailure('list the topics', answer);
      return null;
    }
    ids.push(...read.data.data.map((topic) => topic.id));
    if (!read.data.has_more) {
      return ids;
    }
  }
  logError(`Resend's topics didn't end within ${RESEND.topicsMaxPages} pages; a contact's topics weren't changed.`);
  return null;
}
