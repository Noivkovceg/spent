import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Pill} from '../../../ui/atoms/Pill';
import {SPACE} from '../../../ui/globalStyles';
import {navigate} from '../../../platform/navigationUtils';
import {SpanSummary} from './SpanSummary';

interface SpanHeadProps {
  title: string;
  ms: number;
  spent: number;
  /** No weekly plan yet: the way to one stands here until there is. */
  unplanned: boolean;
  /** What stands there once there is one. */
  children?: React.ReactNode;
}

/** Over a day, a week or a month: what it came to, and one button beside it. */
export const SpanHead: React.FC<SpanHeadProps> = ({title, ms, spent, unplanned, children}) => {
  const {t} = useTranslation();
  return (
    <View style={styles.head}>
      <SpanSummary title={title} ms={ms} spent={spent} />
      {unplanned ? (
        <Pill
          tone="quiet"
          icon="layers"
          label={t('schedule.setUpWeek')}
          onPress={() => navigate('WeekPlanScreen')}
          testID="set-up-week"
        />
      ) : (
        children
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: SPACE.sm,
    minHeight: 48,
    marginHorizontal: SPACE.lg,
    marginVertical: SPACE.sm,
  },
});
