import {toDayKey, type DateInput} from './dates';
import type {GoalRows} from './goalProgress';
import {isKept} from './habits';
import {fromMoneyUnits, toMoneyUnits} from './money';
import {daysOf, type Period} from './period';
import {coveredPerDay} from './time';
import {groupTitles} from './titleGroups';
import {titleKey} from './titleKey';
import type {IsoDay} from './types';

/**
 * Days that go together: whether days with something in them (a habit kept, an activity, a thing paid for)
 * were also days with more or less money, phone or recorded time than the others. It says that they came
 * together and never that one made the other. Pure.
 */

/** What the goals of a month are measured by, with the day of each payment and whether a rule made it. */
export type DayRows = Omit<GoalRows, 'payments'> & {
  payments: ReadonlyArray<GoalRows['payments'][number] & {date: string; recurringId?: string | null | undefined}>;
};

export type DayMeasure = 'money' | 'phone' | 'time';

/** What some of the days had in them. */
export interface DayMark {
  of: 'habit' | 'activity' | 'paid';
  title: string;
}

export interface Together {
  mark: DayMark;
  measure: DayMeasure;
  /** An average day with it and one without: money, or ms. */
  withIt: number;
  without: number;
  /** How many days of each there were. */
  daysWith: number;
  daysWithout: number;
}

/** Fewer days than this on either side are an accident. */
const LEAST_DAYS = 10;
/** The two kinds of day differ by at least this much of the larger one. */
const LEAST_PART = 0.2;
/**
 * How clearly the days fall apart, in standard deviations of a rank test. Many pairs are looked at, so
 * each has to be clearer than the usual two.
 */
const LEAST_CLEAR = 3;
/** So many activities and things are looked at, the most frequent ones. */
const MOST_NAMES = 5;
const MOST_SHOWN = 4;
/** Two things that share so many of their days are one kind of day (a day at work), and it is said once. */
const SAME_DAYS = 0.75;

/** Days a thing is about: those it could have been on, and those it was. */
interface Marked {
  mark: DayMark;
  on: ReadonlySet<IsoDay>;
  among: (day: IsoDay) => boolean;
}

const mean = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);

/** How far apart two lists lie by the order of their values, so that one huge day does not decide (Mann–Whitney). */
const clearness = (a: readonly number[], b: readonly number[]): number => {
  const all = [...a.map(value => ({value, mine: true})), ...b.map(value => ({value, mine: false}))].sort(
    (x, y) => x.value - y.value,
  );
  const n = all.length;
  let ranks = 0;
  let ties = 0;
  for (let from = 0; from < n;) {
    let to = from;
    while (to < n && all[to]?.value === all[from]?.value) {
      to++;
    }
    const alike = to - from;
    ranks += ((from + 1 + to) / 2) * all.slice(from, to).filter(({mine}) => mine).length;
    ties += alike ** 3 - alike;
    from = to;
  }
  const spread = Math.sqrt(((a.length * b.length) / 12) * (n + 1 - ties / (n * (n - 1))));
  return spread === 0 ? 0 : (ranks - (a.length * (n + 1)) / 2) / spread;
};

/** How much of the days of two things is the same: all of them 1, none 0. */
const sharedDays = (a: ReadonlySet<IsoDay>, b: ReadonlySet<IsoDay>): number => {
  const both = [...a].filter(day => b.has(day)).length;
  return both / Math.max(1, a.size + b.size - both);
};

/** The days each name was on, for the names on the most days. */
const byName = (
  rows: ReadonlyArray<{key: string; title: string; day: IsoDay}>,
  of: DayMark['of'],
  among: (day: IsoDay) => boolean,
): Marked[] => {
  const found = new Map<string, {title: string; on: Set<IsoDay>}>();
  for (const {key, title, day} of rows) {
    if (key !== '') {
      const known = found.get(key) ?? {title, on: new Set<IsoDay>()};
      known.on.add(day);
      found.set(key, {title, on: known.on});
    }
  }
  return [...found.values()]
    .sort((a, b) => b.on.size - a.on.size || (a.title < b.title ? -1 : 1))
    .slice(0, MOST_NAMES)
    .map(({title, on}) => ({mark: {of, title}, on, among}));
};

/** Days from the first anything was entered on: before it nothing was written down, which is not the same as none. */
const since = (days: readonly IsoDay[]): ((day: IsoDay) => boolean) => {
  const first = days.reduce<IsoDay | null>((least, day) => (least === null || day < least ? day : least), null);
  return day => first !== null && day >= first;
};

/** The days of `period` that are over, what each measured, and what each had in it. */
const readDays = (rows: DayRows, period: Period, today: IsoDay, now: number) => {
  const days = daysOf(period).filter(day => day < today);
  const dayOf = (date: DateInput): IsoDay => toDayKey(date) as IsoDay; // toDayKey's shape is YYYY-MM-DD
  const chosen = rows.payments.filter(payment => !payment.recurringId);
  const paid = chosen.map(payment => ({...payment, day: dayOf(payment.date)}));
  const timed = rows.entries.map(entry => ({
    key: titleKey(entry.title),
    title: entry.title,
    day: dayOf(entry.startAt),
  }));
  const groupOf = groupTitles(paid);

  const units = new Map<IsoDay, number>();
  paid.forEach(({day, amount}) => units.set(day, (units.get(day) ?? 0) + toMoneyUnits(amount)));
  const wasPaying = since(paid.map(({day}) => day));
  const wasTiming = since(timed.map(({day}) => day));
  const msOf = new Map(coveredPerDay(rows.entries, days, now).map((ms, index) => [days[index], ms]));
  const phoneOf = new Map(rows.screen.map(({day, ms}) => [day, ms]));
  const measures: ReadonlyArray<{measure: DayMeasure; on: (day: IsoDay) => number | undefined}> = [
    {measure: 'money', on: day => (wasPaying(day) ? fromMoneyUnits(units.get(day) ?? 0) : undefined)},
    {measure: 'phone', on: day => phoneOf.get(day)},
    {measure: 'time', on: day => (wasTiming(day) ? msOf.get(day) : undefined)},
  ];
  const habits = rows.habits.map((habit): Marked => {
    const own = rows.habitEntries.filter(entry => entry.habitId === habit.id);
    const skipped = new Set(own.filter(({state}) => state === 'skipped').map(({day}) => day));
    const begun = since(own.map(({day}) => day));
    return {
      mark: {of: 'habit', title: habit.title},
      on: new Set(own.filter(entry => isKept(habit, entry)).map(({day}) => day)),
      among: day => begun(day) && !skipped.has(day),
    };
  });
  const marked: Marked[] = [
    ...habits,
    ...byName(timed, 'activity', wasTiming),
    ...byName(
      paid.map(({title, day}) => ({...groupOf(title), title: groupOf(title).name, day})),
      'paid',
      wasPaying,
    ),
  ];

  return {days, measures, marked};
};

/** A day that counts: what it measured, and whether it had the thing in it. */
export interface TogetherDay {
  day: IsoDay;
  value: number;
  marked: boolean;
}

/** The days a thing could have been on whose measure is known. */
const daysKnown = (
  days: readonly IsoDay[],
  {on, among}: Marked,
  valueOn: (day: IsoDay) => number | undefined,
): TogetherDay[] =>
  days.filter(among).flatMap(day => {
    const value = valueOn(day);
    return value === undefined ? [] : [{day, value, marked: on.has(day)}];
  });

/** A thing paid for makes its own day dearer, and an activity its own day longer: that says nothing. */
const isItself = (of: DayMark['of'], measure: DayMeasure): boolean =>
  (of === 'paid' && measure === 'money') || (of === 'activity' && measure === 'time');

/** The days behind one of the pairs, in order; empty when the thing is no longer among those looked at. */
export const togetherDays = (
  rows: DayRows,
  period: Period,
  today: IsoDay,
  now: number,
  {mark, measure}: Pick<Together, 'mark' | 'measure'>,
): TogetherDay[] => {
  const {days, measures, marked} = readDays(rows, period, today, now);
  const own = marked.find(one => one.mark.of === mark.of && one.mark.title === mark.title);
  const by = measures.find(one => one.measure === measure);
  return own && by ? daysKnown(days, own, by.on) : [];
};

/** An average day with the thing and one without; null for a side with no days. */
export const twoSides = (days: readonly TogetherDay[]): {withIt: number | null; without: number | null} => {
  const side = (marked: boolean): number | null => {
    const values = days.filter(day => day.marked === marked).map(({value}) => value);
    return values.length === 0 ? null : mean(values);
  };
  return {withIt: side(true), without: side(false)};
};

/** The clearest pairs over `period`, today left out because it is not over. */
export const goTogether = (rows: DayRows, period: Period, today: IsoDay, now: number): Together[] => {
  const {days, measures, marked} = readDays(rows, period, today, now);
  return marked
    .flatMap(thing => {
      const {mark, on} = thing;
      const pairs = measures.flatMap(({measure, on: valueOn}) => {
        if (isItself(mark.of, measure)) {
          return [];
        }
        const known = daysKnown(days, thing, valueOn);
        const yes = known.filter(one => one.marked).map(({value}) => value);
        const no = known.filter(one => !one.marked).map(({value}) => value);
        const [withIt, without] = [mean(yes), mean(no)];
        const clear = Math.min(yes.length, no.length) < LEAST_DAYS ? 0 : clearness(yes, no);
        const isFarApart = Math.abs(withIt - without) >= LEAST_PART * Math.max(withIt, without);
        // The averages are what is shown, so they have to say the same as the order does.
        const isAgreed = Math.sign(clear) === Math.sign(withIt - without);
        return Math.abs(clear) >= LEAST_CLEAR && isFarApart && isAgreed
          ? [
              {
                clear: Math.abs(clear),
                on,
                pair: {mark, measure, withIt, without, daysWith: yes.length, daysWithout: no.length},
              },
            ]
          : [];
      });
      // One line a thing, the clearest.
      return pairs.sort((a, b) => b.clear - a.clear).slice(0, 1);
    })
    .sort((a, b) => b.clear - a.clear)
    .filter(
      (one, index, all) =>
        !all
          .slice(0, index)
          .some(other => other.pair.measure === one.pair.measure && sharedDays(other.on, one.on) >= SAME_DAYS),
    )
    .slice(0, MOST_SHOWN)
    .map(({pair}) => pair);
};
