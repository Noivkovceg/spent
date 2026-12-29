import React from 'react';
import {useTranslation} from 'react-i18next';
import {ListSection} from '../../../ui/molecules/ListSection';
import {Row} from '../../../ui/molecules/Row';
import {useThemeColors} from '../../../ui/hooks/useThemeColors';
import type {IconName} from '../../../ui/atoms/IconRegistry';
import {navigate} from '../../../platform/navigationUtils';
import {useGettingStarted, type FirstSteps} from '../hooks/useGettingStarted';

interface Step {
  key: keyof FirstSteps;
  icon: IconName;
  title:
    | 'gettingStarted.timed'
    | 'gettingStarted.spent'
    | 'gettingStarted.week'
    | 'gettingStarted.habit'
    | 'gettingStarted.phone';
  hint:
    | 'gettingStarted.timedHint'
    | 'gettingStarted.spentHint'
    | 'gettingStarted.weekHint'
    | 'gettingStarted.habitHint'
    | 'gettingStarted.phoneHint';
  open: () => void;
}

const steps = (startTimer: () => void): readonly Step[] => [
  {
    key: 'timed',
    icon: 'timer',
    title: 'gettingStarted.timed',
    hint: 'gettingStarted.timedHint',
    open: startTimer,
  },
  {
    key: 'spent',
    icon: 'wallet',
    title: 'gettingStarted.spent',
    hint: 'gettingStarted.spentHint',
    open: () => navigate('AddTransactionsScreen'),
  },
  {
    key: 'week',
    icon: 'calendar-range',
    title: 'gettingStarted.week',
    hint: 'gettingStarted.weekHint',
    open: () => navigate('WeekPlanScreen'),
  },
  {
    key: 'habit',
    icon: 'repeat',
    title: 'gettingStarted.habit',
    hint: 'gettingStarted.habitHint',
    open: () => navigate('HabitFormScreen', {}),
  },
  {
    key: 'phone',
    icon: 'smartphone',
    title: 'gettingStarted.phone',
    hint: 'gettingStarted.phoneHint',
    open: () => navigate('TabStack', {screen: 'ReportsScreen', params: {view: 'phone'}}),
  },
];

/** The things the app does, each a tap away, until they were all tried or the card is put away. */
export const GettingStarted: React.FC<{onStartTimer: () => void}> = ({onStartTimer}) => {
  const {t} = useTranslation();
  const colors = useThemeColors();
  const {steps: done, hide} = useGettingStarted();
  if (!done) {
    return null;
  }
  return (
    <ListSection title={t('gettingStarted.title')}>
      {steps(onStartTimer)
        .filter(step => !done[step.key])
        .map(step => (
          <Row
            key={step.key}
            icon={step.icon}
            tint={colors.accent}
            title={t(step.title)}
            subtitle={t(step.hint)}
            onPress={() => step.open()}
            testID={`first-${step.key}`}
          />
        ))}
      <Row icon="x" title={t('gettingStarted.hide')} onPress={hide} chevron={false} testID="first-hide" />
    </ListSection>
  );
};
