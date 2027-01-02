import React from 'react';
import {useTranslation} from 'react-i18next';
import {periodFor, periodKeyOf, yearOfKey, type Period} from '../../../domain/period';
import {navigate} from '../../../platform/navigationUtils';
import {ListSection} from '../../../ui/molecules/ListSection';
import {Row} from '../../../ui/molecules/Row';
import {useMonthStartDay} from '../../../ui/hooks/useMonthStartDay';
import {monthTitleOf} from '../../../ui/hooks/useMonthView';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import {useLatestReview} from '../hooks/useReviewMonth';

/** On Stats, Money and Time alike: the way to the review of the month on the page. */
export const ReviewLink: React.FC<{period: Period}> = ({period}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const monthStartDay = useMonthStartDay();
  const latest = useLatestReview();
  // The month on the page; one that still runs has its review in its last days.
  const shown = periodKeyOf(period.start, monthStartDay);
  const month = shown < latest ? shown : latest;
  return (
    <ListSection title={t('review.title')}>
      <Row
        icon="notebook-pen"
        tint={colors.accent}
        title={t('review.openReview', {month: monthTitleOf(periodFor(month, monthStartDay)).shown})}
        onPress={() => navigate('MonthReviewScreen', {month})}
        testID="open-review"
      />
      <Row
        icon="calendar-days"
        tint={colors.accent}
        title={t('yearReview.open', {year: yearOfKey(month)})}
        onPress={() => navigate('YearReviewScreen', {year: yearOfKey(month)})}
        testID="open-year-review"
      />
    </ListSection>
  );
};
