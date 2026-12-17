// The site's user-facing words, in one place (tests assert copy by importing it from here).
// The toys' own words are in ./toys.ts.

import { CONTACT_EMAIL, OPERATOR, OPERATOR_SITE, SITE_DOMAIN, SITE_NAME } from '#shared/constants/site';

export const COPY = {
  // The skip link (components/SkipLink.vue): past the header, to the page's own content.
  skip: 'Skip to content',
  // The header and footer every page shares (components/SiteHeader.vue, SiteFooter.vue).
  nav: {
    label: 'Main navigation',
    brandLabel: `${SITE_NAME} home`,
    collection: 'The collection',
    about: 'Why',
    // /updates, always through UpdatesPageLink.vue.
    updates: 'Updates',
    privacy: 'Privacy',
    terms: 'Terms',
    footLabel: 'Site pages',
    footLine: `The ${SITE_NAME} collection · A little wonder goes a long way.`,
    madeBy: 'Made by',
    operatorSite: OPERATOR_SITE.name,
  },
  // Each page's title (in full) and the description search results and link previews show.
  pages: {
    homeTitle: `The ${SITE_NAME} collection: educational web toys and puzzles`,
    homeDescription: `The ${SITE_NAME} collection: free educational web toys and puzzles for people who like to know how things work. Hear the planets sing with The Singing Orrery, travel through the history of timekeeping with Clock of Ages, set a bottle adrift on real ocean currents with The Long Drift, and guess tomorrow’s number with A Fair Guess.`,
    updatesTitle: `Updates · ${SITE_NAME}`,
    updatesDescription: `Get an email when a new toy joins the ${SITE_NAME} collection, or find each toy’s own updates.`,
    privacyTitle: `Privacy · ${SITE_NAME}`,
    privacyDescription: `How ${SITE_DOMAIN} handles your email address if you ask to hear about new toys, and where to find each toy’s own privacy page.`,
    termsTitle: `Terms · ${SITE_NAME}`,
    termsDescription: `Find the terms for each app in the ${SITE_NAME} collection.`,
    confirmHeading: 'Confirm your email',
    confirmTitle: `Confirm your email · ${SITE_NAME}`,
    confirmDescription: `Confirm your email to hear when a new toy joins the ${SITE_NAME} collection.`,
    // The picture a shared link shows (public/og/site.png), for anyone who can't see it.
    previewImageAlt: `The ${SITE_NAME} collection: toys for people who like to know how things work. Taped photos of The Singing Orrery, Clock of Ages, The Long Drift, and A Fair Guess.`,
    // Above the privacy page's first line, before the date it takes effect.
    effective: 'Effective',
  },
  // The home page (pages/index.vue). The same words in every look.
  home: {
    // The heading, then its emphasized end (in the accent color).
    headingLead: 'Toys for people who',
    headingEmphasis: 'like to know how things work.',
    intro: `The ${SITE_NAME} collection: free educational web toys and puzzles. Play with the planets, ride back through the history of time, set a bottle adrift, or guess tomorrow’s number, in your browser, for a minute or an hour.`,
    // Where a newcomer might start. Names toys, so revisit it when one joins.
    tipLabel: 'Where to start',
    tip: [
      'New here? Start with the Orrery and put in your birthday.',
      'Then go see how time was told in 1400.',
      'Before you go, throw a bottle, and check back in a month.',
      'Back sooner? There’s a new number to guess every day.',
    ],
    // For screen readers; the cards speak for themselves on screen.
    collectionHeading: `The ${SITE_NAME} collection`,
    // The card for the next toy, then a link to the sign-up form on /updates.
    nextTag: 'On the drawing board',
    nextHeading: 'The next toy in the collection is still an idea.',
    nextBody: 'Get one email the day a new toy joins the collection. That’s the only email you’ll get.',
    nextSignup: 'Tell me when it’s out',
    whyHeading: 'Why toys?',
    whyBody: `Because you remember what you played with. Each toy in the ${SITE_NAME} collection takes one big idea and lets you turn it over in your hands.`,
    // A note from the collection's developer, under the Why: the one place the site says who builds it and that
    // they take on client work (Keith's call, 2026-12-07). Its link opens the operator's own site.
    makerBody: 'As the developer of this site, I’m open to clients in need of a web app creator. I have over 20 years of experience building informative, quality-minded web apps.',
    makerLink: `Visit ${OPERATOR_SITE.name}`,
    facts: [
      { label: 'Free', body: 'Every toy in the collection is free to play. Some have optional extras.' },
      { label: 'Private', body: 'No ads, no tracking, no account needed.' },
      { label: 'Quick', body: 'Each one opens in your browser and makes sense in a minute.' },
    ],
  },
  // One toy's card in the collection (components/ToyItem.vue).
  toy: {
    // Its place in the collection ("01" reads "No. 1").
    number: (number: string) => `No. ${Number(number)}`,
    // In place of the play link, until a toy is live.
    inDevelopment: 'In development',
    // The small print's summary; a screen reader hears the toy's name after it.
    smallPrintFree: 'Free to play · small print',
    smallPrint: 'The small print',
    about: 'about',
    // A play link opens the toy's own site.
    opensSite: '(opens its own site)',
  },
  // The look chooser on the home page (components/LookChooser.vue).
  looks: {
    // Then today's look, or the one being kept.
    legend: 'This site wears a different look each day.',
    todayIs: (name: string) => `Today’s is ${name}.`,
    keeping: (name: string) => `You’re keeping ${name} on this device.`,
    daily: 'Change daily',
    // Beside today's look while the site changes daily.
    today: 'today',
    names: {
      notebook: 'Notebook',
      toybox: 'Toy box',
      cabinet: 'Cabinet',
      fieldguide: 'Field guide',
      postcards: 'Postcards',
      cards: 'Trading cards',
      almanac: 'Almanac',
    },
  },
  // The pages that link to each toy's own page of a kind (components/ToyDirectory.vue).
  directory: {
    updatesLabel: 'Each toy’s own updates',
    updatesDetail: (domain: string) => `View updates · ${domain}`,
    privacyLabel: 'Each toy’s own privacy page',
    privacyDetail: (domain: string) => `View privacy · ${domain}`,
    termsLabel: 'Each toy’s own terms',
    termsDetail: (domain: string) => `View terms · ${domain}`,
  },
  // /updates: the sign-up form, then each toy's own updates.
  updates: {
    heading: 'Updates, by email or by app.',
    lead: `Hear when a new toy joins the ${SITE_NAME} collection, or choose a toy below to read its updates on its own site.`,
    formHeading: 'Get an email when a new toy arrives',
    formLead: `One short email when a new toy joins the collection. Nothing else, and every email has a link to unsubscribe. Each toy’s own news stays on its own site, with its own sign-up.`,
    // Under the form, then the privacy page's link.
    privacyNote: 'This service is for people 13 and older. Email addresses are kept only to send these emails, with our email service, Resend, and are never shared.',
    privacyLink: 'Privacy',
    byAppHeading: 'Each toy’s own updates',
    byAppLead: 'Release notes for each toy live on its own site.',
  },
  // The sign-up form (components/UpdatesSignup.vue).
  updatesForm: {
    emailLabel: 'Email address',
    submit: 'Get the email',
    checking: 'Checking…',
    sending: 'Sending…',
    // Tied to the field.
    emailMissing: 'Enter your email address.',
    emailInvalid: 'Enter an email address like name@example.com.',
    // How the sign-up went (the same answer whether or not the address is already on the list).
    sent: (hours: number) => `Almost there: check your inbox for an email from ${SITE_NAME}, and press its button to confirm. The link works for ${hours} hours.`,
    checkFailed: 'The sign-up check didn’t load. Reload the page, then try again.',
    error: 'Something went wrong. Please try again in a moment.',
    notVerified: 'That sign-up couldn’t be checked. Please try again.',
    offline: 'Couldn’t reach the site. Check your connection, then try again.',
    tooMany: 'That’s a lot of tries at once. Please wait a minute, then try again.',
    unavailable: 'Email updates aren’t available yet. Please try again later.',
  },
  // /updates/confirm: the confirmation email's link lands here, and confirming takes a press.
  updatesConfirm: {
    lead: `One more step: press the button to hear when a new toy joins the ${SITE_NAME} collection.`,
    button: 'Yes, tell me about new toys',
    confirming: 'Confirming…',
    startAgain: 'Sign up again',
    // Once confirmed: back to the collection.
    home: 'Back to the collection',
    // How it went.
    confirmed: 'You’re on the list. Every email will have a link to unsubscribe, any time.',
    error: 'Something went wrong. Please try again in a moment.',
    expired: (hours: number) => `This link has expired (they work for ${hours} hours). Sign up again for a fresh one.`,
    invalid: 'This link isn’t complete: it may have been cut short when it was copied. Open it straight from the email, or sign up again for a fresh one.',
    offline: 'Couldn’t reach the site. Check your connection, then try again.',
    tooMany: 'That’s a lot of tries at once. Please wait a minute, then try again.',
    unavailable: 'Email updates aren’t available yet. Please try again later.',
  },
  // The confirmation email (server/utils/updates-email.ts).
  updatesEmail: {
    subject: `Confirm your email for the ${SITE_NAME} collection`,
    heading: 'One more step',
    intro: `Someone, hopefully you, asked for an email when a new toy joins the ${SITE_NAME} collection. Press the button to confirm, and we’ll write when one arrives.`,
    button: 'Confirm my email',
    expiry: (hours: number) => `The link works for ${hours} hours.`,
    linkFallback: 'If the button doesn’t work, copy this link into your browser:',
    notYou: 'Didn’t ask for this? Ignore this email: unless the button is pressed, this address won’t hear from us again.',
    footer: (site: string) => `Sent from ${site}, where this address was entered. It’s kept only to tell you about new toys in the ${SITE_NAME} collection, and never shared.`,
  },
  // /privacy: this site's own section, then each toy's page.
  privacy: {
    heading: 'Privacy, by site.',
    lead: `${SITE_DOMAIN} is the home of the ${SITE_NAME} collection. Each toy has its own site and its own privacy page, listed below. This page covers ${SITE_DOMAIN} itself, which knows nothing about you unless you ask to hear about new toys.`,
    siteHeading: `On ${SITE_DOMAIN} itself`,
    short: [
      'No accounts, no sign-in, no ads, and no cookies of its own.',
      'If you pin one of the site’s looks, your browser remembers which, on your device only. The site never sees it.',
      'No page-view counting, no trackers, and nothing to sell or share.',
      'Your email address, only if you ask to hear about new toys, and only to tell you about them.',
    ],
    emailHeading: 'Email about new toys, only if you sign up',
    // Then the Updates page's link.
    emailLead: 'If you enter your email address on the',
    emailLeadTail: 'page:',
    // Then a link to Turnstile's privacy policy.
    emailTurnstile: 'Cloudflare Turnstile first checks that the sign-up comes from a person, not a bot. It runs on that page only, and to do it, Cloudflare looks at technical details from your browser, under',
    emailTurnstileLink: 'its Turnstile privacy policy',
    emailConfirm: (hours: number) => `The site sends one email to that address, with a button to confirm. Nothing joins the list unless that button is pressed within ${hours} hours. The site itself stores nothing about the sign-up.`,
    // Around a link to Resend's privacy policy.
    emailResendLead: 'Once you confirm, your address is kept on a list at',
    emailResendLink: 'Resend',
    emailResendTail: ', the service that sends the email, not by the site itself. Like any email service, Resend also keeps a short log of the emails it sends.',
    emailUse: `The address is used only to tell you when a new toy joins the ${SITE_NAME} collection: never shared, never sold, and never used for anything else.`,
    emailShared: `The toys share one email account with this site, but their lists are kept apart: signing up here doesn’t sign you up for any toy’s own updates, and signing up for a toy’s doesn’t sign you up here.`,
    emailUnsubscribe: 'Every email has a link to unsubscribe. It opens a page where you can leave this list, or every list the same sender keeps.',
    emailAge: 'Email updates are for people 13 and older.',
    hostingHeading: 'Keeping the site running',
    // Then a link to Cloudflare's privacy policy.
    hosting: 'The site runs on Cloudflare. Like any web host, Cloudflare handles your IP address and browser details to deliver the pages and protect the site, under',
    hostingLink: 'its privacy policy',
    hostingTail: '. To stop floods of requests, the site counts how often each IP address sends it something (a sign-up, say), a minute at a time; those counts aren’t kept.',
    childrenHeading: 'Children',
    children: `The site doesn’t knowingly collect any personal information from children under 13, which is why email updates are for people 13 and older. If you think a child under 13 has signed up, write to ${CONTACT_EMAIL} and the address will be removed.`,
    changesHeading: 'Changes',
    changes: 'If this page changes, it will say what changed and when. This version (28 November 2026) notes that a pinned look is remembered in your browser. The one before it (25 November 2026) added the email about new toys.',
    toysHeading: 'Each toy’s own privacy page',
    questionsHeading: 'Questions',
    operator: `All apps in the ${SITE_NAME} collection are run by ${OPERATOR.name}.`,
    receipts: `Receipts for all apps will show to: ${OPERATOR.receiptName}.`,
    // Then the contact address.
    contact: 'For general questions, or to have your address removed from the list, write to',
    contactTail: '(each app has its own contact address).',
    replies: `Note that ${OPERATOR.name} also runs ${OPERATOR_SITE.name} (${OPERATOR_SITE.domain}), which is where email replies will be from.`,
  },
  // /terms: a directory.
  terms: {
    heading: 'Terms, by app.',
    lead: 'Looking for an app’s terms? Choose a website below to read its terms on the app’s own site.',
    note: 'This page is a directory of links, not a separate set of terms: each app has its own. The email about new toys from this site is covered by its privacy page.',
  },
  // The page for an address that doesn't exist, or a server error (app/error.vue).
  notFound: {
    heading: 'Nothing to discover here',
    body: `This page isn’t part of the ${SITE_NAME} collection. The toys are just a click away.`,
    errorHeading: 'Something went wrong',
    errorBody: 'The page couldn’t be shown just now. Try again in a moment.',
    link: 'Back to the collection',
  },
} as const;
