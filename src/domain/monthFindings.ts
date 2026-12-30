import {blockAt, placeBlocks, type BlockData, type BlockRuleData, type PlacedBlock} from './blocks';
import {askedDays, goalWeeks, weeksOver, windowOf} from './goalProgress';
import type {MonthGoalData, TimeGoalData} from './goals';
import {keptShare, type Bound, type HabitData, type HabitEntryData} from './habits';
import {parseDate, shiftIsoDay, toDayKey} from './dates';
import {dayNumberIn, daysIn, daysOf, periodHas, type Period} from './period';
import {netSpent} from './periodMath';
import {
  coveredMs,
  daySpan,
  HOUR_MS,
  MINUTE_MS,
  overlapMs,
  spanOf,
  totalsBy,
  type Span,
  type TaskData,
  type TimeEntryData,
} from './time';
import {screenPerDay, type ScreenDay} from './screenTime';
import {busiestHours} from './timeReport';
import {distinctTitles, groupTitles, titleCovers} from './titleGroups';
import {titleKey} from './titleKey';
import type {IsoDay} from './types';
import {weekdayOf, type Weekday} from './weekdays';

/**
 * What stands out in a month (Spent, stage 4): the facts behind the monthly review's sentences,
 * worked out from its records and those of the month before. It states what happened and how often;
 * it does not advise. A finding is left out when there is too little behind it: a sentence that is
 * true of three payments is worse than none. Pure; the words are features/review/findingText.
 */

/** A payment as the review reads it. @internal test */
export interface ReviewPayment {
  title: string;
  amount: number;
  categoryId: string;
  /** As stored: a local day, with its time when one is known. */
  date: string;
  /** The stretch of time it was paid during, if one was running. */
  timeEntryId: string | null;
  /** Made by a rule (rent, a subscription): nobody chose its hour. */
  recurring: boolean;
}

interface ReviewRefund {
  title: string;
  amount: number;
  categoryId: string;
  date: string;
}

/** The rows of the month looked back on and of the one before it. */
export interface ReviewRows {
  payments: readonly ReviewPayment[];
  refunds: readonly ReviewRefund[];
  entries: readonly TimeEntryData[];
  rules: readonly BlockRuleData[];
  blocks: readonly BlockData[];
  /** Tasks ticked off in the month, and the time spent on them whenever it was. */
  tasks: readonly Pick<TaskData, 'id' | 'title' | 'minutes'>[];
  taskEntries: readonly TimeEntryData[];
  habits: readonly HabitData[];
  habitEntries: readonly HabitEntryData[];
  timeGoals: readonly TimeGoalData[];
  /** The days of screen time known in both months. */
  screen: readonly ScreenDay[];
}

export interface ReviewMonths {
  month: Period;
  before: Period;
  now: number;
  /** The weekday the user's week starts on, 0 for Sunday. */
  weekOffset: number;
}

/** When and during what the payments of one thing were made; each part only when most of them agree. */
export interface PaymentPattern {
  /** `count` of them between two full hours. */
  hours: {count: number; from: number; to: number} | null;
  /** `count` of them on one weekday, or at the weekend. */
  days: {count: number; on: Weekday | 'weekend'} | null;
  /** `count` of them during one time block or activity. */
  during: {count: number; title: string} | null;
}

/**
 * The titles spoken of as one, the most frequent first: "Taxi to the market" and "Taxi to the office" as "Taxi".
 * Left out for a thing that has one title.
 */
type Together = readonly string[];

/** `before` is null when the month before was not recorded, so there is nothing to compare with. */
export type Finding =
  | {
      kind: 'title';
      change: 'more' | 'less';
      title: string;
      categoryId: string;
      count: number;
      spent: number;
      before: {count: number; spent: number};
      pattern: PaymentPattern;
      together?: Together;
    }
  | {
      kind: 'category';
      change: 'more' | 'less';
      categoryId: string;
      spent: number;
      before: number;
      /** The one title that makes up most of the difference. */
      mostly: {title: string; change: number} | null;
    }
  | {
      kind: 'often';
      title: string;
      categoryId: string;
      count: number;
      spent: number;
      average: number;
      before: number | null;
      pattern: PaymentPattern;
      together?: Together;
    }
  | {kind: 'largest'; categoryId: string; spent: number; percent: number}
  | {kind: 'weekday'; weekday: Weekday; perDay: number; otherPerDay: number}
  | {kind: 'hours'; from: number; to: number; spent: number; percent: number}
  | {kind: 'during'; place: string; count: number; spent: number; percent: number; mostly: string | null}
  | {
      kind: 'activity';
      change: 'more' | 'less';
      title: string;
      categoryId: string | null;
      ms: number;
      beforeMs: number;
    }
  | {kind: 'longest'; title: string; categoryId: string | null; ms: number; percent: number}
  | {kind: 'timeCategory'; change: 'more' | 'less'; categoryId: string; ms: number; beforeMs: number}
  | {kind: 'unnamed'; title: string; plannedMs: number; namedMs: number}
  | {
      kind: 'plans';
      result: 'longer' | 'shorter' | 'close';
      count: number;
      plannedMs: number;
      usedMs: number;
      furthest: {title: string; plannedMs: number; usedMs: number} | null;
    }
  | {
      kind: 'timeGoal';
      title: string;
      categoryId: string | null;
      bound: Bound;
      minutes: number;
      weeks: number;
      kept: number;
    }
  | {
      kind: 'habit';
      /** `only` when there is no other to set it beside. */
      rank: 'most' | 'least' | 'only';
      habitId: string;
      title: string;
      percent: number;
      before: number | null;
    }
  /** Every habit kept equally well: none of them is the strongest. */
  | {kind: 'habitsAlike'; count: number; percent: number}
  /** An average day of the phone, and the app it mostly went to. */
  | {
      kind: 'screen';
      change: 'more' | 'less' | 'same';
      perDayMs: number;
      beforePerDayMs: number | null;
      mostly: {name: string; perDayMs: number} | null;
    }
  /** The app whose average day changed most. */
  | {kind: 'app'; change: 'more' | 'less'; name: string; perDayMs: number; beforePerDayMs: number};

type Area = 'money' | 'time' | 'habits' | 'phone';

/** Which part of life a finding is about. @internal test */
export const areaOf = (finding: Finding): Area => {
  switch (finding.kind) {
    case 'title':
    case 'category':
    case 'often':
    case 'largest':
    case 'weekday':
    case 'hours':
    case 'during':
      return 'money';
    case 'activity':
    case 'longest':
    case 'timeCategory':
    case 'unnamed':
    case 'plans':
    case 'timeGoal':
      return 'time';
    case 'habit':
    case 'habitsAlike':
      return 'habits';
    case 'screen':
    case 'app':
      return 'phone';
  }
};

/** A finding with how much it matters: about the share of the month's money or time it speaks of. */
interface Weighed {
  finding: Finding;
  weight: number;
}

/** Fewer payments than this in a month, and nothing is said about money. */
const LEAST_PAYMENTS = 5;
/** Less recorded time than this in a month, and nothing is said about time. */
const LEAST_TIME = 5 * HOUR_MS;
/** A month is comparable when its records begin within this many days of its start. */
const BEGAN_BY_DAY = 7;
/** At least so many of one thing before it is called a habit of spending. */
const LEAST_TIMES = 3;
/** A pattern is said when this much of it agrees. */
const MOST = 0.5;

const sumBy = <T>(rows: readonly T[], valueOf: (row: T) => number): number =>
  rows.reduce((sum, row) => sum + valueOf(row), 0);

/** Groups by key, in order of first appearance. */
const groupBy = <T>(rows: readonly T[], keyOf: (row: T) => string | null): Map<string, T[]> => {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = keyOf(row);
    if (key !== null) {
      groups.set(key, [...(groups.get(key) ?? []), row]);
    }
  }
  return groups;
};

/** The key with the largest total; null when two are equally large, for then neither is "the most". */
const topOf = <K extends string | number>(totals: ReadonlyMap<K, number>): {key: K; total: number} | null => {
  const [first, second] = [...totals].sort((a, b) => b[1] - a[1]);
  return first === undefined || first[1] === second?.[1] ? null : {key: first[0], total: first[1]};
};

/** The moment a payment was made, or null when only its day is known. */
const momentOfPayment = (payment: ReviewPayment): number | null =>
  payment.recurring || !payment.date.includes('T') || payment.date.includes('T00:00:00')
    ? null
    : parseDate(payment.date).valueOf();

/** What a payment happened during: the block it fell in, and the activity that was timed if it is another thing. */
type PlacesOf = (payment: ReviewPayment) => string[];

const placesIn = (entries: readonly TimeEntryData[], blocks: readonly PlacedBlock[]): PlacesOf => {
  const byId = new Map(entries.map(entry => [entry.id, entry]));
  return payment => {
    const moment = momentOfPayment(payment);
    const block = moment === null ? null : blockAt(blocks, moment);
    const entry = payment.timeEntryId === null ? undefined : byId.get(payment.timeEntryId);
    const names = [block?.title, entry?.title].filter((name): name is string => Boolean(name));
    // A timed taxi ride is the taxi: "taxi, mostly during taxi" says nothing.
    return names.filter(
      (name, i) =>
        !titleCovers(name, payment.title) &&
        !titleCovers(payment.title, name) &&
        names.findIndex(n => titleKey(n) === titleKey(name)) === i,
    );
  };
};

/** Where most of the payments agree: their hours, their weekday, what was going on. */
const patternOf = (payments: readonly ReviewPayment[], placesOf: PlacesOf): PaymentPattern => {
  const chosen = payments.filter(payment => !payment.recurring);
  const enough = (count: number): boolean => count >= LEAST_TIMES && count / payments.length >= MOST;

  const hourCounts = Array.from({length: 24}, () => 0);
  for (const payment of chosen) {
    const moment = momentOfPayment(payment);
    if (moment !== null) {
      const hour = new Date(moment).getHours();
      hourCounts[hour] = (hourCounts[hour] ?? 0) + 1;
    }
  }
  const busiest = busiestHours(hourCounts);
  const inHours = busiest === null ? 0 : sumBy(hourCounts.slice(busiest.from, busiest.last + 1), n => n);

  const weekdays = new Map<Weekday, number>();
  for (const payment of chosen) {
    const weekday = weekdayOf(toDayKey(payment.date) as IsoDay); // toDayKey's shape is YYYY-MM-DD
    weekdays.set(weekday, (weekdays.get(weekday) ?? 0) + 1);
  }
  const topDay = topOf(weekdays);
  const weekend = (weekdays.get(0) ?? 0) + (weekdays.get(6) ?? 0);

  const places = new Map<string, {count: number; title: string}>();
  for (const payment of chosen) {
    for (const title of placesOf(payment)) {
      const key = titleKey(title);
      places.set(key, {count: (places.get(key)?.count ?? 0) + 1, title});
    }
  }
  const [place] = [...places.values()].sort((a, b) => b.count - a.count);

  return {
    hours: busiest && enough(inHours) ? {count: inHours, from: busiest.from, to: busiest.last + 1} : null,
    days:
      topDay && enough(topDay.total)
        ? {count: topDay.total, on: topDay.key}
        : // Two days of seven would hold 29% of anything.
          enough(weekend) && weekend / payments.length >= 0.6
          ? {count: weekend, on: 'weekend'}
          : null,
    during: place && enough(place.count) ? place : null,
  };
};

const hasPattern = (pattern: PaymentPattern): boolean =>
  pattern.hours !== null || pattern.days !== null || pattern.during !== null;

/** One title's or category's payments in a month, less what came back. */
interface Spent {
  payments: ReviewPayment[];
  spent: number;
}

const spentBy = (
  payments: readonly ReviewPayment[],
  refunds: readonly ReviewRefund[],
  keyOf: (row: ReviewPayment | ReviewRefund) => string | null,
): Map<string, Spent> => {
  const back = groupBy(refunds, keyOf);
  return new Map(
    [...groupBy(payments, keyOf)].map(([key, rows]) => [
      key,
      {payments: rows, spent: netSpent(rows, back.get(key) ?? [])},
    ]),
  );
};

const byCategory = (row: {categoryId: string}): string => row.categoryId;

const NOTHING: Spent = {payments: [], spent: 0};

/** The newest of a title's payments: it is called what it was called last. */
const newestOf = (payments: readonly ReviewPayment[]): ReviewPayment | undefined =>
  payments.reduce<ReviewPayment | undefined>(
    (last, one) => (last === undefined || one.date >= last.date ? one : last),
    undefined,
  );

/** The money rows of the month and of the one before, and whether that one was recorded well enough to compare with. */
const moneyOf = (rows: ReviewRows, {month, before}: ReviewMonths) => {
  const within = <T extends {date: string}>(list: readonly T[], period: Period): T[] =>
    list.filter(row => periodHas(period, toDayKey(row.date)));
  const paymentsBefore = within(rows.payments, before);
  return {
    payments: within(rows.payments, month),
    refunds: within(rows.refunds, month),
    paymentsBefore,
    refundsBefore: within(rows.refunds, before),
    comparable:
      paymentsBefore.length >= LEAST_PAYMENTS &&
      paymentsBefore.some(payment => dayNumberIn(before, toDayKey(payment.date)) <= BEGAN_BY_DAY),
  };
};

const moneyFindings = (rows: ReviewRows, months: ReviewMonths, blocks: readonly PlacedBlock[]): Weighed[] => {
  const {month, now} = months;
  const {payments, refunds, paymentsBefore, refundsBefore, comparable} = moneyOf(rows, months);
  const total = netSpent(payments, refunds);
  if (payments.length < LEAST_PAYMENTS || total <= 0) {
    return [];
  }
  const placesOf = placesIn(rows.entries, blocks);
  const found: Weighed[] = [];

  // Both months at once, so that a thing is the same thing in each.
  const groupOf = groupTitles([...payments, ...paymentsBefore]);
  const byTitle = (row: {title: string}): string | null => groupOf(row.title).key || null;
  /** What a thing is called, and its titles when it has several. */
  const called = (named: {title: string}, own: readonly ReviewPayment[]): {title: string; together?: Together} => {
    const together = distinctTitles(own);
    return {title: groupOf(named.title).name, ...(together.length > 1 ? {together} : {})};
  };

  const titles = spentBy(payments, refunds, byTitle);
  const titlesBefore = spentBy(paymentsBefore, refundsBefore, byTitle);
  /** Titles already spoken of. */
  const told = new Set<string>();

  // One thing that took clearly more, or clearly less, than the month before.
  if (comparable) {
    const changes = [...new Set([...titles.keys(), ...titlesBefore.keys()])]
      .map(key => {
        const here = titles.get(key) ?? NOTHING;
        const there = titlesBefore.get(key) ?? NOTHING;
        return {key, here, there, change: here.spent - there.spent};
      })
      .filter(({here, there, change}) => {
        const larger = Math.max(here.spent, there.spent);
        return (
          Math.max(here.payments.length, there.payments.length) >= LEAST_TIMES &&
          Math.abs(change) >= 0.03 * total &&
          Math.abs(change) >= 0.15 * larger
        );
      })
      .sort((a, b) => Math.abs(b.change) - Math.abs(a.change) || (a.key < b.key ? -1 : 1));
    const pick = (list: typeof changes, most: number, factor: number) => {
      for (const {key, here, there, change} of list.slice(0, most)) {
        const named = newestOf(here.payments) ?? newestOf(there.payments);
        if (named) {
          const pattern = patternOf(here.payments, placesOf);
          told.add(key);
          found.push({
            finding: {
              kind: 'title',
              change: change > 0 ? 'more' : 'less',
              ...called(named, here.payments.length > 0 ? here.payments : there.payments),
              categoryId: named.categoryId,
              count: here.payments.length,
              spent: here.spent,
              before: {count: there.payments.length, spent: there.spent},
              pattern,
            },
            weight: factor * (Math.abs(change) / total + (hasPattern(pattern) ? 0.15 : 0)),
          });
        }
      }
    };
    pick(
      changes.filter(one => one.change > 0),
      3,
      1,
    );
    pick(
      changes.filter(one => one.change < 0),
      1,
      0.5,
    );
  }

  // A category that took more or less, unless one of its titles has just said so.
  const categories = spentBy(payments, refunds, byCategory);
  if (comparable) {
    const categoriesBefore = spentBy(paymentsBefore, refundsBefore, byCategory);
    const changes = [...new Set([...categories.keys(), ...categoriesBefore.keys()])]
      .map(categoryId => {
        const spent = (categories.get(categoryId) ?? NOTHING).spent;
        const earlier = (categoriesBefore.get(categoryId) ?? NOTHING).spent;
        const inIt = (row: {categoryId: string}): boolean => row.categoryId === categoryId;
        const here = spentBy(payments.filter(inIt), refunds.filter(inIt), byTitle);
        const there = spentBy(paymentsBefore.filter(inIt), refundsBefore.filter(inIt), byTitle);
        const change = spent - earlier;
        const [most] = [...new Set([...here.keys(), ...there.keys()])]
          .map(key => ({key, change: (here.get(key)?.spent ?? 0) - (there.get(key)?.spent ?? 0)}))
          .sort((a, b) => Math.sign(change) * (b.change - a.change) || (a.key < b.key ? -1 : 1));
        const mostly = most && change !== 0 && most.change / change >= MOST ? most : null;
        const named =
          mostly && (newestOf(here.get(mostly.key)?.payments ?? []) ?? newestOf(there.get(mostly.key)?.payments ?? []));
        return {
          categoryId,
          spent,
          before: earlier,
          change,
          mostlyKey: mostly?.key ?? null,
          mostly: mostly && named ? {title: groupOf(named.title).name, change: mostly.change} : null,
        };
      })
      .filter(
        ({spent, before: earlier, change, mostlyKey}) =>
          Math.abs(change) >= 0.05 * total &&
          Math.abs(change) >= 0.15 * Math.max(spent, earlier) &&
          (mostlyKey === null || !told.has(mostlyKey)),
      )
      .sort((a, b) => Math.abs(b.change) - Math.abs(a.change) || (a.categoryId < b.categoryId ? -1 : 1));
    const add = ({categoryId, spent, before: earlier, change, mostly}: (typeof changes)[number], factor: number) =>
      found.push({
        finding: {kind: 'category', change: change > 0 ? 'more' : 'less', categoryId, spent, before: earlier, mostly},
        weight: (factor * Math.abs(change)) / total,
      });
    changes
      .filter(one => one.change > 0)
      .slice(0, 2)
      .forEach(one => add(one, 0.9));
    changes
      .filter(one => one.change < 0)
      .slice(0, 1)
      .forEach(one => add(one, 0.45));
  } else {
    // With nothing to compare with, the largest part is the first thing to know.
    const top = topOf(new Map([...categories].map(([key, {spent}]): [string, number] => [key, spent])));
    if (top && categories.size > 1 && top.total / total >= 0.25) {
      found.push({
        finding: {
          kind: 'largest',
          categoryId: top.key,
          spent: top.total,
          percent: Math.round((100 * top.total) / total),
        },
        weight: 0.3 * (top.total / total) + 0.1,
      });
    }
  }

  // Small and frequent: each one is easy to overlook, together they are not.
  const chosen = payments.filter(payment => !payment.recurring);
  const usual = netSpent(chosen, []) / Math.max(1, chosen.length);
  [...titles]
    .filter(([key, {payments: own, spent}]) => {
      const average = spent / own.length;
      return (
        !told.has(key) &&
        own.length >= 8 &&
        !own.some(p => p.recurring) &&
        average <= 0.7 * usual &&
        spent >= 0.03 * total
      );
    })
    .sort(([a, x], [b, y]) => y.spent - x.spent || (a < b ? -1 : 1))
    .slice(0, 2)
    .forEach(([key, {payments: own, spent}]) => {
      const named = newestOf(own);
      if (named) {
        const pattern = patternOf(own, placesOf);
        told.add(key);
        found.push({
          finding: {
            kind: 'often',
            ...called(named, own),
            categoryId: named.categoryId,
            count: own.length,
            spent,
            average: spent / own.length,
            before: comparable ? (titlesBefore.get(key)?.payments.length ?? 0) : null,
            pattern,
          },
          weight: 0.6 * (spent / total) + (hasPattern(pattern) ? 0.17 : 0.1),
        });
      }
    });

  // A weekday that costs more than the others, and not because of one large payment.
  const perWeekday = groupBy(chosen, payment => String(weekdayOf(toDayKey(payment.date) as IsoDay)));
  const daysSoFar = daysOf(month).filter(day => daySpan(day).start <= now);
  const averages = ([0, 1, 2, 3, 4, 5, 6] as const).map(weekday => {
    const own = perWeekday.get(String(weekday)) ?? [];
    const dates = daysSoFar.filter(day => weekdayOf(day) === weekday).length;
    const spent = netSpent(own, []);
    return {
      weekday,
      dates,
      spent,
      perDay: dates === 0 ? 0 : spent / dates,
      paidOn: new Set(own.map(payment => toDayKey(payment.date))).size,
      largest: Math.max(0, ...own.map(payment => payment.amount)),
    };
  });
  const [costly, nextCostly] = [...averages].sort((a, b) => b.perDay - a.perDay);
  if (
    costly &&
    // Two alike are not one that stands out.
    costly.perDay >= 1.25 * (nextCostly?.perDay ?? 0) &&
    costly.dates >= 4 &&
    costly.paidOn >= 3 &&
    costly.largest <= 0.5 * costly.spent
  ) {
    const others = averages.filter(one => one !== costly);
    const otherPerDay =
      sumBy(others, one => one.spent) /
      Math.max(
        1,
        sumBy(others, one => one.dates),
      );
    const extra = (costly.perDay - otherPerDay) * costly.dates;
    if (costly.perDay >= 1.7 * otherPerDay && otherPerDay > 0 && extra >= 0.08 * total) {
      found.push({
        finding: {kind: 'weekday', weekday: costly.weekday, perDay: costly.perDay, otherPerDay},
        weight: 0.5 * (extra / total) + 0.05,
      });
    }
  }

  // The part of the day most of the money goes in.
  const timed = chosen.filter(payment => momentOfPayment(payment) !== null);
  if (timed.length >= 10 && timed.length >= 0.7 * chosen.length) {
    const perHour = Array.from({length: 24}, () => 0);
    for (const payment of timed) {
      const hour = new Date(momentOfPayment(payment) ?? 0).getHours();
      perHour[hour] = (perHour[hour] ?? 0) + payment.amount;
    }
    const busiest = busiestHours(perHour);
    if (busiest) {
      const inside = timed.filter(payment => {
        const hour = new Date(momentOfPayment(payment) ?? 0).getHours();
        return hour >= busiest.from && hour <= busiest.last;
      });
      const spent = netSpent(inside, []);
      const share = spent / netSpent(chosen, []);
      if (inside.length >= 5 && share >= MOST && Math.max(...inside.map(p => p.amount)) <= 0.5 * spent) {
        found.push({
          finding: {
            kind: 'hours',
            from: busiest.from,
            to: busiest.last + 1,
            spent,
            percent: Math.round(100 * share),
          },
          weight: 0.05 + 0.1 * share,
        });
      }
    }
  }

  // What the money was spent during.
  const places = new Map<string, {place: string; payments: ReviewPayment[]}>();
  for (const payment of chosen) {
    for (const place of placesOf(payment)) {
      const key = titleKey(place);
      places.set(key, {place, payments: [...(places.get(key)?.payments ?? []), payment]});
    }
  }
  const alreadySaid = (key: string): boolean =>
    found.some(
      ({finding}) =>
        'pattern' in finding && finding.pattern.during !== null && titleKey(finding.pattern.during.title) === key,
    );
  [...places]
    .map(([key, {place, payments: own}]) => ({key, place, own, spent: netSpent(own, [])}))
    .filter(({key, own, spent}) => own.length >= 4 && spent >= 0.12 * total && !alreadySaid(key))
    .sort((a, b) => b.spent - a.spent || (a.key < b.key ? -1 : 1))
    .slice(0, 1)
    .forEach(({place, own, spent}) => {
      const counts = groupBy(own, byTitle);
      const top = topOf(new Map([...counts].map(([key, list]): [string, number] => [key, list.length])));
      const named = top && top.total >= LEAST_TIMES ? newestOf(counts.get(top.key) ?? []) : undefined;
      found.push({
        finding: {
          kind: 'during',
          place,
          count: own.length,
          spent,
          percent: Math.round((100 * spent) / total),
          mostly: named ? groupOf(named.title).name : null,
        },
        weight: 0.08 + 0.3 * (spent / total),
      });
    });
  return found;
};

/** The part of the spans inside `window`, each minute once. */
const coveredWithin = (spans: readonly Span[], window: Span): number =>
  coveredMs(
    spans
      .filter(span => overlapMs(span, window) > 0)
      .map(span => ({start: Math.max(span.start, window.start), end: Math.min(span.end, window.end)})),
  );

/** The time recorded in the month and in the one before, and whether that one was recorded well enough to compare with. */
const timeOf = (rows: ReviewRows, {month, before, now}: ReviewMonths) => {
  const spans = rows.entries.map(entry => spanOf(entry, now));
  const recordedBefore = coveredWithin(spans, windowOf(before));
  const began = rows.entries.reduce((first, entry) => Math.min(first, entry.startAt), Infinity);
  return {
    recorded: coveredWithin(spans, windowOf(month)),
    recordedBefore,
    comparable: recordedBefore >= LEAST_TIME && began < daySpan(shiftIsoDay(before.start, BEGAN_BY_DAY)).start,
  };
};

const timeFindings = (rows: ReviewRows, months: ReviewMonths, blocks: readonly PlacedBlock[]): Weighed[] => {
  const {month, before, now, weekOffset} = months;
  const found: Weighed[] = [];
  const window = windowOf(month);
  const windowBefore = windowOf(before);
  const {recorded, comparable} = timeOf(rows, months);

  if (recorded >= LEAST_TIME) {
    const changesOf = (keyOf: (entry: TimeEntryData) => string) => {
      const here = new Map(totalsBy(rows.entries, keyOf, window, now).map(total => [total.key, total.ms]));
      const there = new Map(totalsBy(rows.entries, keyOf, windowBefore, now).map(total => [total.key, total.ms]));
      return [...new Set([...here.keys(), ...there.keys()])]
        .filter(key => key !== '')
        .map(key => {
          const ms = here.get(key) ?? 0;
          const beforeMs = there.get(key) ?? 0;
          return {key, ms, beforeMs, change: ms - beforeMs};
        })
        .filter(
          ({ms, beforeMs, change}) =>
            Math.abs(change) >= 2 * HOUR_MS && Math.abs(change) >= 0.2 * Math.max(ms, beforeMs),
        )
        .sort((a, b) => Math.abs(b.change) - Math.abs(a.change) || (a.key < b.key ? -1 : 1));
    };
    if (comparable) {
      const newest = new Map<string, TimeEntryData>();
      for (const entry of rows.entries) {
        const key = titleKey(entry.title);
        if ((newest.get(key)?.startAt ?? -Infinity) <= entry.startAt) {
          newest.set(key, entry);
        }
      }
      const told: Array<{categoryId: string | null; change: number}> = [];
      for (const {key, ms, beforeMs, change} of changesOf(entry => titleKey(entry.title)).slice(0, 3)) {
        const named = newest.get(key);
        if (named) {
          told.push({categoryId: named.categoryId, change});
          found.push({
            finding: {
              kind: 'activity',
              change: change > 0 ? 'more' : 'less',
              title: named.title.trim(),
              categoryId: named.categoryId,
              ms,
              beforeMs,
            },
            weight: (0.9 * Math.abs(change)) / recorded,
          });
        }
      }
      changesOf(entry => entry.categoryId ?? '')
        // Not when one of its activities, just named, is most of it.
        .filter(({key, change}) => !told.some(one => one.categoryId === key && one.change / change >= MOST))
        .slice(0, 1)
        .forEach(({key, ms, beforeMs, change}) => {
          found.push({
            finding: {kind: 'timeCategory', change: change > 0 ? 'more' : 'less', categoryId: key, ms, beforeMs},
            weight: (0.7 * Math.abs(change)) / recorded,
          });
        });
    } else {
      // With nothing to compare with, what took the most time is the first thing to know.
      const totals = totalsBy(rows.entries, entry => titleKey(entry.title), window, now).filter(({key}) => key !== '');
      const top = topOf(new Map(totals.map(({key, ms}): [string, number] => [key, ms])));
      const named = rows.entries.filter(entry => titleKey(entry.title) === top?.key).pop();
      if (top && named && totals.length > 1) {
        found.push({
          finding: {
            kind: 'longest',
            title: named.title.trim(),
            categoryId: named.categoryId,
            ms: top.total,
            percent: Math.min(100, Math.round((100 * top.total) / recorded)),
          },
          weight: 0.3 * Math.min(1, top.total / recorded) + 0.05,
        });
      }
    }

    // Blocks with time in them that nobody has named.
    const named = rows.entries.filter(entry => entry.title.trim() !== '').map(entry => spanOf(entry, now));
    [
      ...groupBy(
        blocks.filter(block => block.start >= window.start && block.end <= Math.min(window.end, now)),
        block => titleKey(block.title),
      ),
    ]
      .map(([key, pieces]) => ({
        key,
        title: pieces[pieces.length - 1]?.title ?? '',
        plannedMs: sumBy(pieces, piece => piece.end - piece.start),
        namedMs: sumBy(pieces, piece => coveredWithin(named, piece)),
      }))
      // A block nothing is ever named in (sleep) is not missing anything.
      .filter(({plannedMs, namedMs}) => {
        const unnamed = plannedMs - namedMs;
        return namedMs >= 0.1 * plannedMs && unnamed >= LEAST_TIME && unnamed >= 0.3 * plannedMs;
      })
      .sort((a, b) => b.plannedMs - b.namedMs - (a.plannedMs - a.namedMs) || (a.key < b.key ? -1 : 1))
      .slice(0, 1)
      .forEach(({title, plannedMs, namedMs}) => {
        found.push({
          finding: {kind: 'unnamed', title, plannedMs, namedMs},
          weight: 0.25 * ((plannedMs - namedMs) / plannedMs),
        });
      });
  }

  // How long tasks took next to how long they were meant to.
  const usedBy = new Map(
    [...groupBy(rows.taskEntries, entry => entry.taskId)].map(([key, own]): [string, number] => [
      key,
      coveredMs(own.map(entry => spanOf(entry, now))),
    ]),
  );
  const planned = rows.tasks.flatMap(task => {
    const usedMs = usedBy.get(task.id) ?? 0;
    return task.minutes === null || usedMs < MINUTE_MS
      ? []
      : [{title: task.title, plannedMs: task.minutes * MINUTE_MS, usedMs}];
  });
  if (planned.length >= 3) {
    const plannedMs = sumBy(planned, one => one.plannedMs);
    const usedMs = sumBy(planned, one => one.usedMs);
    const ratio = usedMs / plannedMs;
    const result = ratio >= 1.2 ? 'longer' : ratio <= 0.8 ? 'shorter' : 'close';
    const offBy = (one: {plannedMs: number; usedMs: number}): number =>
      (result === 'shorter' ? -1 : 1) * (one.usedMs - one.plannedMs);
    const [furthest] = [...planned].sort((a, b) => offBy(b) - offBy(a));
    found.push({
      finding: {
        kind: 'plans',
        result,
        count: planned.length,
        plannedMs,
        usedMs,
        furthest: result !== 'close' && furthest && offBy(furthest) >= 30 * MINUTE_MS ? furthest : null,
      },
      weight: 0.05 + 0.25 * Math.min(1, Math.abs(ratio - 1)),
    });
  }

  // The weekly goals, over the weeks that lie whole in the month and are over.
  const weeks = weeksOver(month, weekOffset).filter(
    week => week.start >= month.start && week.next <= month.next && windowOf(week).end <= now,
  );
  if (weeks.length >= 2) {
    for (const goal of rows.timeGoals) {
      const standings = goalWeeks(goal, rows.entries, weeks, now);
      if (standings.some(week => week.minutes > 0)) {
        const kept = standings.filter(week => week.standing === 'kept').length;
        found.push({
          finding: {
            kind: 'timeGoal',
            title: goal.title,
            categoryId: goal.categoryId,
            bound: goal.kind,
            minutes: goal.minutes,
            weeks: weeks.length,
            kept,
          },
          weight: 0.06 + 0.2 * (1 - kept / weeks.length),
        });
      }
    }
  }
  return found;
};

/** How much of each habit was kept in the month, and in the one before; those with too few days are left out. */
const habitsKept = (rows: ReviewRows, {month, before, now}: ReviewMonths) => {
  const today = toDayKey(new Date(now));
  const byHabit = groupBy(rows.habitEntries, entry => entry.habitId);
  return rows.habits.flatMap(habit => {
    const entries = byHabit.get(habit.id) ?? [];
    const share = (period: Period): number | null => {
      const days = askedDays(entries, period, today);
      return days.length < 14 ? null : keptShare(habit, entries, days);
    };
    const here = share(month);
    const there = share(before);
    return here === null
      ? []
      : [{habit, percent: Math.round(100 * here), before: there === null ? null : Math.round(100 * there)}];
  });
};

const habitFindings = (rows: ReviewRows, months: ReviewMonths): Weighed[] => {
  const kept = habitsKept(rows, months);
  const ranked = [...kept].sort((a, b) => b.percent - a.percent);
  const [best, second] = ranked;
  const worst = ranked[ranked.length - 1];
  if (!best || !worst) {
    return [];
  }
  const about = (one: (typeof kept)[number], rank: 'most' | 'least' | 'only', weight: number): Weighed => ({
    finding: {
      kind: 'habit',
      rank,
      habitId: one.habit.id,
      title: one.habit.title,
      percent: one.percent,
      before: one.before,
    },
    weight,
  });
  if (!second) {
    return [about(best, 'only', 0.1 + 0.15 * (1 - best.percent / 100))];
  }
  if (best.percent === worst.percent) {
    return [{finding: {kind: 'habitsAlike', count: kept.length, percent: best.percent}, weight: 0.1}];
  }
  // With two at the top, or two at the bottom, neither is the one.
  const nextToLast = ranked[ranked.length - 2];
  return [
    ...(best.percent > second.percent && best.percent >= 50
      ? [about(best, 'most', 0.05 + 0.1 * (best.percent / 100))]
      : []),
    ...(nextToLast && worst.percent < nextToLast.percent && worst.percent < 70
      ? [about(worst, 'least', 0.1 + 0.25 * (1 - worst.percent / 100))]
      : []),
  ];
};

/** Fewer days of screen time than this in a month, and its average says little. */
const LEAST_SCREEN_DAYS = 7;
/** An average day changed by less than this is the same day. */
const LEAST_SCREEN_CHANGE = 15 * MINUTE_MS;

const screenFindings = (rows: ReviewRows, {month, before, now}: ReviewMonths): Weighed[] => {
  const today = toDayKey(new Date(now));
  const inPeriod = (period: Period) => rows.screen.filter(({day}) => periodHas(period, day) && day < today);
  const [here, there] = [inPeriod(month), inPeriod(before)];
  const perDayMs = screenPerDay(here, '', today);
  if (here.length < LEAST_SCREEN_DAYS || perDayMs === null || perDayMs < LEAST_SCREEN_CHANGE) {
    return [];
  }
  const comparable = there.length >= LEAST_SCREEN_DAYS;
  const beforePerDayMs = comparable ? screenPerDay(there, '', today) : null;
  const apps = [...new Set([...here, ...there].flatMap(day => day.apps.map(app => app.name)))].map(name => ({
    name,
    perDayMs: screenPerDay(here, name, today) ?? 0,
    beforePerDayMs: screenPerDay(there, name, today) ?? 0,
  }));
  const longest = apps.reduce<(typeof apps)[number] | null>(
    (most, app) => (most === null || app.perDayMs > most.perDayMs ? app : most),
    null,
  );
  const change = perDayMs - (beforePerDayMs ?? perDayMs);
  const phone: Weighed = {
    finding: {
      kind: 'screen',
      change: Math.abs(change) < LEAST_SCREEN_CHANGE ? 'same' : change > 0 ? 'more' : 'less',
      perDayMs,
      beforePerDayMs,
      mostly: longest && longest.perDayMs >= 0.25 * perDayMs ? {name: longest.name, perDayMs: longest.perDayMs} : null,
    },
    weight: 0.12 + 0.6 * (Math.abs(change) / perDayMs),
  };
  const changeOf = (app: (typeof apps)[number]): number => app.perDayMs - app.beforePerDayMs;
  const moved = comparable
    ? apps
        .filter(app => Math.abs(changeOf(app)) >= LEAST_SCREEN_CHANGE)
        .sort((a, b) => Math.abs(changeOf(b)) - Math.abs(changeOf(a)))[0]
    : undefined;
  return moved === undefined
    ? [phone]
    : [
        phone,
        {
          finding: {kind: 'app', change: changeOf(moved) > 0 ? 'more' : 'less', ...moved},
          weight: 0.1 + 0.6 * (Math.abs(changeOf(moved)) / perDayMs),
        },
      ];
};

/** The three figures over a review. A figure is null when it was not recorded, or there is nothing to compare with. */
export interface MonthTotals {
  spent: number | null;
  spentBefore: number | null;
  ms: number | null;
  msBefore: number | null;
  /** The habits' own shares, averaged. */
  habitPercent: number | null;
}

export const monthTotals = (rows: ReviewRows, months: ReviewMonths): MonthTotals => {
  const money = moneyOf(rows, months);
  const time = timeOf(rows, months);
  const habits = habitsKept(rows, months);
  return {
    spent: money.payments.length === 0 ? null : netSpent(money.payments, money.refunds),
    spentBefore: money.comparable ? netSpent(money.paymentsBefore, money.refundsBefore) : null,
    ms: time.recorded === 0 ? null : time.recorded,
    msBefore: time.comparable ? time.recordedBefore : null,
    habitPercent: habits.length === 0 ? null : Math.round(sumBy(habits, habit => habit.percent) / habits.length),
  };
};

/** The most a review says: more would be a wall of figures. */
const MOST_FINDINGS = 12;

/**
 * What stands out in `months.month`, the most useful first. The first of each part of life (money,
 * time, habits, the phone) comes before the second of any, so the top of the page shows the whole month.
 * With `only`, just that part of life.
 */
export const monthFindings = (rows: ReviewRows, months: ReviewMonths, only?: Area): Finding[] => {
  const blocks = placeBlocks(rows.rules, rows.blocks, daysOf(months.month));
  const ranked = [
    ...moneyFindings(rows, months, blocks),
    ...timeFindings(rows, months, blocks),
    ...habitFindings(rows, months),
    ...screenFindings(rows, months),
  ]
    .filter(({finding}) => only === undefined || areaOf(finding) === only)
    .sort((a, b) => b.weight - a.weight);
  const seen = new Set<string>();
  const [first, rest]: [Finding[], Finding[]] = [[], []];
  for (const {finding} of ranked) {
    const area = areaOf(finding);
    (seen.has(area) ? rest : first).push(finding);
    seen.add(area);
  }
  return [...first, ...rest].slice(0, MOST_FINDINGS);
};

/** What a goal made from a finding starts with. */
export type GoalSeed = Pick<MonthGoalData, 'kind' | 'title' | 'categoryId' | 'habitId' | 'baseline'>;

/**
 * The goal a finding leads to; its target is chosen on the goal's own page. Null where the figures
 * have no subject a goal could be measured by: there the user finds their own words.
 */
export const goalFrom = (finding: Finding): GoalSeed | null => {
  const about = (
    kind: MonthGoalData['kind'],
    title: string,
    categoryId: string | null,
    baseline: number,
  ): GoalSeed => ({
    kind,
    title,
    categoryId,
    habitId: null,
    baseline,
  });
  switch (finding.kind) {
    case 'title':
      // Something bought often is changed one time at a time; something large, by its amount.
      return finding.count >= 4
        ? about('count', finding.title, finding.categoryId, finding.count)
        : about('money', finding.title, finding.categoryId, finding.spent);
    case 'often':
      return about('count', finding.title, finding.categoryId, finding.count);
    case 'category':
    case 'largest':
      return about('money', '', finding.categoryId, finding.spent);
    case 'activity':
    case 'longest':
      return about('time', finding.title, finding.categoryId, Math.round(finding.ms / MINUTE_MS));
    case 'timeCategory':
      return about('time', '', finding.categoryId, Math.round(finding.ms / MINUTE_MS));
    case 'timeGoal':
      return about('time', finding.title, finding.title === '' ? finding.categoryId : null, 0);
    case 'habit':
      return {kind: 'habit', title: '', categoryId: null, habitId: finding.habitId, baseline: finding.percent};
    case 'habitsAlike':
      return {kind: 'habit', title: '', categoryId: null, habitId: null, baseline: finding.percent};
    case 'screen':
      return about('screen', '', null, Math.round(finding.perDayMs / MINUTE_MS));
    case 'app':
      return about('screen', finding.name, null, Math.round(finding.perDayMs / MINUTE_MS));
    case 'weekday':
    case 'hours':
    case 'during':
    case 'unnamed':
    case 'plans':
      return null;
  }
};

/**
 * Whether a goal like this one is among those already set: about the same thing or one it is part of ("Taxi"
 * for "Taxi to the market"), in money or times, or in time; a habit; the phone, or an app by its very name.
 */
export const isGoalSet = (seed: GoalSeed, goals: readonly MonthGoalData[]): boolean => {
  const measure = (kind: MonthGoalData['kind']) => (kind === 'count' ? 'money' : kind);
  return goals.some(goal =>
    seed.kind === 'habit'
      ? goal.kind === 'habit' && goal.habitId === seed.habitId
      : measure(goal.kind) === measure(seed.kind) &&
        (goal.title === ''
          ? seed.title === '' && goal.categoryId === seed.categoryId
          : seed.kind === 'screen'
            ? goal.title === seed.title
            : titleCovers(goal.title, seed.title)),
  );
};

/** Whether a month holds enough for a look back. */
export const isWorthReviewing = (counts: {payments: number; entries: number; habitDays: number}): boolean =>
  counts.payments >= LEAST_PAYMENTS || counts.entries >= 5 || counts.habitDays >= 7;

/** The days a month still has, today included; 0 once it is over. */
export const daysLeftIn = (period: Period, today: string): number =>
  Math.max(0, daysIn(period) - dayNumberIn(period, today) + 1);
