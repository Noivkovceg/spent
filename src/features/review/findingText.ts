import type {TFunction} from 'i18next';
import type {Finding, PaymentPattern} from '../../domain/monthFindings';
import type {IconName} from '../../ui/atoms/IconRegistry';
import {HOUR_MS, MINUTE_MS} from '../../domain/time';
import {formatDisplayDate, getWeekdayNames} from '../../platform/dateFormat';
import {formatPercent} from '../../platform/numberFormat';

/** The sentences of the monthly review: what domain/monthFindings found, in plain words. */

/** How figures and names are written; the review's hooks fill it in. */
export interface Say {
  t: TFunction;
  amount: (value: number) => string;
  /** A length of time, from ms. */
  length: (ms: number) => string;
  /** A category's name; "No category" for one that has none. */
  category: (id: string | null) => string;
}

export interface FindingText {
  title: string;
  body: string[];
}

/** An average or a "more on Fridays" is not to be read to the last cent. */
export const about = (value: number): number => (value >= 10 ? Math.round(value) : Number(value.toFixed(2)));

/** Long stretches in whole hours, short ones to five minutes: the sentence is about the size, not the minute. */
export const easy = (ms: number): number => {
  const step = ms >= 10 * HOUR_MS ? HOUR_MS : 5 * MINUTE_MS;
  return Math.max(Math.min(ms, step), Math.round(ms / step) * step);
};

/** A full hour as the phone writes the time; 24 is midnight again. */
const clock = (hour: number): string => formatDisplayDate(new Date(2026, 0, 5, hour % 24), 'time');

const patternSentences = ({hours, days, during}: PaymentPattern, total: number, {t}: Say): string[] => {
  const sentences: string[] = [];
  if (hours) {
    const between = {from: clock(hours.from), to: clock(hours.to)};
    sentences.push(
      hours.count === total
        ? t('review.patternHoursAll', between)
        : t('review.patternHours', {...between, part: hours.count, total}),
    );
  }
  if (days) {
    const all = days.count === total;
    if (days.on === 'weekend') {
      sentences.push(all ? t('review.patternWeekendAll') : t('review.patternWeekend', {part: days.count, total}));
    } else {
      const weekday = getWeekdayNames()[days.on] ?? '';
      sentences.push(
        all ? t('review.patternWeekdayAll', {weekday}) : t('review.patternWeekday', {part: days.count, total, weekday}),
      );
    }
  }
  if (during) {
    sentences.push(
      during.count === total
        ? t('review.patternDuringAll', {place: during.title})
        : t('review.patternDuring', {part: during.count, total, place: during.title}),
    );
  }
  return sentences;
};

/** What a figure adds up when it is of several titles: "Taxi to the market and Taxi to the office together." Nothing for one. */
export const togetherSentence = (titles: readonly string[], {t}: Pick<Say, 't'>): string[] => {
  const [first, second, ...others] = titles;
  return first === undefined || second === undefined
    ? []
    : [others.length === 0 ? t('review.togetherTwo', {first, second}) : t('review.togetherMore', {first, second})];
};

/** A finding as a short heading and one to five sentences under it. */
export const findingText = (finding: Finding, say: Say): FindingText => {
  const {t, amount, category} = say;
  const times = (count: number): string => t('review.times', {count});
  const length = (ms: number): string => say.length(easy(ms));
  switch (finding.kind) {
    case 'title': {
      const {title, count, spent, before, pattern} = finding;
      const more = finding.change === 'more';
      const change = amount(Math.abs(spent - before.spent));
      const here = {times: times(count), spent: amount(spent)};
      const there = {timesBefore: times(before.count), spentBefore: amount(before.spent)};
      return {
        title: more ? t('review.titleMore', {title, amount: change}) : t('review.titleLess', {title, amount: change}),
        body: [
          count === 0
            ? t('review.titleNone', there)
            : before.count === 0
              ? t('review.titleFirst', here)
              : t('review.titleBody', {...here, ...there}),
          ...togetherSentence(finding.together ?? [], say),
          ...patternSentences(pattern, count, say),
        ],
      };
    }
    case 'category': {
      const {categoryId, spent, before, mostly} = finding;
      const change = {title: category(categoryId), amount: amount(Math.abs(spent - before))};
      return {
        title: finding.change === 'more' ? t('review.titleMore', change) : t('review.titleLess', change),
        body: [
          t('review.categoryBody', {spent: amount(spent), before: amount(before)}),
          ...(mostly
            ? [t('review.categoryMostly', {title: mostly.title, amount: amount(Math.abs(mostly.change))})]
            : []),
        ],
      };
    }
    case 'often': {
      const {title, count, spent, average, before, pattern} = finding;
      const each = {times: times(count), average: amount(about(average))};
      return {
        title: t('review.often', {title, spent: amount(spent)}),
        body: [
          before === null
            ? t('review.oftenBody', each)
            : t('review.oftenBefore', {...each, timesBefore: times(before)}),
          ...togetherSentence(finding.together ?? [], say),
          ...patternSentences(pattern, count, say),
        ],
      };
    }
    case 'largest':
      return {
        title: t('review.largest', {category: category(finding.categoryId)}),
        body: [t('review.largestBody', {percent: formatPercent(finding.percent), spent: amount(finding.spent)})],
      };
    case 'weekday':
      return {
        title: t('review.weekday', {weekday: getWeekdayNames()[finding.weekday] ?? ''}),
        body: [
          t('review.weekdayBody', {amount: amount(about(finding.perDay)), other: amount(about(finding.otherPerDay))}),
        ],
      };
    case 'hours':
      return {
        title: t('review.hours', {from: clock(finding.from), to: clock(finding.to)}),
        body: [t('review.hoursBody', {percent: formatPercent(finding.percent), spent: amount(finding.spent)})],
      };
    case 'during':
      return {
        title: t('review.during', {spent: amount(finding.spent), place: finding.place}),
        body: [
          t('review.duringBody', {times: times(finding.count), percent: formatPercent(finding.percent)}),
          ...(finding.mostly === null ? [] : [t('review.duringMostly', {title: finding.mostly})]),
        ],
      };
    case 'activity':
    case 'timeCategory': {
      const {ms, beforeMs} = finding;
      const change = {
        title: finding.kind === 'activity' ? finding.title : category(finding.categoryId),
        length: length(Math.abs(ms - beforeMs)),
      };
      return {
        title: finding.change === 'more' ? t('review.timeMore', change) : t('review.timeLess', change),
        body: [
          ms === 0
            ? t('review.timeNone', {before: length(beforeMs)})
            : beforeMs === 0
              ? t('review.timeFirst', {length: length(ms)})
              : t('review.timeBody', {length: length(ms), before: length(beforeMs)}),
        ],
      };
    }
    case 'longest':
      return {
        title: t('review.longest', {title: finding.title}),
        body: [t('review.longestBody', {length: length(finding.ms), percent: formatPercent(finding.percent)})],
      };
    case 'unnamed': {
      const {title, plannedMs, namedMs} = finding;
      return {
        title: t('review.unnamed', {title, length: length(plannedMs - namedMs)}),
        body: [t('review.unnamedBody', {planned: length(plannedMs), named: length(namedMs)})],
      };
    }
    case 'plans': {
      const {result, count, plannedMs, usedMs, furthest} = finding;
      return {
        title:
          result === 'longer'
            ? t('review.plansLonger')
            : result === 'shorter'
              ? t('review.plansShorter')
              : t('review.plansClose'),
        body: [
          t('review.plansBody', {count, planned: length(plannedMs), used: length(usedMs)}),
          ...(furthest
            ? [
                t('review.plansFurthest', {
                  title: furthest.title,
                  planned: length(furthest.plannedMs),
                  used: length(furthest.usedMs),
                }),
              ]
            : []),
        ],
      };
    }
    case 'timeGoal': {
      const {bound, minutes, weeks, kept} = finding;
      const title = finding.title === '' ? category(finding.categoryId) : finding.title;
      const goal = {length: say.length(minutes * MINUTE_MS)};
      return {
        title:
          kept === weeks
            ? t('review.timeGoalAll', {title})
            : kept === 0
              ? t('review.timeGoalNone', {title})
              : t('review.timeGoalSome', {title, kept, weeks}),
        body: [bound === 'atLeast' ? t('review.timeGoalAtLeast', goal) : t('review.timeGoalAtMost', goal)],
      };
    }
    case 'habit': {
      const {rank, title, before} = finding;
      const percent = formatPercent(finding.percent);
      return {
        title:
          rank === 'most'
            ? t('review.habitMost', {title})
            : rank === 'least'
              ? t('review.habitLeast', {title})
              : t('review.habitOnly', {title}),
        body: [
          before === null
            ? t('review.habitBody', {percent})
            : t('review.habitBefore', {percent, before: formatPercent(before)}),
        ],
      };
    }
    case 'habitsAlike':
      return {
        title: t('review.habitsAlike', {count: finding.count}),
        body: [t('review.habitBody', {percent: formatPercent(finding.percent)})],
      };
    case 'screen': {
      const {change, perDayMs, beforePerDayMs, mostly} = finding;
      const by = {length: length(Math.abs(perDayMs - (beforePerDayMs ?? perDayMs)))};
      const aDay = {length: length(perDayMs)};
      return {
        title:
          change === 'more'
            ? t('review.screenMore', by)
            : change === 'less'
              ? t('review.screenLess', by)
              : t('review.screenSame', aDay),
        body: [
          ...(change === 'same' || beforePerDayMs === null
            ? []
            : [t('review.screenBody', {...aDay, before: length(beforePerDayMs)})]),
          ...(mostly ? [t('review.screenMostly', {app: mostly.name, length: length(mostly.perDayMs)})] : []),
        ],
      };
    }
    case 'app': {
      const {change, name, perDayMs, beforePerDayMs} = finding;
      const by = {app: name, length: length(Math.abs(perDayMs - beforePerDayMs))};
      return {
        title: change === 'more' ? t('review.appMore', by) : t('review.appLess', by),
        body: [t('review.screenBody', {length: length(perDayMs), before: length(beforePerDayMs)})],
      };
    }
  }
};

/**
 * The first words of a goal nobody can measure (a weekday, an hour, a plan), for the user to change.
 * Null where there is nothing to change: tasks that took about as long as planned.
 */
export const wordsForGoal = (finding: Finding, {t}: Say): string | null => {
  switch (finding.kind) {
    case 'weekday':
      return t('review.wordsWeekday', {weekday: getWeekdayNames()[finding.weekday] ?? ''});
    case 'hours':
      return t('review.wordsHours', {from: clock(finding.from), to: clock(finding.to)});
    case 'during':
      return t('review.wordsDuring', {place: finding.place});
    case 'unnamed':
      return t('review.wordsUnnamed', {title: finding.title});
    case 'plans':
      return finding.result === 'longer'
        ? t('review.wordsLonger')
        : finding.result === 'shorter'
          ? t('review.wordsShorter')
          : null;
    default:
      return null;
  }
};

/**
 * What two bars beside each other show: this month and the one before. Null where the figure
 * stands alone. A share is drawn as part of its `whole`: kept a third of the time is a third of the bar.
 */
export const comparedIn = (finding: Finding): {here: number; before: number; whole?: number} | null => {
  switch (finding.kind) {
    case 'title':
      return {here: finding.spent, before: finding.before.spent};
    case 'category':
      return {here: finding.spent, before: finding.before};
    case 'activity':
    case 'timeCategory':
      return {here: finding.ms, before: finding.beforeMs};
    case 'habit':
      return finding.before === null ? null : {here: finding.percent, before: finding.before, whole: 100};
    case 'screen':
    case 'app':
      return finding.beforePerDayMs === null ? null : {here: finding.perDayMs, before: finding.beforePerDayMs};
    default:
      return null;
  }
};

/** The mark of a finding that has no category of its own. */
export const FINDING_ICONS: Readonly<Record<Finding['kind'], IconName>> = {
  title: 'wallet',
  category: 'shapes',
  often: 'repeat',
  largest: 'shapes',
  weekday: 'calendar-days',
  hours: 'clock',
  during: 'blocks',
  activity: 'timer',
  longest: 'timer',
  timeCategory: 'shapes',
  unnamed: 'blocks',
  plans: 'list-checks',
  timeGoal: 'target',
  habit: 'circle-check',
  habitsAlike: 'circle-check',
  screen: 'smartphone',
  app: 'smartphone',
};
