import {toDayKey} from './dates';
import {periodHas, type Period} from './period';
import {netSpent} from './periodMath';
import {groupTitles, titleCovers} from './titleGroups';

/**
 * "Instead of the taxi, the bus, 6 of 12 times": what a swap would keep, out of what the user really paid
 * and timed. Pure; the words are features/review/swapText.
 */

/** What a swap is worked out from: two months of payments, and of the time things took. */
export interface SwapRows {
  payments: readonly {title: string; amount: number; categoryId: string; date: string; recurring: boolean}[];
  refunds: readonly {title: string; amount: number; date: string}[];
  entries: readonly {title: string; startAt: number; endAt: number | null}[];
  /** The month looked back on, and the one before it. */
  month: Period;
  before: Period;
  /** What cost clearly more than the month before, by name. */
  grown: readonly string[];
}

/** Something one pays for. */
export interface PaidThing {
  name: string;
  /** Where its newest payment was put; null when it was never paid for. */
  categoryId: string | null;
  /** How often it was paid for in the month. */
  times: number;
  /** What it came to in the month, less what came back. */
  spent: number;
  /** What one costs on average: in the month, else in the one before. Null when it was not paid for in either. */
  each: number | null;
  /** How long one usually takes; null when it was never timed. */
  ms: number | null;
}

/** So often in a month a thing is a habit, and doing it less often makes a difference. */
const OFTEN = 4;

/** The middle one: a timer left running overnight does not move it. */
const middle = (values: readonly number[]): number | null => {
  const sorted = [...values].sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  const upper = sorted[half];
  const lower = sorted[half - 1];
  return upper === undefined
    ? null
    : sorted.length % 2 === 1 || lower === undefined
      ? upper
      : Math.round((lower + upper) / 2);
};

const within = <T extends {date: string}>(rows: readonly T[], period: Period): T[] =>
  rows.filter(row => periodHas(period, toDayKey(row.date)));

/** What is known of a thing by its name, counted as a goal about it would be: "Taxi" is every taxi. */
export const paidThing = (name: string, rows: SwapRows): PaidThing => {
  // The same few titles come again and again: each is looked at once.
  const known = new Map<string, boolean>();
  const covered = <T extends {title: string}>(list: readonly T[]): T[] =>
    list.filter(({title}) => {
      const covers = known.get(title) ?? titleCovers(name, title);
      known.set(title, covers);
      return covers;
    });
  const payments = covered(rows.payments);
  const refunds = covered(rows.refunds);
  const inPeriod = (period: Period) => {
    const own = within(payments, period);
    return {times: own.length, spent: netSpent(own, within(refunds, period))};
  };
  const here = inPeriod(rows.month);
  const latest = here.times > 0 ? here : inPeriod(rows.before);
  const newest = payments.reduce<(typeof payments)[number] | undefined>(
    (last, one) => (last === undefined || one.date >= last.date ? one : last),
    undefined,
  );
  return {
    name,
    categoryId: newest?.categoryId ?? null,
    ...here,
    // All of it given back says nothing of what one costs.
    each: latest.times > 0 && latest.spent > 0 ? latest.spent / latest.times : null,
    ms: middle(covered(rows.entries).flatMap(({startAt, endAt}) => (endAt === null ? [] : [endAt - startAt]))),
  };
};

/** What was paid for by hand in the two months, each thing once, the one that weighs most in the month first. */
export const paidThings = (rows: SwapRows): PaidThing[] => {
  const chosen = rows.payments.filter(payment => !payment.recurring);
  const groupOf = groupTitles(chosen);
  const names = new Map<string, {name: string; date: string}>();
  for (const {title, date} of chosen) {
    const {key, name} = groupOf(title);
    const known = names.get(key);
    if (key !== '' && (!known || date >= known.date)) {
      names.set(key, {name, date});
    }
  }
  // Often and dear: a taxi most days before one large shop a week.
  const weight = (thing: PaidThing): number => thing.times * thing.spent;
  return [...names.values()]
    .map(({name}) => paidThing(name, rows))
    .filter(thing => thing.each !== null)
    .sort((a, b) => weight(b) - weight(a) || b.times - a.times || (a.name < b.name ? -1 : 1));
};

/** Whether two names are one thing, or one is part of the other: "Taxi" and "Taxi to the market" cannot stand in for each other. */
export const isSameThing = (a: string, b: string): boolean => titleCovers(a, b) || titleCovers(b, a);

/** What there could be less of. */
export const swappable = (things: readonly PaidThing[]): PaidThing[] => things.filter(({times}) => times >= OFTEN);

/** What could stand in for `from`: the others in its category, the cheaper ones first, the most frequent of those. */
export const standInsFor = (from: PaidThing, things: readonly PaidThing[]): PaidThing[] => {
  const isCheaper = (thing: PaidThing): boolean => (thing.each ?? 0) < (from.each ?? 0);
  return things
    .filter(thing => thing.categoryId === from.categoryId && !isSameThing(thing.name, from.name))
    .sort((a, b) => Number(isCheaper(b)) - Number(isCheaper(a)) || b.times - a.times);
};

/**
 * The swap to begin with: of the things that weigh most in their category, one that has just grown, else the
 * first; and a cheaper one of its category, if there is any.
 */
export const firstSwap = (
  things: readonly PaidThing[],
  grown: readonly string[],
): {from: PaidThing; to: PaidThing | null} | null => {
  const often = swappable(things);
  // Not the bus because it is taken most, while the taxi costs more.
  const dear = often.filter(
    thing => !often.some(other => other.categoryId === thing.categoryId && other.spent > thing.spent),
  );
  const from = dear.find(thing => grown.some(name => isSameThing(name, thing.name))) ?? dear[0];
  if (!from) {
    return null;
  }
  const [to] = standInsFor(from, things);
  return {from, to: to && (to.each ?? 0) < (from.each ?? 0) ? to : null};
};

/** What `times` of one thing done as the other would change. */
export interface SwapOutcome {
  /** What stays in the pocket over the month; below 0 when the other costs more. */
  kept: number;
  /** How much longer one takes, below 0 when shorter; null unless both were timed. */
  longer: number | null;
}

/** Null while it is not known what one of either costs. */
export const swapOutcome = (
  from: Pick<PaidThing, 'each' | 'ms'>,
  to: Pick<PaidThing, 'each' | 'ms'>,
  times: number,
): SwapOutcome | null =>
  from.each === null || to.each === null
    ? null
    : {
        kept: (from.each - to.each) * times,
        longer: from.ms === null || to.ms === null ? null : to.ms - from.ms,
      };
