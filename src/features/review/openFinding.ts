import type {Finding} from '../../domain/monthFindings';
import type {ReportLength} from '../../domain/timeReport';
import {titleKey} from '../../domain/titleKey';
import {whenKey} from '../../domain/when';
import {navigate} from '../../platform/navigationUtils';

/** The time a finding is about: a month by its key, and how many weeks or months ago that was. */
interface FindingTime {
  /** Left out for a week: the pages about money are a month's. */
  yearMonth?: string;
  length: ReportLength;
  back: number;
}

/** Opens what is behind a finding; undefined for money in a week, which has no page. */
export const findingOpener = (finding: Finding, {yearMonth, length, back}: FindingTime): (() => void) | undefined => {
  switch (finding.kind) {
    case 'title':
    case 'often':
      return yearMonth === undefined
        ? undefined
        : () => navigate('MoneyDetailScreen', {of: 'thing', key: finding.title, yearMonth});
    case 'category':
    case 'largest':
      return yearMonth === undefined
        ? undefined
        : () => navigate('MoneyDetailScreen', {of: 'category', key: finding.categoryId, yearMonth});
    case 'activity':
    case 'longest':
      return () =>
        navigate('TimeDetailScreen', {
          of: 'activity',
          key: titleKey(finding.title),
          title: finding.title,
          length,
          back,
        });
    case 'timeCategory':
      return () => navigate('TimeDetailScreen', {of: 'category', key: finding.categoryId, length, back});
    case 'habit':
      return () => navigate('HabitScreen', {habitId: finding.habitId});
    case 'habitsAlike':
      return () => navigate('FigureScreen', {figure: 'habits', length, back});
    case 'screen':
    case 'app':
      return () => navigate('FigureScreen', {figure: 'phone', length, back});
    case 'weekday':
      return yearMonth === undefined
        ? undefined
        : () =>
            navigate('MoneyDetailScreen', {
              of: 'all',
              key: '',
              yearMonth,
              when: whenKey({weekday: finding.weekday, hour: null}),
            });
    // Several hours together, or a block of time, have no page of their own: the month's shows them.
    case 'hours':
    case 'during':
      return yearMonth === undefined ? undefined : () => navigate('MoneyDetailScreen', {of: 'all', key: '', yearMonth});
    case 'timeGoal':
      return () =>
        navigate('TimeDetailScreen', {
          ...(finding.title === ''
            ? {of: 'category', key: finding.categoryId ?? ''}
            : {of: 'activity', key: titleKey(finding.title), title: finding.title}),
          length,
          back,
        });
    case 'unnamed':
    case 'plans':
      return () => navigate('TimeDetailScreen', {of: 'all', key: '', length, back});
  }
};
