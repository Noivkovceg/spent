import type {Finding} from '../../domain/monthFindings';
import type {ReportLength} from '../../domain/timeReport';
import {titleKey} from '../../domain/titleKey';
import {navigate} from '../../platform/navigationUtils';

/** The time a finding is about: a month by its key, and how many weeks or months ago that was. */
interface FindingTime {
  /** Left out for a week: the pages about money are a month's. */
  yearMonth?: string;
  length: ReportLength;
  back: number;
}

/** Opens what is behind a finding; undefined where no page shows it. */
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
    default:
      return undefined;
  }
};
