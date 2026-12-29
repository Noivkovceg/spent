import React from 'react';
import {useTranslation} from 'react-i18next';
import {ListSection} from '../../../ui/molecules/ListSection';
import {Row} from '../../../ui/molecules/Row';
import {useFormatDuration} from '../../../ui/hooks/useFormatDuration';
import type {IsoDay} from '../../../domain/types';
import {navigate} from '../../../platform/navigationUtils';
import {useScreenDay} from '../hooks/useScreenDay';

/** The apps named on the line; the rest are on the page it opens. */
const NAMED = 2;

const openPhone = () => navigate('TabStack', {screen: 'ReportsScreen', params: {view: 'phone'}});

/** A day's screen time on Today: one line, and nothing at all until the phone may be read. */
export const ScreenToday: React.FC<{day: IsoDay; isToday: boolean}> = ({day, isToday}) => {
  const {t} = useTranslation();
  const formatDuration = useFormatDuration();
  const screen = useScreenDay(day);
  if (!screen || screen.ms === 0) {
    return null;
  }
  return (
    <ListSection title={t('screenTime.title')}>
      <Row
        icon="smartphone"
        title={isToday ? t('screenTime.today') : t('screenTime.thatDay')}
        subtitle={screen.apps
          .slice(0, NAMED)
          .map(app => t('screenTime.appLength', {app: app.name, length: formatDuration(app.ms)}))
          .join(' · ')}
        amount={formatDuration(screen.ms)}
        onPress={openPhone}
        testID="day-screen-time"
      />
    </ListSection>
  );
};
