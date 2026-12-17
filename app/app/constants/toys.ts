// The collection: one entry per toy, in the order the home page lists them. Adding a toy is adding
//   an entry here (and its picture in public/images/toys/); tests/unit/toys.test.ts checks every
//   entry. It can also bring its own colors to the toy box's tiles and the trading cards' frames
//   (tokens.css, then assets/css/looks/toybox.css and cards.css), and COPY.home.tip, COPY.home.intro,
//   COPY.pages.homeDescription and the share picture (scripts/preview-image.html) may want to mention it. A live toy's site also gets a row on /updates, /privacy,
//   and /terms, which link to its own pages.
//
// Every word here is shown as text (Vue escapes it), never parsed as HTML.

/** Whether a toy can be played yet. Only a live toy links out. */
export type ToyStatus = 'in-development' | 'live';

/** A picture of a toy, served from this site (public/images/toys/). */
export interface ToyImage {
  src: string;
  width: number;
  height: number;
}

/** The notebook look's pencilled notes about a toy: one on its photo, one in the margin. */
export interface ToyNotes {
  caption: string;
  scribble: string;
}

/** One toy in the collection. */
export interface Toy {
  /** Its slug: the list item's id and its pictures' file names. */
  id: string;
  /** Its place in the collection, as the list shows it ("01"). */
  number: string;
  title: string;
  /** Its subjects, as a short line ("Astronomy · Music · Daily game"). */
  category: string;
  /** What you do with it, in a few words ("Hear the planets"): its label on the card. */
  tag: string;
  /** One or two short lines; a newline breaks them. */
  subtitle: string;
  status: ToyStatus;
  /** Its own site's origin (https only), or null while it has none. */
  url: string | null;
  /** The play link's words, or what shows in its place while it's in development. */
  cta: string;
  /** Its picture. A wide one and a tall one sit differently in some looks. */
  image: ToyImage;
  /** The picture's description. */
  alt: string;
  /** What it is, in a sentence or two. */
  description: string;
  /** A line under the description. */
  detail: string;
  /** The small print: what's free, and what isn't. */
  note: string;
  /** The notebook look's notes; without them, its photo goes unannotated. */
  notes?: ToyNotes;
}

export const TOYS: readonly Toy[] = [
  {
    id: 'singing-orrery',
    number: '01',
    title: 'The Singing Orrery',
    category: 'Astronomy · Music · Daily game',
    tag: 'Hear the planets',
    subtitle: 'The planets have a voice.\nCome and listen.',
    status: 'live',
    url: 'https://singingorrery.com',
    cta: 'Play the Orrery',
    image: { src: '/images/toys/singing-orrery.jpg', height: 630, width: 1200 },
    alt: 'The Singing Orrery: luminous planets tracing circular orbits around a golden sun on a dark star field.',
    description: 'A musical solar system inspired by Johannes Kepler’s Harmony of the World. Hear the planets on a date that matters to you, explore at your own pace, or return for the daily game.',
    detail: 'Real planetary positions. A little celestial harmony.',
    note: 'Daily game, free play, and date exploration are free. Optional membership and keepsakes are available.',
    notes: { caption: 'the sky on the day you were born', scribble: 'it actually sings!' },
  },
  {
    id: 'clock-of-ages',
    number: '02',
    title: 'Clock of Ages',
    category: 'History · Timekeeping · Daily puzzles',
    tag: 'Travel through time',
    subtitle: 'Telling time through time.',
    status: 'live',
    url: 'https://clockofages.com',
    cta: 'Play Clock of Ages',
    image: { src: '/images/toys/clock-of-ages.jpg', height: 709, width: 640 },
    alt: 'Clock of Ages: a cream and brass analog clock beside a vertical timeline of timekeeping eras.',
    description: 'Start with the time where you are. Then take a brass lift down through the ages of timekeeping: fourteen eras of ingenious ways to measure a day, with stories, live drawings, and playful challenges along the way.',
    detail: 'A little time travel. No machine required.',
    note: 'Daily games and time exploration are all free. Keepsakes and membership perks are likely to be added.',
    notes: { caption: 'fourteen floors down to the sundial', scribble: 'drag the brass knob' },
  },
  {
    id: 'the-long-drift',
    number: '03',
    title: 'The Long Drift',
    category: 'Oceanography · Real data · Shared ocean',
    tag: 'Throw a bottle',
    subtitle: 'A bottle adrift\non real ocean currents.',
    status: 'live',
    url: 'https://thelongdrift.com',
    cta: 'Play The Long Drift',
    image: { src: '/images/toys/the-long-drift.jpg', height: 630, width: 1200 },
    alt: 'The Long Drift: a dark night sea with faint current lines, and one bottle’s track of warm points of light curving across it.',
    description: 'Throw a bottle from a shore and let the real currents carry it. Find out (in weeks, months, or years) where in the world it washes up, and comb your own coast for other people’s bottles.',
    detail: 'Real currents. One shared ocean.',
    note: 'One bottle a day, the drift lab, and landing emails are all free. Tips are optional and bring no perks.',
    notes: { caption: 'one bottle’s long way round', scribble: 'the sea moves every hour!' },
  },
  {
    id: 'a-fair-guess',
    number: '04',
    title: 'A Fair Guess',
    category: 'Statistics · Real data · Daily question',
    tag: 'Guess tomorrow',
    subtitle: 'The answer doesn’t exist yet.\nGuess it anyway.',
    status: 'live',
    url: 'https://afairguess.com',
    cta: 'Play A Fair Guess',
    image: { src: '/images/toys/a-fair-guess.jpg', height: 630, width: 1200 },
    alt: 'A Fair Guess, in heavy old poster type on ruled green paper: a prize ox, and beside it a crowd’s guesses piled up as green beads, one red bead among them, and a plumb line where the truth fell.',
    description: 'Each day brings one question about the real world: how many earthquakes, how much Arctic sea ice, how hot Death Valley gets. Guess the number and say how sure you are, then come back to see how close you were, and how close everyone was together.',
    detail: 'Real numbers. Honest guesses.',
    note: 'The daily question, the past ones, and class crowds are all free. Tips are optional and bring no perks.',
    notes: { caption: 'everyone’s guesses, and the truth', scribble: 'try to beat the Almanac!' },
  },
];

// The toys with a site of their own, for the pages that link to each one's terms, privacy page and updates.
export const LIVE_TOYS: readonly (Toy & { url: string })[] = TOYS.filter(
  (toy): toy is Toy & { url: string } => toy.status === 'live' && toy.url !== null,
);
