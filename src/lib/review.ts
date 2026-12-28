// Missed questions come back: after a day, and later and later while they are answered right.
// The intervals are those of FSRS-6, from the library ts-fsrs.
import { dateChrono, defineScheduler, Rating } from 'ts-fsrs';
import { schedulerDesiredRetentionMiddleware } from 'ts-fsrs/middlewares';
import { FSRS6_DEFAULT_WEIGHTS, FSRS6Model } from 'ts-fsrs/models/fsrs-6';
import type { Answer, Card, State } from './store';

const DAY = 86_400_000;
/** Nobody studies for years: half a year is the longest pause. */
const LONGEST = 180 * DAY;
const fsrs = defineScheduler({ model: FSRS6Model, chrono: dateChrono })
  .use(schedulerDesiredRetentionMiddleware)
  .create({
    config: {
      weights: FSRS6_DEFAULT_WEIGHTS,
      desiredRetention: 0.9,
      enableShortTerm: false,
      numRelearningSteps: 0,
    },
  });

type Kept = ReturnType<typeof fsrs.newCard>;
const revive = (_key: string, value: unknown) =>
  typeof value === 'string' && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(value) ? new Date(value) : value;

/** The card after an answer. A right answer to a question without a card needs none. */
export function schedule(old: Card | undefined, ok: boolean, now = Date.now()): Card | undefined {
  if (!old && ok) return undefined;
  const at = new Date(now);
  let card = fsrs.newCard({ now: at });
  if (old) card = JSON.parse(JSON.stringify(old.card), revive) as Kept;
  const next = fsrs.review({ card, grade: ok ? Rating.Good : Rating.Again, now: at }).card;
  // Never the same day: the point is to have forgotten a little.
  const pause = Math.min(LONGEST, Math.max(DAY, next.dueAt.getTime() - now));
  return { card: JSON.parse(JSON.stringify(next)), due: now + pause };
}

/** Due today, the longest waiting first. A card is due from the morning of its day, not from the minute. */
export function due(state: State, now = Date.now()): string[] {
  const night = new Date(now).setHours(24, 0, 0, 0);
  return Object.entries(state.cards)
    .filter(([, card]) => card.due < night)
    .sort(([, a], [, b]) => a.due - b.due)
    .map(([id]) => id);
}

/** Answers with everything that follows from them. */
export function record(state: State, answers: Answer[]): State {
  const cards = { ...state.cards };
  for (const answer of answers) {
    const card = schedule(cards[answer.q], answer.ok, answer.at);
    if (card) cards[answer.q] = card;
  }
  return { ...state, answers: [...state.answers, ...answers], cards };
}
